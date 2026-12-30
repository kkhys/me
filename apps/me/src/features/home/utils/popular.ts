const POST_PATH_PATTERN = /^\/blog\/posts\/([^/]+)\/?$/u;

/**
 * The posts among the visited pages, most visited first. Other pages and
 * posts that are gone are dropped, and a post counted under two spellings of
 * its address (with and without the closing slash) is counted once.
 */
export const rankPosts = <T extends { id: string }>(
  pages: readonly { path: string; visitors: number }[],
  posts: readonly T[],
  count: number,
): T[] => {
  const byId = new Map(posts.map((post) => [post.id, post]));
  const visitors = new Map<string, number>();

  for (const { path, visitors: visits } of pages) {
    const id = POST_PATH_PATTERN.exec(path)?.[1];
    if (id && byId.has(id)) visitors.set(id, (visitors.get(id) ?? 0) + visits);
  }

  return [...visitors]
    .toSorted(([, a], [, b]) => b - a)
    .slice(0, count)
    .flatMap(([id]) => byId.get(id) ?? []);
};
