import type { CollectionEntry } from "astro:content";
import { minSimilarEntriesCount, relatedEntriesCount } from "#/config/constant";
import { getPublicBlogEntries } from "#/features/blog/utils/entry";
import { getLinkedPostIds } from "#/features/blog/utils/own-post";
import { extractDescription } from "#/utils/extract-description";

/**
 * How a layer relates to the post being read: `cites` is a post this one
 * links to, `citedBy` one that links here, `mutual` both. `similar` has no
 * link in either direction and is only computed from tags and category.
 */
export type LayerKind = "current" | "cites" | "citedBy" | "mutual" | "similar";

export type LayerSize = "sm" | "md" | "lg";

export type Layer = {
  id: string;
  title: string;
  emoji: string;
  publishedAt: Date;
  kind: LayerKind;
  size: LayerSize;
  /** The sentence in which the layer's post links to the post being read. */
  quote: string | undefined;
};

const QUOTE_MAX_LENGTH = 90;
// Below this, the line around the link is a bare list item or a label such as
// "前回:", which says nothing about why the post was linked.
const QUOTE_MIN_CONTEXT = 8;

const MARKDOWN_LINK = /\[[^\]]*\]\([^)]*\)/gu;
const LIST_MARKER = /^\s*(?:[-*+]|\d+\.)\s+/u;

const SIZE_MD_FROM = 3000;
const SIZE_LG_FROM = 9000;

const GAP_MIN_MONTHS = 4;

/**
 * The line of `body` that links inline to post `id`, as plain text. A card
 * (a URL alone on its line) has no sentence of its own, so it yields nothing.
 */
export const getLinkQuote = (body: string, id: string): string | undefined => {
  const target = `](/blog/posts/${id}`;

  for (const rawLine of body.split("\n")) {
    const at = rawLine.indexOf(target);
    // The character after the slug rules out a longer slug or a deeper path.
    if (at === -1 || !")#/ ".includes(rawLine.charAt(at + target.length))) continue;

    const line = rawLine.replace(LIST_MARKER, "");
    const context = extractDescription(line.replaceAll(MARKDOWN_LINK, ""), Infinity);
    if (context.length < QUOTE_MIN_CONTEXT) continue;

    const text = extractDescription(line, Infinity);
    return text.length <= QUOTE_MAX_LENGTH
      ? text
      : `${extractDescription(line, QUOTE_MAX_LENGTH)}…`;
  }

  return undefined;
};

const toSize = (body: string | undefined): LayerSize => {
  const length = body?.length ?? 0;
  if (length >= SIZE_LG_FROM) return "lg";
  return length >= SIZE_MD_FROM ? "md" : "sm";
};

/**
 * The time between two neighbouring layers, when it is long enough to show
 * as a break in the column. Read in local time, like the dates next to it.
 */
export const formatGap = (newer: Date, older: Date): string | undefined => {
  const months =
    (newer.getFullYear() - older.getFullYear()) * 12 +
    (newer.getMonth() - older.getMonth()) -
    (newer.getDate() < older.getDate() ? 1 : 0);
  if (months < GAP_MIN_MONTHS) return undefined;

  const years = Math.floor(months / 12);
  const rest = months % 12;
  return `${years > 0 ? `${years}年` : ""}${rest > 0 ? `${rest}か月` : ""}`;
};

// The strata of a post, newest layer first, the post itself among them: the
// posts it links to, the posts that link to it, and a few similar ones so a
// post nobody links yet still leads somewhere. Empty when the post would stand
// alone. Shared with the post page's incremental-build cache key, so it must
// stay a pure function of the collection: anything else that changed the
// result (randomness, the clock) would show layers the key never saw.
export const selectStrata = (
  entries: CollectionEntry<"blog">[],
  entry: CollectionEntry<"blog">,
): Layer[] => {
  const { category, tags, publishedAt } = entry.data;
  const cited = new Set(getLinkedPostIds(entry.body ?? ""));
  const distance = (post: CollectionEntry<"blog">) =>
    Math.abs(post.data.publishedAt.getTime() - publishedAt.getTime());

  const others = entries.filter((post) => post.id !== entry.id);
  const linked = others.flatMap((post) => {
    const cites = cited.has(post.id);
    const citedBy = getLinkedPostIds(post.body ?? "").includes(entry.id);
    if (!cites && !citedBy) return [];

    const kind: LayerKind = cites && citedBy ? "mutual" : cites ? "cites" : "citedBy";
    return [{ post, kind, quote: citedBy ? getLinkQuote(post.body ?? "", entry.id) : undefined }];
  });
  const linkedIds = new Set(linked.map(({ post }) => post.id));

  const similar = others
    .filter((post) => !linkedIds.has(post.id))
    // Shared tags weigh double so a cross-category post on the same topic can
    // outrank a same-category post that merely shares the category.
    .map((post) => ({
      post,
      score:
        (tags?.filter((tag) => post.data.tags?.includes(tag)).length ?? 0) * 2 +
        (post.data.category === category ? 1 : 0),
    }))
    .filter(({ score }) => score > 0)
    // Ties go to the post published closest in time. The id makes the order
    // total, so it never depends on the order the collection arrives in.
    .toSorted(
      (a, b) =>
        b.score - a.score ||
        distance(a.post) - distance(b.post) ||
        (a.post.id < b.post.id ? -1 : 1),
    )
    // Links displace the computed layers, but never all of them.
    .slice(0, Math.max(minSimilarEntriesCount, relatedEntriesCount - linked.length))
    .map(({ post }) => ({ post, kind: "similar" as const, quote: undefined }));

  if (linked.length === 0 && similar.length === 0) return [];

  return [...linked, ...similar, { post: entry, kind: "current" as const, quote: undefined }]
    .toSorted(
      (a, b) =>
        b.post.data.publishedAt.getTime() - a.post.data.publishedAt.getTime() ||
        (a.post.id < b.post.id ? -1 : 1),
    )
    .map(({ post, kind, quote }) => ({
      id: post.id,
      title: post.data.title,
      emoji: post.data.emoji,
      publishedAt: post.data.publishedAt,
      kind,
      size: toSize(post.body),
      quote,
    }));
};

export const getStrata = async (id: string): Promise<Layer[]> => {
  const entries = await getPublicBlogEntries();
  const entry = entries.find((post) => post.id === id);

  return entry ? selectStrata(entries, entry) : [];
};
