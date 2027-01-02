/**
 * The raster images of a deployed build live in an R2 bucket behind
 * `IMAGE_HOST`, not on Cloudflare Pages: a Pages site holds 20,000 files, and
 * every content image is a handful of them (its avif widths, the zoom steps,
 * one fallback). `scripts/deploy.ts` builds with `IMAGES_ON_R2=true`, uploads
 * what the bucket lacks, and hands Pages the build without those files.
 *
 * A plain `astro build` keeps every URL on the site's own origin, so a local
 * preview and CI never depend on the bucket.
 */

export const IMAGE_HOST = "https://assets.kkhys.me";

/** Formats `astro:assets` writes. SVGs stay on Pages: they are few, and some are inlined. */
export const RASTER_EXTENSIONS = ["avif", "jpg", "jpeg", "png", "webp"] as const;

const CONTENT_TYPES: Record<(typeof RASTER_EXTENSIONS)[number], string> = {
  avif: "image/avif",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

const extensionOf = (name: string): string => {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
};

const isRasterExtension = (extension: string): extension is (typeof RASTER_EXTENSIONS)[number] =>
  (RASTER_EXTENSIONS as readonly string[]).includes(extension);

export const isRasterAsset = (name: string): boolean => isRasterExtension(extensionOf(name));

export const rasterContentType = (name: string): string => {
  const extension = extensionOf(name);
  if (!isRasterExtension(extension)) {
    throw new Error(`Not a raster image: ${name}`);
  }
  return CONTENT_TYPES[extension];
};

export const imagesOnR2 = (env: Record<string, string | undefined>): boolean =>
  env.IMAGES_ON_R2 === "true";

/**
 * `build.assetsPrefix` by file extension: raster images get the image host,
 * and `fallback` (mandatory, and Astro rejects an empty string) leaves scripts
 * and styles on root-relative URLs.
 */
export const imageAssetsPrefix = (): Record<string, string> & { fallback: string } => ({
  ...Object.fromEntries(RASTER_EXTENSIONS.map((extension) => [extension, IMAGE_HOST])),
  fallback: "/",
});

const escapeRegExp = (value: string): string =>
  value.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);

const decodeName = (name: string): string => {
  try {
    return decodeURI(name);
  } catch {
    return name;
  }
};

export interface ImageReferences {
  /** File names referenced through `IMAGE_HOST`. */
  host: string[];
  /** File names referenced on the site's own origin (root-relative, or absolute against the site). */
  local: string[];
}

/**
 * The raster files of the assets directory a built text file references, by
 * file name (Astro writes the URLs percent-encoded; the names come back
 * decoded), split by where the URL points.
 *
 * Astro picks the prefix of a generated image by the extension of its
 * *source*, not of the file it writes: an image fetched from a URL without an
 * extension (a link card's og:image, a favicon) or converted from an SVG keeps
 * a root-relative URL even in a deploy build. So the deploy cannot go by
 * extension alone; it goes by what the pages actually reference.
 */
export const findImageReferences = (text: string, assetsDir = "_astro"): ImageReferences => {
  // The origin in front of the path, when the URL has one, is captured and
  // compared whole: only a URL on the image host itself counts as one.
  const pattern = new RegExp(
    `(https?://[^/"'\\s()<>,]+)?/${escapeRegExp(assetsDir)}/([^"'\\s()<>,/]+\\.(?:${RASTER_EXTENSIONS.join("|")}))(?![\\w.-])`,
    "giu",
  );
  const host = new Set<string>();
  const local = new Set<string>();
  for (const match of text.matchAll(pattern)) {
    (match[1] === IMAGE_HOST ? host : local).add(decodeName(String(match[2])));
  }
  return { host: [...host], local: [...local] };
};

export interface ImagePlan {
  /** Files the bucket must hold: every image some page reaches through `IMAGE_HOST`. */
  bucket: string[];
  /** Files left out of the Pages upload: in the bucket, and referenced nowhere on the site's own origin. */
  offPages: string[];
  /** Names a page references through `IMAGE_HOST` that the build did not write. */
  missing: string[];
}

/**
 * Where each raster file of the build goes. A file referenced on the site's
 * own origin, or by no page at all, stays on Pages, so a URL the prefix did
 * not reach keeps working.
 */
export const planImages = (files: Iterable<string>, references: ImageReferences): ImagePlan => {
  const built = new Set(files);
  const local = new Set(references.local);
  const bucket = references.host.filter((name) => built.has(name));
  return {
    bucket,
    offPages: bucket.filter((name) => !local.has(name)),
    missing: references.host.filter((name) => !built.has(name)),
  };
};

/** The files the bucket does not hold yet. File names carry a content hash, so a present key is never stale. */
export const missingFromBucket = (local: Iterable<string>, remote: Iterable<string>): string[] => {
  const present = new Set(remote);
  return [...local].filter((name) => !present.has(name));
};

const XML_ENTITIES = new Map([
  ["&amp;", "&"],
  ["&lt;", "<"],
  ["&gt;", ">"],
  ["&quot;", '"'],
  ["&apos;", "'"],
]);

const decodeXml = (value: string): string =>
  value.replaceAll(/&(?:amp|lt|gt|quot|apos);/gu, (entity) => String(XML_ENTITIES.get(entity)));

const tagContents = (xml: string, tag: string): string[] =>
  Array.from(xml.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, "gu")), (match) =>
    decodeXml(String(match[1])),
  );

/** The keys of one S3 `ListObjectsV2` page, and the token of the next page while there is one. */
export const parseObjectList = (
  xml: string,
): { keys: string[]; nextContinuationToken: string | undefined } => {
  const keys = tagContents(xml, "Key");
  if (!tagContents(xml, "IsTruncated").includes("true")) {
    return { keys, nextContinuationToken: undefined };
  }
  const [nextContinuationToken] = tagContents(xml, "NextContinuationToken");
  if (nextContinuationToken === undefined) {
    throw new Error("A truncated object list came without a continuation token");
  }
  return { keys, nextContinuationToken };
};

/** The address a deployed page uses for one raster file of the assets directory. */
export const imageHostUrl = (name: string, assetsDir = "_astro"): string =>
  `${IMAGE_HOST}/${assetsDir}/${encodeURIComponent(name)}`;

export interface WarmTally {
  /** Already in the edge cache (`HIT`, or a stale copy being refreshed). */
  cached: number;
  /** Fetched from the bucket by this request, which is what puts it in the cache. */
  filled: number;
  /** Answered, but not from or into the cache (`BYPASS`, `DYNAMIC`, no header): the host is not caching. */
  uncached: number;
  /** No answer, or an error status. */
  failed: number;
}

/**
 * What warming did, from the `cf-cache-status` of each answer (`undefined`
 * for a request that failed, `""` for an answer without the header).
 */
export const tallyWarm = (statuses: Iterable<string | undefined>): WarmTally => {
  const tally: WarmTally = { cached: 0, filled: 0, uncached: 0, failed: 0 };
  for (const status of statuses) {
    if (status === undefined) {
      tally.failed += 1;
    } else if (["HIT", "STALE", "UPDATING", "REVALIDATED"].includes(status.toUpperCase())) {
      tally.cached += 1;
    } else if (["MISS", "EXPIRED"].includes(status.toUpperCase())) {
      tally.filled += 1;
    } else {
      tally.uncached += 1;
    }
  }
  return tally;
};
