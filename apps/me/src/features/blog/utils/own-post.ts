import type { CollectionEntry } from "astro:content";
import type { Metadata } from "@kkhys/ui/link-metadata";
import { defaultLocale, localeOf, localizePath } from "#/config/i18n";
import type { Locale } from "#/config/i18n";
import { resolveDescription, resolveTitle } from "#/config/site";
import { getPublicBlogEntries } from "#/features/blog/utils/entry";
import { getTranslatedPosts, withEnglishTitle } from "#/features/blog/utils/translation";
import { isNetworkEnabled } from "#/lib/api/metadata";
import { ogImagePath } from "#/lib/og-gradient";
import { BASE_URL } from "#/utils/base-url";
import { extractDescription } from "#/utils/extract-description";

const POST_PATH_PREFIX = "/blog/posts/";
const POST_ID = /^[a-z0-9]+$/u;

interface OwnPost {
  id: string;
  locale: Locale;
}

/** The post a URL points at, and in which language, when it is one of this site's posts. */
export const getOwnPost = (url: string): OwnPost | undefined => {
  if (!url.startsWith(`${BASE_URL}/`)) {
    return undefined;
  }

  const pathname = url.slice(BASE_URL.length);
  const path = localizePath(pathname, defaultLocale);
  if (!path.startsWith(POST_PATH_PREFIX)) {
    return undefined;
  }

  const id = path.slice(POST_PATH_PREFIX.length).replace(/\/$/u, "");
  return POST_ID.test(id) ? { id, locale: localeOf(pathname) } : undefined;
};

/** Slug of the post a URL points at, in either language, when it is one of this site's posts. */
export const getOwnPostId = (url: string): string | undefined => getOwnPost(url)?.id;

// remark-link-card turns a URL that stands alone in its paragraph into a
// card, so a line holding nothing but a post URL is the cheap textual
// equivalent.
const getCardPosts = (body: string): OwnPost[] =>
  body.split("\n").flatMap((line) => getOwnPost(line.trim()) ?? []);

/** Slugs of the own posts an MDX body links to as cards. */
export const getCardPostIds = (body: string): string[] => [
  ...new Set(getCardPosts(body).map(({ id }) => id)),
];

// The lookahead accepts a fragment or a link title after the slug and rejects
// a deeper path.
const INLINE_POST_LINK = /(?<=\]\(\/blog\/posts\/)[a-z0-9]+(?=\/?[)#\s])/gu;

const linkedPostIds = new Map<string, readonly string[]>();

/**
 * Slugs of every own post an MDX body links to: its cards, plus its inline
 * Markdown links, which the posts write root-relative.
 *
 * Memoised per body, because related-post ranking asks for the links of every
 * post once per post page: unmemoised, that scan of the whole collection took
 * about 40 ms a page.
 */
export const getLinkedPostIds = (body: string): readonly string[] => {
  let ids = linkedPostIds.get(body);
  if (!ids) {
    ids = [...new Set([...getCardPostIds(body), ...(body.match(INLINE_POST_LINK) ?? [])])];
    linkedPostIds.set(body, ids);
  }
  return ids;
};

const isDeployed = async (url: string): Promise<boolean> => {
  try {
    const response = await fetch(url, { method: "HEAD" });
    return response.ok;
  } catch {
    return false;
  }
};

type Entries = Promise<Map<string, CollectionEntry<"blog">>>;

const byId = async (entries: Promise<CollectionEntry<"blog">[]>): Entries => {
  const list = await entries;
  return new Map(list.map((entry) => [entry.id, entry]));
};

const entriesByLocale: Partial<Record<Locale, Entries>> = {};

// The English card shows the translation: its title, and its body for the
// description. A post without one has no English page to link to.
const findEntry = async (
  id: string,
  locale: Locale,
): Promise<CollectionEntry<"blog"> | undefined> => {
  entriesByLocale[locale] ??= byId(
    locale === defaultLocale
      ? getPublicBlogEntries()
      : getTranslatedPosts().then((translated) =>
          translated.map((pair) =>
            Object.assign(withEnglishTitle(pair), { body: pair.translation.body }),
          ),
        ),
  );
  const entries = await entriesByLocale[locale];
  return entries.get(id);
};

const resolveOwnPostMetadata = async (
  id: string,
  locale: Locale,
): Promise<Metadata | undefined> => {
  const entry = await findEntry(id, locale);
  if (!entry) {
    return undefined;
  }

  // The og:image still comes from the deployed site, because Astro's image
  // pipeline fetches it at build time. A post published in this very build has
  // none there yet; the card goes without until the next build finds it.
  const image = `${BASE_URL}${ogImagePath(`/blog/posts/${id}`)}`;

  return {
    title: resolveTitle(entry.data.title, locale),
    description: resolveDescription(extractDescription(entry.body ?? "", locale), locale),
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
export const getOwnPostMetadata = async (
  id: string,
  locale: Locale = defaultLocale,
): Promise<Metadata | undefined> => {
  if (!isNetworkEnabled) {
    return undefined;
  }

  const key = `${locale}:${id}`;
  let metadata = resolved.get(key);
  if (!metadata) {
    metadata = resolveOwnPostMetadata(id, locale);
    resolved.set(key, metadata);
  }
  return metadata;
};

export const getOwnPostCardMetadata = async (
  body: string | undefined,
): Promise<(Metadata | undefined)[]> =>
  Promise.all(
    getCardPosts(body ?? "").map(async ({ id, locale }) => getOwnPostMetadata(id, locale)),
  );
