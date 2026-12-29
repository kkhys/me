import { beforeEach, describe, expect, it, vi } from "vitest";

const createEntry = (
  id: string,
  publishedAt: string,
  status: "published" | "draft" = "published",
) => ({
  id,
  collection: "blog",
  body: "本文は一覧に出ません。",
  data: {
    title: `title-${id}`,
    emoji: "📝",
    category: "Tech",
    tags: ["React"],
    status,
    publishedAt: new Date(publishedAt),
  },
});

const collection = [
  createEntry("middle", "2025-02-01"),
  createEntry("draft", "2025-04-01", "draft"),
  createEntry("newest", "2025-03-01"),
  createEntry("oldest", "2025-01-01"),
];

const loadModule = (env: "production" | "development" = "production") => {
  vi.doMock("astro:env/client", () => ({ NODE_ENV: env }));
  vi.doMock("astro:content", () => ({
    getCollection: vi.fn<() => Promise<typeof collection>>(() => Promise.resolve(collection)),
  }));
  return import("#/features/blog/utils/entry");
};

beforeEach(() => {
  vi.resetModules();
});

describe("getPublicBlogEntries", () => {
  it("returns the published posts, newest first", async () => {
    const { getPublicBlogEntries } = await loadModule();

    expect((await getPublicBlogEntries()).map(({ id }) => id)).toEqual([
      "newest",
      "middle",
      "oldest",
    ]);
  });

  it("returns them oldest first when asked", async () => {
    const { getPublicBlogEntries } = await loadModule();

    expect((await getPublicBlogEntries("asc")).map(({ id }) => id)).toEqual([
      "oldest",
      "middle",
      "newest",
    ]);
  });

  it("keeps drafts in development", async () => {
    const { getPublicBlogEntries } = await loadModule("development");

    expect((await getPublicBlogEntries()).map(({ id }) => id)).toContain("draft");
  });
});

describe("toListEntries", () => {
  it("reduces a blog entry to the fields a list row shows", async () => {
    const { toListEntries } = await loadModule();
    const entry = createEntry("post", "2025-01-01");

    expect(toListEntries([entry] as unknown as Parameters<typeof toListEntries>[0])).toEqual([
      {
        type: "internal",
        id: "post",
        title: "title-post",
        emoji: "📝",
        category: "Tech",
        tags: ["React"],
        status: "published",
        publishedAt: entry.data.publishedAt,
      },
    ]);
  });
});
