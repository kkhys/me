import type { Metadata } from "@kkhys/ui/link-metadata";
import { resolveDescription, resolveTitle } from "#/config/site";
import { getPublicBlogEntries } from "#/features/blog/utils/entry";
import { isNetworkEnabled } from "#/lib/api/metadata";
import { BASE_URL } from "#/utils/base-url";
import { extractDescription } from "#/utils/extract-description";

const POST_URL_PREFIX = `${BASE_URL}/blog/posts/`;
const POST_ID = /^[a-z0-9]+$/u;

/** Slug of the post a URL points at, when it is one of this site's posts. */
export const getOwnPostId = (url: string): string | undefined => {
  if (!url.startsWith(POST_URL_PREFIX)) return undefined;

  const id = url.slice(POST_URL_PREFIX.length).replace(/\/$/u, "");
  return POST_ID.test(id) ? id : undefined;
};

/**
 * Slugs of the own posts an MDX body links to as cards. remark-link-card turns
 * a URL that stands alone in its paragraph into a card, so a line holding
 * nothing but a post URL is the cheap textual equivalent.
 */
export const getCardPostIds = (body: string): string[] => [
  ...new Set(body.split("\n").flatMap((line) => getOwnPostId(line.trim()) ?? [])),
];

// The lookahead accepts a fragment or a link title after the slug and rejects
// a deeper path.
const INLINE_POST_LINK = /(?<=\]\(\/blog\/posts\/)[a-z0-9]+(?=\/?[)#\s])/gu;

const getInlinePostIds = (text: string): string[] => text.match(INLINE_POST_LINK) ?? [];

const INLINE_LINK_TARGET = "](/blog/posts/";

export const getInlineLinkText = (text: string, id: string): string | undefined => {
  for (const match of text.matchAll(INLINE_POST_LINK)) {
    if (match[0] !== id) continue;

    const close = match.index - INLINE_LINK_TARGET.length;
    return text.slice(text.lastIndexOf("[", close) + 1, close);
  }

  return undefined;
};

const linkedPostIds = new Map<string, readonly string[]>();

/**
 * Slugs of every own post an MDX body links to: its cards, plus its inline
 * Markdown links, which the posts write root-relative.
 *
 * Memoised per body, because the connections of a post ask for the links of every
 * post once per post page: unmemoised, that scan of the whole collection took
 * about 40 ms a page.
 */
export const getLinkedPostIds = (body: string): readonly string[] => {
  let ids = linkedPostIds.get(body);
  if (!ids) {
    ids = [...new Set([...getCardPostIds(body), ...getInlinePostIds(body)])];
    linkedPostIds.set(body, ids);
  }
  return ids;
};

const isDeployed = async (url: string): Promise<boolean> => {
  try {
    return (await fetch(url, { method: "HEAD" })).ok;
  } catch {
    return false;
  }
};

let entriesById: Promise<Map<string, Awaited<ReturnType<typeof getPublicBlogEntries>>[number]>>;

const findEntry = async (id: string) => {
  entriesById ??= getPublicBlogEntries().then(
    (entries) => new Map(entries.map((entry) => [entry.id, entry])),
  );
  return (await entriesById).get(id);
};

const resolveOwnPostMetadata = async (id: string): Promise<Metadata | undefined> => {
  const entry = await findEntry(id);
  if (!entry) return undefined;

  // The og:image still comes from the deployed site, because Astro's image
  // pipeline fetches it at build time. A post published in this very build has
  // none there yet; the card goes without until the next build finds it.
  const image = `${BASE_URL}/api/og/${id}.png`;

  return {
    title: resolveTitle(entry.data.title),
    description: resolveDescription(extractDescription(entry.body ?? "")),
    icon: `${BASE_URL}/apple-touch-icon.png`,
    image: (await isDeployed(image))
      ? { src: image, width: undefined, height: undefined, alt: undefined }
      : undefined,
  };
};

const resolved = new Map<string, Promise<Metadata | undefined>>();

/**
 * Link-card metadata for one of this site's posts, read from the collection
 * instead of scraped from the deployed site. Scraping answered 404 for a post
 * published in the same build, and the incremental build then kept the
 * resulting "Not Found" card for as long as the linking post went unedited.
 *
 * The result also feeds the linking page's cache key, so the page is rendered
 * again once the linked post's title, description or og:image availability
 * changes. `undefined` — an unknown or draft slug, or a build that must stay
 * off the network — leaves the card to the scraper.
 */
export const getOwnPostMetadata = (id: string): Promise<Metadata | undefined> => {
  if (!isNetworkEnabled) return Promise.resolve(undefined);

  let metadata = resolved.get(id);
  if (!metadata) {
    metadata = resolveOwnPostMetadata(id);
    resolved.set(id, metadata);
  }
  return metadata;
};
