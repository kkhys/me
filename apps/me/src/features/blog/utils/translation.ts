import { getCollection } from "astro:content";
import type { CollectionEntry } from "astro:content";
import { getFeatures } from "#/config/feature";
import { getPublicBlogEntries } from "#/features/blog/utils/entry";
import { readContentPostSources } from "#/features/blog/utils/read-post-sources";
import { reportTranslations } from "#/features/blog/utils/translation-source";
import type { PostSource } from "#/features/blog/utils/translation-source";

export interface TranslatedPost {
  post: CollectionEntry<"blog">;
  translation: CollectionEntry<"blogEn">;
}

// A `slug` mistyped or left out would otherwise leave the translation
// unpublished with nothing to say so.
export const assertEveryTranslationHasPost = (
  posts: readonly { id: string }[],
  translations: readonly { id: string; filePath?: string | undefined }[],
): void => {
  const ids = new Set(posts.map(({ id }) => id));
  const orphans = translations.filter(({ id }) => !ids.has(id));

  if (orphans.length > 0) {
    throw new Error(
      `Translations without a post: ${orphans.map(({ id, filePath }) => filePath ?? id).join(", ")}. A translation repeats the slug of its post.`,
    );
  }
};

export const pairTranslations = <Post extends { id: string }, Translation extends { id: string }>(
  publicPosts: readonly Post[],
  translations: readonly Translation[],
): { post: Post; translation: Translation }[] => {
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

// The collection pairs a translation with the post of its slug and keeps one
// of two translations that share a slug, so it cannot tell a translation
// copied from another post with the slug left as it was. The files can.
export const assertTranslationFilesAreValid = (sources: PostSource[]): void => {
  const invalid = reportTranslations(sources)
    .filter(({ status }) => status === "invalid")
    .map(({ directoryName, problem }) => `${directoryName}/${problem}`);

  if (invalid.length > 0) {
    throw new Error(`Posts and translations to fix: ${invalid.join(", ")}.`);
  }
};

export const getCheckedTranslations = async (): Promise<TranslatedPost[]> => {
  const translations = await getCollection("blogEn");
  assertEveryTranslationHasPost(await getCollection("blog"), translations);

  assertTranslationFilesAreValid(readContentPostSources());

  return pairTranslations(await getPublicBlogEntries(), translations);
};

export const getTranslatedPosts = async (): Promise<TranslatedPost[]> => {
  const translated = await getCheckedTranslations();

  return getFeatures(import.meta.env.DEV).english ? translated : [];
};
