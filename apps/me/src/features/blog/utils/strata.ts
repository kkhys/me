import type { CollectionEntry } from "astro:content";
import { getInlineLinkText, getLinkedPostIds } from "#/features/blog/utils/own-post";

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

const LIST_MARKER = /^\s*(?:[-*+]|\d+\.)\s+/u;
const AFTER_SENTENCE_END = /(?<=[。！？!?])/u;
const MARKDOWN_IMAGE = /!\[[^\]]*\]\([^)]*\)/gu;
const MARKDOWN_LINK = /\[([^\]]*)\]\([^)]*\)/gu;
const FOOTNOTE_REF = /\[\^[^\]]*\]/gu;
const INLINE_MARKERS = /[`*]/gu;
const HTML_TAG = /<[^>]+>/gu;

const SIZE_MD_FROM = 3000;
const SIZE_LG_FROM = 9000;

const GAP_MIN_MONTHS = 4;

const byId = (a: Post, b: Post) => (a.id < b.id ? -1 : 1);

const bodyOf = (post: Post) => post.body ?? "";

const similarLimit = (linkedCount: number) => Math.max(SIMILAR_MIN, LAYERS_TARGET - linkedCount);

const toPlainText = (markdown: string): string => {
  let text = markdown
    .replaceAll(MARKDOWN_IMAGE, "")
    .replaceAll(MARKDOWN_LINK, "$1")
    .replaceAll(FOOTNOTE_REF, "")
    .replaceAll(INLINE_MARKERS, "");

  // One pass strips every tag, but CodeQL
  // (js/incomplete-multi-character-sanitization) only accepts a replace that
  // runs to a fixpoint.
  let previous: string;
  do {
    previous = text;
    text = text.replaceAll(HTML_TAG, "");
  } while (text !== previous);

  return text.trim();
};

const clipAround = (text: string, anchor: string): string => {
  if (text.length <= SENTENCE_MAX_LENGTH) return text;

  const room = SENTENCE_MAX_LENGTH - anchor.length;
  const start = Math.max(
    0,
    Math.min(text.indexOf(anchor) - Math.floor(room / 2), text.length - SENTENCE_MAX_LENGTH),
  );
  const end = start + SENTENCE_MAX_LENGTH;

  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
};

const findInlineCitingSentence = (body: string, id: string): string | undefined => {
  for (const rawLine of body.split("\n")) {
    for (const sentence of rawLine.replace(LIST_MARKER, "").split(AFTER_SENTENCE_END)) {
      const linkText = getInlineLinkText(sentence, id);
      if (linkText === undefined) continue;

      const text = toPlainText(sentence);
      const anchor = toPlainText(linkText);
      if (text.length - anchor.length < SENTENCE_MIN_CONTEXT) continue;

      return clipAround(text, anchor);
    }
  }

  return undefined;
};

const toSize = ({ length }: string): LayerSize => {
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
  const cited = new Set(getLinkedPostIds(bodyOf(entry)));
  const distance = (post: Post) =>
    Math.abs(post.data.publishedAt.getTime() - publishedAt.getTime());

  const others = entries.filter((post) => post.id !== entry.id);
  const linked = others.flatMap((post) => {
    const cites = cited.has(post.id);
    const citedBy = getLinkedPostIds(bodyOf(post)).includes(entry.id);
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
      size: toSize(bodyOf(post)),
      citingSentence:
        kind === "citedBy" || kind === "mutual"
          ? findInlineCitingSentence(bodyOf(post), entry.id)
          : undefined,
    }));
};
