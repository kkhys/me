import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

interface Post {
  id: string;
  filePath?: string;
  body?: string;
  data: {
    title: string;
    emoji: string;
    category: string;
    tags?: string[];
    status: "published" | "draft";
    publishedAt: Date;
  };
}

interface Translation {
  id: string;
  body?: string;
  filePath?: string;
  data: { title: string };
}

const post = (id: string, overrides: Partial<Post["data"]> = {}): Post => ({
  id,
  filePath: `blog/${id}/index.mdx`,
  body: "",
  data: {
    title: `記事 ${id}`,
    emoji: "🧪",
    category: "Tech",
    tags: ["Astro"],
    status: "published",
    publishedAt: new Date("2024-01-01T00:00:00Z"),
    ...overrides,
  },
});

const translation = (id: string, body = ""): Translation => ({
  id,
  body,
  filePath: `blog/${id}/index.en.mdx`,
  data: { title: `Post ${id}` },
});

interface Source {
  directoryName: string;
  post: string;
  translation: string | undefined;
}

const load = (
  posts: Post[],
  translations: Translation[],
  sources: Source[] = [],
): Promise<typeof import("#/features/blog/utils/translation")> => {
  vi.doMock("#/features/blog/utils/read-post-sources", () => ({
    readContentPostSources: () => sources,
  }));
  vi.doMock("astro:content", () => ({
    getCollection: vi.fn<(name: string) => Promise<unknown[]>>((name) =>
      Promise.resolve(name === "blogEn" ? translations : posts),
    ),
  }));
  return import("#/features/blog/utils/translation");
};

describe("translations", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doMock("astro:env/client", () => ({ NODE_ENV: "production" }));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("pairs each translation with its post, in the order of the posts", async () => {
    const posts = [post("b"), post("a"), post("c")];
    const { pairTranslations } = await load(posts, []);

    const pairs = pairTranslations(posts, [translation("a"), translation("b")]);

    expect(pairs.map((pair) => [pair.post.id, pair.translation.data.title])).toStrictEqual([
      ["b", "Post b"],
      ["a", "Post a"],
    ]);
  });

  it("names the file of a translation that matches no post", async () => {
    const posts = [post("a")];
    const { assertEveryTranslationHasPost } = await load(posts, []);

    expect(() => {
      assertEveryTranslationHasPost(posts, [translation("zzz")]);
    }).toThrow("blog/zzz/index.en.mdx");
  });

  it("names a translation by its id when it has no file path", async () => {
    const posts = [post("a")];
    const { assertEveryTranslationHasPost } = await load(posts, []);

    expect(() => {
      assertEveryTranslationHasPost(posts, [{ id: "zzz" }]);
    }).toThrow("Translations without a post: zzz.");
  });

  it("fails the build over a translation whose slug matches no post", async () => {
    const { getTranslatedPosts } = await load([post("a")], [translation("zzz")]);

    await expect(getTranslatedPosts()).rejects.toThrow("Translations without a post");
  });

  it("passes over the translation of a draft without failing the build", async () => {
    const posts = [post("a"), post("d", { status: "draft" })];
    const { getTranslatedPosts } = await load(posts, [translation("a"), translation("d")]);

    const pairs = await getTranslatedPosts();

    expect(pairs.map((pair) => pair.post.id)).toStrictEqual(["a"]);
  });

  it("puts a post under its English title and keeps the rest of its data", async () => {
    const posts = [post("a"), post("b", { category: "Life" })];
    const { getTranslatedPosts, withEnglishTitle } = await load(posts, [translation("b")]);

    const pairs = await getTranslatedPosts();
    const english = pairs.map((pair) => withEnglishTitle(pair));

    expect(english.map(({ id, data }) => [id, data.title, data.category])).toStrictEqual([
      ["b", "Post b", "Life"],
    ]);
    expect(posts[1]?.data.title).toBe("記事 b");
  });

  it("fails the build over a translation file that carries another post's slug", async () => {
    const { getTranslatedPosts } = await load(
      [post("a"), post("b")],
      [translation("a")],
      [
        {
          directoryName: "2026-01-02",
          post: "---\ntitle: 記事 b\nslug: b\n---\n本文",
          translation: "---\ntitle: Post b\nslug: a\nsourceHash: s0\n---\nText",
        },
      ],
    );

    await expect(getTranslatedPosts()).rejects.toThrow(
      "Posts and translations to fix: 2026-01-02/index.en.mdx: slug is a, the post's is b.",
    );
  });

  it("hands back every checked pair, released or not", async () => {
    vi.stubEnv("DEV", false);
    const { getCheckedTranslations, getTranslatedPosts } = await load(
      [post("a")],
      [translation("a")],
    );

    const checked = await getCheckedTranslations();

    expect(checked.map((pair) => pair.post.id)).toStrictEqual(["a"]);
    await expect(getTranslatedPosts()).resolves.toStrictEqual([]);
  });

  it("checks the translations while the English pages are unreleased too", async () => {
    vi.stubEnv("DEV", false);
    const { getTranslatedPosts } = await load([post("a")], [translation("zzz")]);

    await expect(getTranslatedPosts()).rejects.toThrow("Translations without a post");
  });

  it("counts no post as translated while the English pages are unreleased", async () => {
    vi.stubEnv("DEV", false);
    const { getTranslatedPosts } = await load([post("a")], [translation("a")]);

    await expect(getTranslatedPosts()).resolves.toStrictEqual([]);
  });
});
