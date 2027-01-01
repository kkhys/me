import { dirname } from "node:path";
import { type CollectionEntry, getCollection } from "astro:content";
import { getFeatures } from "#/config/feature";
import { getPublicBlogEntries } from "#/features/blog/utils/entry";
import { BASE_URL } from "#/utils/base-url";

export type TranslatedPost = {
  post: CollectionEntry<"blog">;
  translation: CollectionEntry<"blogEn">;
};

// A `slug` mistyped or left out would otherwise leave the translation
// unpublished with nothing to say so.
export const assertEveryTranslationHasPost = (
  posts: CollectionEntry<"blog">[],
  translations: CollectionEntry<"blogEn">[],
): void => {
  const ids = new Set(posts.map(({ id }) => id));
  const orphans = translations.filter(({ id }) => !ids.has(id));

  if (orphans.length > 0) {
    throw new Error(
      `Translations without a post: ${orphans.map(({ id, filePath }) => filePath ?? id).join(", ")}. A translation repeats the slug of its post.`,
    );
  }
};

export const pairTranslations = (
  publicPosts: CollectionEntry<"blog">[],
  translations: CollectionEntry<"blogEn">[],
): TranslatedPost[] => {
  const byId = new Map(translations.map((translation) => [translation.id, translation]));

  return publicPosts.flatMap((post) => {
    const translation = byId.get(post.id);
    return translation ? [{ post, translation }] : [];
  });
};

export const withEnglishTitle = ({ post, translation }: TranslatedPost): CollectionEntry<"blog"> =>
  Object.assign({}, post, {
    data: Object.assign({}, post.data, { title: translation.data.title }),
  });

const CODE = /^```[\s\S]*?^```|`[^`\n]*`/gmu;

// A link card (the address alone on a line) or the target of a Markdown link.
const ENGLISH_POST_LINK =
  /(?:^|\]\()([^\s()]*?)\/en\/blog\/posts\/([a-z0-9]+)(?=\/?(?:[)#\s]|$))/gmu;

export const assertEnglishLinksResolve = (translated: TranslatedPost[]): void => {
  const ids = new Set(translated.map(({ post }) => post.id));
  const broken = translated.flatMap(({ translation }) =>
    [...(translation.body ?? "").replaceAll(CODE, "").matchAll(ENGLISH_POST_LINK)]
      .filter(([, origin, id]) => (origin === "" || origin === BASE_URL) && !ids.has(String(id)))
      .map(([, , id]) => `${translation.filePath ?? translation.id}: /en/blog/posts/${id}`),
  );

  if (broken.length > 0) {
    throw new Error(
      `Links to posts that have no English page: ${broken.join(", ")}. Link the Japanese address of a post until it is translated.`,
    );
  }
};

// A translation is paired with its post by slug alone. One copied from
// another post with the slug left as it was would be published as that
// post's, so the two files must share a directory as well.
export const assertTranslationsSitBesideTheirPosts = (translated: TranslatedPost[]): void => {
  const misplaced = translated
    .filter(
      ({ post, translation }) =>
        post.filePath !== undefined &&
        translation.filePath !== undefined &&
        dirname(post.filePath) !== dirname(translation.filePath),
    )
    .map(({ post, translation }) => `${translation.filePath} (the post is ${post.filePath})`);

  if (misplaced.length > 0) {
    throw new Error(
      `Translations that carry the slug of a post in another directory: ${misplaced.join(", ")}.`,
    );
  }
};

export const getCheckedTranslations = async (): Promise<TranslatedPost[]> => {
  const translations = await getCollection("blogEn");
  assertEveryTranslationHasPost(await getCollection("blog"), translations);

  const translated = pairTranslations(await getPublicBlogEntries(), translations);
  assertTranslationsSitBesideTheirPosts(translated);
  assertEnglishLinksResolve(translated);

  return translated;
};

export const getTranslatedPosts = async (): Promise<TranslatedPost[]> => {
  const translated = await getCheckedTranslations();

  return getFeatures(import.meta.env.DEV).english ? translated : [];
};
