import { type CollectionEntry, getCollection } from "astro:content";
import { getFeatures } from "#/config/feature";
import { getPublicBlogEntries } from "#/features/blog/utils/entry";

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

const ENGLISH_POST_ID = /(?<=\/en\/blog\/posts\/)[a-z0-9]+/gu;

export const assertEnglishLinksResolve = (translated: TranslatedPost[]): void => {
  const ids = new Set(translated.map(({ post }) => post.id));
  const broken = translated.flatMap(({ translation }) =>
    (translation.body?.match(ENGLISH_POST_ID) ?? [])
      .filter((id) => !ids.has(id))
      .map((id) => `${translation.filePath ?? translation.id}: /en/blog/posts/${id}`),
  );

  if (broken.length > 0) {
    throw new Error(
      `Links to posts that have no English page: ${broken.join(", ")}. Link the Japanese address of a post until it is translated.`,
    );
  }
};

export const getCheckedTranslations = async (): Promise<TranslatedPost[]> => {
  const translations = await getCollection("blogEn");
  assertEveryTranslationHasPost(await getCollection("blog"), translations);

  const translated = pairTranslations(await getPublicBlogEntries(), translations);
  assertEnglishLinksResolve(translated);

  return translated;
};

export const getTranslatedPosts = async (): Promise<TranslatedPost[]> => {
  const translated = await getCheckedTranslations();

  return getFeatures(import.meta.env.DEV).english ? translated : [];
};
