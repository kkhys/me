import type { CollectionEntry } from "astro:content";
import { relatedEntriesCount } from "#/config/constant";
import { getPublicBlogEntries } from "#/features/blog/utils/entry";
import { getLinkedPostIds } from "#/features/blog/utils/own-post";

// A post that links here was written with this one in mind, so the link
// outweighs a single shared tag.
const BACKLINK_SCORE = 3;

// The related list of a post, in display order. Shared with the post page's
// incremental-build cache key, so it must stay a pure function of the
// collection: anything else that changed the result (randomness, the clock)
// would show posts the key never saw.
export const selectRelatedPosts = (
  entries: CollectionEntry<"blog">[],
  entry: CollectionEntry<"blog">,
): CollectionEntry<"blog">[] => {
  const { category, tags, publishedAt } = entry.data;
  // The body has already offered these to the reader.
  const linked = new Set(getLinkedPostIds(entry.body ?? ""));
  const distance = (post: CollectionEntry<"blog">): number =>
    Math.abs(post.data.publishedAt.getTime() - publishedAt.getTime());

  return (
    entries
      .filter((post) => post.id !== entry.id && !linked.has(post.id))
      // Shared tags weigh double so a cross-category post on the same topic can
      // outrank a same-category post that merely shares the category.
      .map((post) => ({
        post,
        score:
          (tags?.filter((tag) => post.data.tags?.includes(tag) === true).length ?? 0) * 2 +
          (post.data.category === category ? 1 : 0) +
          (getLinkedPostIds(post.body ?? "").includes(entry.id) ? BACKLINK_SCORE : 0),
      }))
      .filter(({ score }) => score > 0)
      // Ties go to the post published closest in time, where the other parts
      // of a series sit. The id makes the order total, so it never depends on
      // the order the collection arrives in.
      .toSorted(
        (a, b) =>
          b.score - a.score ||
          distance(a.post) - distance(b.post) ||
          (a.post.id < b.post.id ? -1 : 1),
      )
      .slice(0, relatedEntriesCount)
      .map(({ post }) => post)
  );
};

export const getRelatedPosts = async (id: string): Promise<CollectionEntry<"blog">[]> => {
  const entries = await getPublicBlogEntries();
  const entry = entries.find((post) => post.id === id);

  return entry ? selectRelatedPosts(entries, entry) : [];
};
