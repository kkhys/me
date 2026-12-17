/**
 * Builds the site and ships it: raster images to the R2 bucket behind
 * `IMAGE_HOST`, everything else to Cloudflare Pages.
 *
 * A Pages site holds 20,000 files and the images alone would pass that, so
 * the build writes their URLs against the image host (`IMAGES_ON_R2`, see
 * `src/lib/image-host.ts`) and Pages gets the build without them.
 *
 * 1. `astro build` with `IMAGES_ON_R2=true`
 * 2. refuse to go on if a built page still points at an image on Pages
 * 3. upload the images the bucket lacks; file names carry a content hash, so
 *    a key that exists is never stale, and nothing is ever deleted: a page
 *    from an earlier deploy (or a rollback) keeps its images
 * 4. `wrangler pages deploy` a hard-linked copy of `dist` without the images,
 *    so `dist` itself stays whole for the next incremental build
 *
 * The bucket is written before Pages, so no page is live ahead of its images.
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
 */

import { spawnSync } from "node:child_process";
import { linkSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { AwsClient } from "aws4fetch";
import {
  findLocalImageReferences,
  isRasterAsset,
  missingFromBucket,
  parseObjectList,
  rasterContentType,
} from "../src/lib/image-host";

const APP_DIR = fileURLToPath(new URL("..", import.meta.url));
const DIST = join(APP_DIR, "dist");
const ASSETS_DIR = "_astro";
const STAGING = join(APP_DIR, "node_modules", ".cache", "pages-deploy");
const PAGES_PROJECT = "me";
const DEFAULT_BUCKET = "kkhys-me-assets";
const UPLOAD_CONCURRENCY = 16;
const CACHE_CONTROL = "public, max-age=31536000, immutable";
const TEXT_FILE = /\.(?:html|css|js|mjs|json|xml|txt|webmanifest)$/u;

const dryRun = process.argv.includes("--dry-run");

const requireEnv = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `${name} is not set. The deploy uploads images to R2 and needs R2_ACCOUNT_ID, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY (apps/me/.env).`,
    );
  }
  return value;
};

const run = (command: string, args: string[], env: Record<string, string> = {}): void => {
  const { status } = spawnSync(command, args, {
    cwd: APP_DIR,
    env: { ...process.env, ...env },
    stdio: "inherit",
  });
  if (status !== 0) throw new Error(`${command} ${args.join(" ")} exited with ${status}`);
};

const walk = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });

/** Every page must reach its images through the image host before they leave the Pages upload. */
const assertNoLocalImageReferences = (files: string[]): void => {
  const offenders: string[] = [];
  for (const file of files) {
    if (!TEXT_FILE.test(file)) continue;
    const references = findLocalImageReferences(readFileSync(file, "utf8"), ASSETS_DIR);
    if (references.length > 0) {
      offenders.push(`${relative(DIST, file)}: ${references.slice(0, 3).join(", ")}`);
    }
  }
  if (offenders.length > 0) {
    throw new Error(
      `${offenders.length} built file(s) still point at images on Pages, which this deploy would not upload there. ` +
        `A page cached by an earlier build is the usual cause: run \`astro build --force\` with IMAGES_ON_R2=true.\n` +
        offenders.slice(0, 10).join("\n"),
    );
  }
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
      const name = names[next++];
      if (name === undefined) return;
      const response = await s3.fetch(`${bucketUrl}/${ASSETS_DIR}/${encodeURIComponent(name)}`, {
        method: "PUT",
        headers: { "content-type": rasterContentType(name), "cache-control": CACHE_CONTROL },
        body: readFileSync(join(DIST, ASSETS_DIR, name)),
      });
      if (!response.ok) {
        throw new Error(`Uploading ${name} failed: ${response.status} ${await response.text()}`);
      }
      done += 1;
      if (done % 500 === 0) console.log(`[deploy] uploaded ${done} / ${names.length}`);
    }
  };
  await Promise.all(Array.from({ length: UPLOAD_CONCURRENCY }, worker));
};

/** `dist` without the images, as hard links: nothing is copied, and `dist` is left alone. */
const stage = (files: string[]): number => {
  rmSync(STAGING, { recursive: true, force: true });
  let count = 0;
  for (const file of files) {
    const path = relative(DIST, file);
    if (dirname(path) === ASSETS_DIR && isRasterAsset(path)) continue;
    const target = join(STAGING, path);
    mkdirSync(dirname(target), { recursive: true });
    linkSync(file, target);
    count += 1;
  }
  return count;
};

const bucketName = process.env.R2_IMAGE_BUCKET || DEFAULT_BUCKET;
const endpoint =
  process.env.R2_ENDPOINT || `https://${requireEnv("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`;
const bucketUrl = `${endpoint}/${bucketName}`;
const s3 = new AwsClient({
  accessKeyId: requireEnv("R2_ACCESS_KEY_ID"),
  secretAccessKey: requireEnv("R2_SECRET_ACCESS_KEY"),
  service: "s3",
  region: "auto",
});

run("pnpm", ["exec", "astro", "build"], { IMAGES_ON_R2: "true" });

const files = walk(DIST);
assertNoLocalImageReferences(files);

const images = readdirSync(join(DIST, ASSETS_DIR)).filter((name) => isRasterAsset(name));
const remote = (await listBucket(`${ASSETS_DIR}/`)).map((key) => key.slice(ASSETS_DIR.length + 1));
const missing = missingFromBucket(images, remote);
console.log(
  `[deploy] ${images.length} images in the build, ${remote.length} in ${bucketName}, ${missing.length} to upload`,
);

if (dryRun) {
  console.log(
    `[deploy] dry run: nothing uploaded, nothing deployed (${files.length - images.length} files would go to Pages)`,
  );
} else {
  await upload(missing);
  const staged = stage(files);
  console.log(`[deploy] ${staged} files to Pages`);
  run("pnpm", ["exec", "wrangler", "pages", "deploy", STAGING, `--project-name=${PAGES_PROJECT}`]);
}
