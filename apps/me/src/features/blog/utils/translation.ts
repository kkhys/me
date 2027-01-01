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

export const getTranslatedPosts = async (): Promise<TranslatedPost[]> => {
  if (!getFeatures(import.meta.env.DEV).english) {
    return [];
  }

  const translations = await getCollection("blogEn");
  assertEveryTranslationHasPost(await getCollection("blog"), translations);

  return pairTranslations(await getPublicBlogEntries(), translations);
};
