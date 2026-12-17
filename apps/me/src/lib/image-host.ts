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
  if (!isRasterExtension(extension)) throw new Error(`Not a raster image: ${name}`);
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

const escapeRegExp = (value: string): string => value.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&");

/**
 * References to raster files of the assets directory on the site's own origin
 * (root-relative, or made absolute against the site) in a built text file:
 * each is a URL that would 404 once those files are left out of the Pages
 * upload. References through `IMAGE_HOST` are what a deploy build writes and
 * do not count.
 */
export const findLocalImageReferences = (text: string, assetsDir = "_astro"): string[] => {
  const pattern = new RegExp(
    `/${escapeRegExp(assetsDir)}/[^"'\\s()<>,]+\\.(?:${RASTER_EXTENSIONS.join("|")})\\b`,
    "giu",
  );
  const host = new URL(IMAGE_HOST).host;
  const found = new Set<string>();
  for (const match of text.matchAll(pattern)) {
    if (!text.slice(0, match.index).endsWith(host)) found.add(match[0]);
  }
  return [...found];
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
