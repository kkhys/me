/**
 * Builds the site and ships it: raster images to the R2 bucket behind
 * `IMAGE_HOST`, everything else to Cloudflare Pages.
 *
 * A Pages site holds 20,000 files and the images alone would pass that, so
 * the build writes their URLs against the image host (`IMAGES_ON_R2`, see
 * `src/lib/image-host.ts`) and Pages gets the build without them.
 *
 * 1. `astro build` with `IMAGES_ON_R2=true`
 * 2. read which images the built pages reference, and where: Astro picks an
 *    image's prefix by the extension of its source, so one fetched from a URL
 *    without an extension or converted from an SVG stays root-relative. An
 *    image referenced through the image host goes to the bucket; one
 *    referenced on the site's own origin, or nowhere, stays on Pages
 * 3. upload the images the bucket lacks; file names carry a content hash, so
 *    a key that exists is never stale, and nothing is ever deleted: a page
 *    from an earlier deploy (or a rollback) keeps its images
 * 4. `wrangler pages deploy` a hard-linked copy of `dist` without the images
 *    that moved, so `dist` itself stays whole for the next incremental build
 * 5. warm the edge cache: request every image this deploy uploaded once
 *    through the image host, so the first reader of a new page does not wait
 *    for the edge to fetch it from the bucket
 *
 * The bucket is written before Pages, so no page is live ahead of its images.
 *
 * Warming fills the cache of the Cloudflare location nearest this machine
 * (and its upper tier, when tiered caching is on for the zone), not of every
 * location, and an image nobody asks for leaves the cache again in time.
 * It never fails a deploy: the site is already live when it runs.
 *
 * The bucket is reached through its S3 API, signed by aws4fetch: wrangler
 * uploads one object per process and cannot list a bucket. That needs an R2
 * API token (Object Read & Write on the bucket) in the environment or in
 * `apps/me/.env`, which Bun loads:
 * `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and optionally
 * `R2_IMAGE_BUCKET` (default `kkhys-me-assets`) and `R2_ENDPOINT` (another
 * S3 endpoint than the account's default one).
 *
 * Usage: `pnpm --filter @kkhys/me run deploy [--dry-run]` (`pnpm deploy:me` from the repo root)
 * `--dry-run` builds and reports what it would upload, and changes nothing.
 * `--warm-all` warms every image the build keeps in the bucket, not only the
 * ones this deploy uploaded (after the cache was purged, or to refill it).
 */

import { spawnSync } from "node:child_process";
import { linkSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { AwsClient } from "aws4fetch";
import {
  findImageReferences,
  IMAGE_HOST,
  imageHostUrl,
  isRasterAsset,
  missingFromBucket,
  parseObjectList,
  planImages,
  rasterContentType,
  tallyWarm,
} from "../src/lib/image-host";
import type { ImageReferences } from "../src/lib/image-host";

const APP_DIR = fileURLToPath(new URL("..", import.meta.url));
const DIST = join(APP_DIR, "dist");
const ASSETS_DIR = "_astro";
const STAGING = join(APP_DIR, "node_modules", ".cache", "pages-deploy");
const PAGES_PROJECT = "me";
const DEFAULT_BUCKET = "kkhys-me-assets";
const PAGES_FILE_LIMIT = 20_000;
const UPLOAD_CONCURRENCY = 16;
const WARM_CONCURRENCY = 16;
const WARM_TIMEOUT_MS = 30_000;
const PROGRESS_EVERY = 500;
const MISSING_SHOWN = 5;
const CACHE_CONTROL = "public, max-age=31536000, immutable";
const TEXT_FILE = /\.(?:html|css|js|mjs|json|xml|txt|webmanifest)$/u;

const dryRun = process.argv.includes("--dry-run");
const warmAll = process.argv.includes("--warm-all");

const optionalEnv = (name: string): string | undefined => {
  const value = process.env[name];
  return value === "" ? undefined : value;
};

const requireEnv = (name: string): string => {
  const value = optionalEnv(name);
  if (value === undefined) {
    throw new Error(
      `${name} is not set. The deploy uploads images to R2 and needs R2_ACCOUNT_ID, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY (apps/me/.env).`,
    );
  }
  return value;
};

const bucketName = optionalEnv("R2_IMAGE_BUCKET") ?? DEFAULT_BUCKET;
const endpoint =
  optionalEnv("R2_ENDPOINT") ?? `https://${requireEnv("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`;
const bucketUrl = `${endpoint}/${bucketName}`;
const s3 = new AwsClient({
  accessKeyId: requireEnv("R2_ACCESS_KEY_ID"),
  secretAccessKey: requireEnv("R2_SECRET_ACCESS_KEY"),
  service: "s3",
  region: "auto",
});

const run = (command: string, args: string[], env: Record<string, string> = {}): void => {
  const { status } = spawnSync(command, args, {
    cwd: APP_DIR,
    env: { ...process.env, ...env },
    stdio: "inherit",
  });
  if (status !== 0) {
    throw new Error(`${command} ${args.join(" ")} exited with ${status}`);
  }
};

const walk = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });

/** Every raster file the built pages reference, by where the URL points. */
const collectImageReferences = (files: string[]): ImageReferences => {
  const host = new Set<string>();
  const local = new Set<string>();
  for (const file of files) {
    if (!TEXT_FILE.test(file)) {
      continue;
    }
    const references = findImageReferences(readFileSync(file, "utf8"), ASSETS_DIR);
    for (const name of references.host) {
      host.add(name);
    }
    for (const name of references.local) {
      local.add(name);
    }
  }
  return { host: [...host], local: [...local] };
};

const listBucket = async (prefix: string): Promise<string[]> => {
  const keys: string[] = [];
  let continuationToken: string | undefined;
  do {
    const url = new URL(bucketUrl);
    url.searchParams.set("list-type", "2");
    url.searchParams.set("prefix", prefix);
    if (continuationToken !== undefined) {
      url.searchParams.set("continuation-token", continuationToken);
    }
    const response = await s3.fetch(url);
    if (!response.ok) {
      throw new Error(`Listing ${bucketName} failed: ${response.status} ${await response.text()}`);
    }
    const page = parseObjectList(await response.text());
    keys.push(...page.keys);
    continuationToken = page.nextContinuationToken;
  } while (continuationToken !== undefined);
  return keys;
};

const upload = async (names: string[]): Promise<void> => {
  let next = 0;
  let done = 0;
  const worker = async (): Promise<void> => {
    while (next < names.length) {
      const name = names[next];
      next += 1;
      if (name === undefined) {
        return;
      }
      const response = await s3.fetch(`${bucketUrl}/${ASSETS_DIR}/${encodeURIComponent(name)}`, {
        method: "PUT",
        headers: { "content-type": rasterContentType(name), "cache-control": CACHE_CONTROL },
        body: readFileSync(join(DIST, ASSETS_DIR, name)),
      });
      if (!response.ok) {
        throw new Error(`Uploading ${name} failed: ${response.status} ${await response.text()}`);
      }
      done += 1;
      if (done % PROGRESS_EVERY === 0) {
        console.log(`[deploy] uploaded ${done} / ${names.length}`);
      }
    }
  };
  await Promise.all(Array.from({ length: UPLOAD_CONCURRENCY }, worker));
};

/**
 * Requests each image once through the image host, which makes the edge fetch
 * it from the bucket and keep it. The body is read to the end: an answer cut
 * short may not be stored. Nothing here throws, since the deploy is done.
 */
const warm = async (names: string[]): Promise<void> => {
  if (names.length === 0) {
    return;
  }
  console.log(`[deploy] warming ${names.length} image(s) on ${IMAGE_HOST}`);
  const statuses: (string | undefined)[] = [];
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < names.length) {
      const name = names[next];
      next += 1;
      if (name === undefined) {
        return;
      }
      try {
        const response = await fetch(imageHostUrl(name, ASSETS_DIR), {
          signal: AbortSignal.timeout(WARM_TIMEOUT_MS),
        });
        await response.arrayBuffer();
        statuses.push(response.ok ? (response.headers.get("cf-cache-status") ?? "") : undefined);
      } catch {
        statuses.push(undefined);
      }
      if (statuses.length % PROGRESS_EVERY === 0) {
        console.log(`[deploy] warmed ${statuses.length} / ${names.length}`);
      }
    }
  };
  await Promise.all(Array.from({ length: WARM_CONCURRENCY }, worker));
  const { cached, filled, uncached, failed } = tallyWarm(statuses);
  console.log(
    `[deploy] warmed: ${filled} put in the edge cache, ${cached} already there, ${uncached} not cached, ${failed} failed`,
  );
  if (uncached > 0) {
    console.warn(
      `[deploy] ${IMAGE_HOST} answered ${uncached} image(s) without caching them: check the cache settings of the zone`,
    );
  }
};

/** `dist` without the images that moved to the bucket, as hard links: nothing is copied, and `dist` is left alone. */
const stage = (files: string[], offPages: Set<string>): number => {
  rmSync(STAGING, { recursive: true, force: true });
  let count = 0;
  for (const file of files) {
    const path = relative(DIST, file);
    if (dirname(path) === ASSETS_DIR && offPages.has(basename(path))) {
      continue;
    }
    const target = join(STAGING, path);
    mkdirSync(dirname(target), { recursive: true });
    linkSync(file, target);
    count += 1;
  }
  return count;
};

run("pnpm", ["exec", "astro", "build"], { IMAGES_ON_R2: "true" });

const files = walk(DIST);
const images = readdirSync(join(DIST, ASSETS_DIR)).filter((name) => isRasterAsset(name));
const plan = planImages(images, collectImageReferences(files));
if (plan.missing.length > 0) {
  throw new Error(
    `${plan.missing.length} image(s) are referenced on ${IMAGE_HOST} but are not in the build: ${plan.missing.slice(0, MISSING_SHOWN).join(", ")}`,
  );
}
if (plan.bucket.length === 0 && images.length > 0) {
  throw new Error(
    `No built page references ${IMAGE_HOST}: the build did not run with IMAGES_ON_R2=true, and deploying it would put every image on Pages.`,
  );
}

const remoteKeys = await listBucket(`${ASSETS_DIR}/`);
const remote = remoteKeys.map((key) => key.slice(ASSETS_DIR.length + 1));
const missing = missingFromBucket(plan.bucket, remote);
const pagesCount = files.length - plan.offPages.length;
console.log(
  `[deploy] ${images.length} images in the build: ${plan.offPages.length} leave Pages for ${bucketName}, ${images.length - plan.offPages.length} stay on Pages`,
);
console.log(
  `[deploy] ${remote.length} objects in ${bucketName}, ${missing.length} to upload; ${pagesCount} files to Pages`,
);
if (pagesCount > PAGES_FILE_LIMIT) {
  throw new Error(`${pagesCount} files would go to Pages, over its limit of ${PAGES_FILE_LIMIT}.`);
}

if (dryRun) {
  console.log("[deploy] dry run: nothing uploaded, nothing deployed, nothing warmed");
} else {
  await upload(missing);
  stage(files, new Set(plan.offPages));
  run("pnpm", ["exec", "wrangler", "pages", "deploy", STAGING, `--project-name=${PAGES_PROJECT}`]);
  await warm(warmAll ? plan.bucket : missing);
}
