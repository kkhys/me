import type { CollectionEntry, InferEntrySchema } from "astro:content";
import { relatedEntriesCount } from "#/config/constant";
import { getPublicBlogEntries } from "#/features/blog/utils/entry";

export type RelatedPostsInput = { id: string } & Pick<
  InferEntrySchema<"blog">,
  "category" | "tags"
>;

// Deterministic part of related-post selection, shared with the post page's
// incremental-build cache key so the key tracks exactly the inputs that can
// change which posts are shown.
export const scoreRelatedPosts = (
  entries: CollectionEntry<"blog">[],
  { id, category, tags }: RelatedPostsInput,
) =>
  entries
    .filter((post) => post.id !== id)
    // Shared tags weigh double so a cross-category post on the same topic can
    // outrank a same-category post that merely shares the category.
    .map((post) => ({
      post,
      score:
        (tags?.filter((tag) => post.data.tags?.includes(tag)).length ?? 0) * 2 +
        (post.data.category === category ? 1 : 0),
    }))
    .filter(({ score }) => score > 0)
    .toSorted((a, b) => b.score - a.score);

export const getRelatedPosts = async (input: RelatedPostsInput) => {
  const scored = scoreRelatedPosts(await getPublicBlogEntries(), input);

  // Shuffle within same score
  scored.sort((a, b) => b.score - a.score || Math.random() - 0.5);

  return scored.map(({ post }) => post).slice(0, relatedEntriesCount);
};
