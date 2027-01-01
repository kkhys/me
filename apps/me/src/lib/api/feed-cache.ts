import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Stored under node_modules/.cache so it stays gitignored and can be
// persisted by CI build caches (e.g. Cloudflare Pages) between builds.
const CACHE_DIR = "node_modules/.cache/note-feeds";

export interface FeedCache {
  // epoch ms of the last successful fetch/revalidation
  fetchedAt: number;
  etag?: string;
  lastModified?: string;
  xml: string;
}

const cachePath = (key: string): string => join(CACHE_DIR, `${key}.json`);

const isFeedCache = (value: unknown): value is FeedCache =>
  typeof value === "object" &&
  value !== null &&
  "xml" in value &&
  typeof value.xml === "string" &&
  "fetchedAt" in value &&
  typeof value.fetchedAt === "number";

export const readFeedCache = (key: string): FeedCache | null => {
  let raw: string;
  try {
    raw = readFileSync(cachePath(key), "utf-8");
  } catch {
    // Cache miss (file does not exist yet) is expected, not an error.
    return null;
  }

  // A corrupt cache file is treated as a miss so the feed is simply re-fetched
  // and the file overwritten, rather than breaking the build.
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  return isFeedCache(parsed) ? parsed : null;
};

export const writeFeedCache = (key: string, cache: FeedCache): void => {
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(cachePath(key), JSON.stringify(cache), "utf-8");
};
