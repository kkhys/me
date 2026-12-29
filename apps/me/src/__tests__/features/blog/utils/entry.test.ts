import { beforeEach, describe, expect, it, vi } from "vitest";

const loadModule = () => {
  vi.doMock("astro:env/client", () => ({ NODE_ENV: "production" }));
  vi.doMock("astro:content", () => ({ getCollection: vi.fn<() => Promise<never[]>>() }));
  return import("#/features/blog/utils/entry");
};

describe("toListEntries", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("reduces a blog entry to the fields a list row shows", async () => {
    const { toListEntries } = await loadModule();
    const publishedAt = new Date("2025-01-01");
    const entry = {
      id: "post",
      collection: "blog",
      body: "本文は一覧に出ません。",
      data: {
        title: "記事",
        emoji: "📝",
        category: "Tech",
        tags: ["React"],
        status: "published",
        publishedAt,
      },
    };

    expect(toListEntries([entry] as unknown as Parameters<typeof toListEntries>[0])).toEqual([
      {
        type: "internal",
        id: "post",
        title: "記事",
        emoji: "📝",
        category: "Tech",
        tags: ["React"],
        status: "published",
        publishedAt,
      },
    ]);
  });
});
