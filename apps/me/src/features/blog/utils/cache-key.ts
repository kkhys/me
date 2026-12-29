import { createHash } from "node:crypto";
import type { GetStaticPathsItem } from "astro";
import type { CollectionEntry } from "astro:content";
import { selectStrata } from "#/features/blog/utils/strata";

// Render inputs that every cached page reads outside of its props. The footer
// prints the current year, so a page restored from the cache would keep last
// year's footer if the year were not part of its key.
const siteWideInputs = { footerYear: new Date().getFullYear() };

// Digest the serialized value instead of storing it verbatim: `cacheKey` is
// written to the incremental-build manifest for every path, and a page of list
// entries serializes to several kilobytes.
export const toCacheKey = (value: unknown): string =>
  createHash("sha256")
    .update(JSON.stringify([siteWideInputs, value]))
    .digest("hex")
    .slice(0, 16);

// The post page renders the entry and its strata, picked from the whole
// collection, so both feed the key. The strata are keyed on exactly what they
// display: `selectStrata` returns the rendered rows. Another post's body
// reaches the key only where it changes a row: by gaining or losing a link to
// this entry, by rewording the sentence around that link, or by growing into
// another layer size; any other body edit elsewhere must not invalidate this
// page.
// `linkedPosts` is what the entry's link cards to other posts of this site
// render (`getOwnPostMetadata`): that data lives outside the entry, so a cached
// page would otherwise keep a stale card.
// `digest` is set by the glob loader from the file contents; without one we
// cannot prove the page is unchanged, so it is left uncached.
export const getPostCacheKey = (
  entries: CollectionEntry<"blog">[],
  entry: CollectionEntry<"blog">,
  linkedPosts: readonly unknown[],
): string | undefined => {
  if (entry.digest === undefined) {
    return undefined;
  }

  return toCacheKey([entry.digest, selectStrata(entries, entry), linkedPosts]);
};

// `paginate()` has no cacheKey hook, so key each page on its full props. The
// props only carry `ListEntry` scalars and pagination URLs, never entry bodies.
export const withCacheKey = <T extends GetStaticPathsItem>(
  paths: T[],
): (T & { cacheKey: string })[] =>
  paths.map((path) => Object.assign(path, { cacheKey: toCacheKey(path.props) }));
