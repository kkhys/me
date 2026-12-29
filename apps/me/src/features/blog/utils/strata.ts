import type { CollectionEntry } from "astro:content";
import { getInlinePostIds, getLinkedPostIds } from "#/features/blog/utils/own-post";
import { extractDescription } from "#/utils/extract-description";

type Post = CollectionEntry<"blog">;

export type LayerKind = "current" | "cites" | "citedBy" | "mutual" | "similar";

type LayerSize = "sm" | "md" | "lg";

export type Layer = {
  id: string;
  title: string;
  emoji: string;
  publishedAt: Date;
  kind: LayerKind;
  size: LayerSize;
  citingSentence: string | undefined;
};

const LAYERS_TARGET = 5;
const SIMILAR_MIN = 2;

const SHARED_TAG_SCORE = 2;
const SAME_CATEGORY_SCORE = 1;

const SENTENCE_MAX_LENGTH = 90;
const SENTENCE_MIN_CONTEXT = 8;

const MARKDOWN_LINK = /\[[^\]]*\]\([^)]*\)/gu;
const LIST_MARKER = /^\s*(?:[-*+]|\d+\.)\s+/u;

const SIZE_MD_FROM = 3000;
const SIZE_LG_FROM = 9000;

const GAP_MIN_MONTHS = 4;

const byId = (a: Post, b: Post) => (a.id < b.id ? -1 : 1);

const similarLimit = (linkedCount: number) => Math.max(SIMILAR_MIN, LAYERS_TARGET - linkedCount);

const saysMoreThanTheLink = (line: string) =>
  extractDescription(line.replaceAll(MARKDOWN_LINK, ""), Infinity).length >= SENTENCE_MIN_CONTEXT;

const findInlineCitingSentence = (body: string, id: string): string | undefined => {
  for (const rawLine of body.split("\n")) {
    if (!getInlinePostIds(rawLine).includes(id)) continue;

    const line = rawLine.replace(LIST_MARKER, "");
    if (!saysMoreThanTheLink(line)) continue;

    const text = extractDescription(line, Infinity);
    return text.length <= SENTENCE_MAX_LENGTH
      ? text
      : `${extractDescription(line, SENTENCE_MAX_LENGTH)}…`;
  }

  return undefined;
};

const toSize = (body: string | undefined): LayerSize => {
  const length = body?.length ?? 0;
  if (length >= SIZE_LG_FROM) return "lg";
  return length >= SIZE_MD_FROM ? "md" : "sm";
};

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

export const selectStrata = (entries: Post[], entry: Post): Layer[] => {
  const { category, tags, publishedAt } = entry.data;
  const cited = new Set(getLinkedPostIds(entry.body ?? ""));
  const distance = (post: Post) =>
    Math.abs(post.data.publishedAt.getTime() - publishedAt.getTime());

  const others = entries.filter((post) => post.id !== entry.id);
  const linked = others.flatMap((post) => {
    const cites = cited.has(post.id);
    const citedBy = getLinkedPostIds(post.body ?? "").includes(entry.id);
    if (!cites && !citedBy) return [];

    const kind: LayerKind = cites && citedBy ? "mutual" : cites ? "cites" : "citedBy";
    return [{ post, kind }];
  });
  const linkedIds = new Set(linked.map(({ post }) => post.id));

  const similar = others
    .filter((post) => !linkedIds.has(post.id))
    .map((post) => ({
      post,
      score:
        (tags?.filter((tag) => post.data.tags?.includes(tag)).length ?? 0) * SHARED_TAG_SCORE +
        (post.data.category === category ? SAME_CATEGORY_SCORE : 0),
    }))
    .filter(({ score }) => score > 0)
    .toSorted(
      (a, b) => b.score - a.score || distance(a.post) - distance(b.post) || byId(a.post, b.post),
    )
    .slice(0, similarLimit(linked.length))
    .map(({ post }) => ({ post, kind: "similar" as const }));

  if (linked.length === 0 && similar.length === 0) return [];

  return [...linked, ...similar, { post: entry, kind: "current" as const }]
    .toSorted(
      (a, b) =>
        b.post.data.publishedAt.getTime() - a.post.data.publishedAt.getTime() ||
        byId(a.post, b.post),
    )
    .map(({ post, kind }) => ({
      id: post.id,
      title: post.data.title,
      emoji: post.data.emoji,
      publishedAt: post.data.publishedAt,
      kind,
      size: toSize(post.body),
      citingSentence:
        kind === "citedBy" || kind === "mutual"
          ? findInlineCitingSentence(post.body ?? "", entry.id)
          : undefined,
    }));
};
