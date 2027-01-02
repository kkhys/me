import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const SITE = "https://example.com";

interface MockEntry {
  id: string;
  body?: string;
  data: {
    title: string;
    category: string;
    tags?: string[];
    status: "published" | "draft";
    publishedAt: Date;
  };
}

interface EntryInput {
  id: string;
  category?: string;
  tags?: string[] | undefined;
  status?: MockEntry["data"]["status"];
  publishedAt?: string;
  body?: string;
}

const createEntry = ({ id, category, tags, status, publishedAt, body }: EntryInput): MockEntry => ({
  id,
  ...(body !== undefined && { body }),
  data: {
    title: id,
    category: category ?? "Tech",
    status: status ?? "published",
    publishedAt: new Date(publishedAt ?? "2025-01-01"),
    ...(tags !== undefined && { tags }),
  },
});

const candidates: MockEntry[] = [
  createEntry({ id: "a", category: "Tech", tags: ["React", "TypeScript"] }),
  createEntry({ id: "b", category: "Tech", tags: ["React"] }),
  createEntry({ id: "c", category: "Tech", tags: ["Go"] }),
  createEntry({ id: "d", category: "Tech" }),
  createEntry({ id: "e", category: "Life", tags: ["React"] }),
  createEntry({ id: "f", category: "Tech", tags: ["TypeScript"] }),
  createEntry({ id: "g", category: "Tech", tags: ["React", "TypeScript", "Go"] }),
];

/** Ids related to a post called "current", in display order. */
const relatedTo = async (
  current: Omit<EntryInput, "id">,
  others: MockEntry[] = candidates,
): Promise<string[]> => {
  const collection = [createEntry({ id: "current", ...current }), ...others];
  vi.doMock("astro:content", () => ({
    getCollection: vi.fn<() => Promise<MockEntry[]>>(() => Promise.resolve(collection)),
  }));
  const { getRelatedPosts } = await import("#/features/blog/utils/related");

  const related = await getRelatedPosts("current");

  return related.map(({ id }) => id);
};

describe("getRelatedPosts", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doMock("astro:env/client", () => ({ NODE_ENV: "production" }));
  });

  it("excludes the current post from results", async () => {
    const ids = await relatedTo({ category: "Tech", tags: ["React"] });

    expect(ids).not.toContain("current");
  });

  it("includes cross-category posts that share tags", async () => {
    const ids = await relatedTo({ category: "Life", tags: ["React"] });

    // "a", "b", "g" are Tech posts sharing the React tag.
    expect(ids).toStrictEqual(expect.arrayContaining(["a", "b", "g"]));
  });

  it("excludes cross-category posts with no shared tags", async () => {
    const ids = await relatedTo({ category: "Life", tags: ["React"] });

    // "c" (Go), "d" (no tags), "f" (TypeScript) are Tech posts without React.
    expect(ids).not.toContain("c");
    expect(ids).not.toContain("d");
    expect(ids).not.toContain("f");
  });

  it("ranks tag matches above posts that only share the category", async () => {
    const ids = await relatedTo({ category: "Life", tags: ["React", "TypeScript"] });

    // "a" and "g" (Tech, 2 shared tags, score 4) outrank "e" (Life, 1 shared
    // tag + same category, score 3), which outranks "b" and "f" (score 2).
    expect(ids).toStrictEqual(["a", "g", "e", "b", "f"]);
  });

  it("ranks posts with more shared tags first", async () => {
    const ids = await relatedTo({ category: "Tech", tags: ["React", "TypeScript"] });

    // Scores: "a" and "g" 5, "b" and "f" 3, "e" 2; "c" and "d" (1) miss the cut.
    expect(ids).toStrictEqual(["a", "g", "b", "f", "e"]);
  });

  it("falls back to same-category posts without shared tags", async () => {
    const ids = await relatedTo({ category: "Life", tags: undefined });

    // Only "e" shares the Life category; nothing else scores.
    expect(ids).toStrictEqual(["e"]);
  });

  it("returns at most relatedEntriesCount posts", async () => {
    const ids = await relatedTo({ category: "Tech", tags: ["React"] });

    expect(ids).toHaveLength(5);
  });

  it("works when current post has no tags", async () => {
    const ids = await relatedTo({ category: "Tech", tags: undefined });

    // Every Tech post scores 1, so the first five by id are shown.
    expect(ids).toStrictEqual(["a", "b", "c", "d", "f"]);
  });

  it("returns empty array when nothing shares a category or tag", async () => {
    const ids = await relatedTo({ category: "DIY", tags: undefined });

    expect(ids).toStrictEqual([]);
  });

  it("returns empty array for a post that is not in the collection", async () => {
    await relatedTo({});
    const { getRelatedPosts } = await import("#/features/blog/utils/related");

    await expect(getRelatedPosts("unknown")).resolves.toStrictEqual([]);
  });

  it("picks the same posts in the same order however the collection is ordered", async () => {
    const current = { category: "Tech", tags: ["React"] };
    const ids = await relatedTo(current);

    await expect(relatedTo(current)).resolves.toStrictEqual(ids);

    vi.resetModules();

    await expect(relatedTo(current, candidates.toReversed())).resolves.toStrictEqual(ids);
  });

  it("breaks ties by the closest publish date, then by id", async () => {
    const ids = await relatedTo({ category: "Tech", publishedAt: "2025-06-10" }, [
      createEntry({ id: "year-before", publishedAt: "2024-06-10" }),
      createEntry({ id: "week-after", publishedAt: "2025-06-17" }),
      createEntry({ id: "z-day-before", publishedAt: "2025-06-09" }),
      createEntry({ id: "day-after", publishedAt: "2025-06-11" }),
      createEntry({ id: "same-day", publishedAt: "2025-06-10" }),
    ]);

    expect(ids).toStrictEqual([
      "same-day",
      "day-after",
      "z-day-before",
      "week-after",
      "year-before",
    ]);
  });

  it("leaves out posts the body already links to, as a card or inline", async () => {
    const body = [
      "前回の記事です。",
      "",
      `${SITE}/blog/posts/a`,
      "",
      "詳しくは[こちら](/blog/posts/g)と[この節](/blog/posts/b#heading)に書きました。",
    ].join("\n");

    const ids = await relatedTo({ category: "Tech", tags: ["React", "TypeScript"], body });

    // Without the links: ["a", "g", "b", "f", "e"].
    expect(ids).toStrictEqual(["f", "e", "c", "d"]);
  });

  it("ranks a post that links to the current one above a single shared tag", async () => {
    const ids = await relatedTo({ category: "Life", tags: ["React"] }, [
      createEntry({ id: "same-tag", category: "Tech", tags: ["React"] }),
      createEntry({ id: "links-here", category: "Tech", body: "[前回](/blog/posts/current)" }),
      createEntry({ id: "links-elsewhere", category: "Tech", body: "[別](/blog/posts/other)" }),
    ]);

    // The link alone scores 3 against the shared tag's 2; a link to another
    // post scores nothing.
    expect(ids).toStrictEqual(["links-here", "same-tag"]);
  });

  it("leaves out a post linked in both directions", async () => {
    const ids = await relatedTo({ category: "Tech", body: `${SITE}/blog/posts/next` }, [
      createEntry({ id: "next", body: `${SITE}/blog/posts/current` }),
      createEntry({ id: "other" }),
    ]);

    expect(ids).toStrictEqual(["other"]);
  });
});
