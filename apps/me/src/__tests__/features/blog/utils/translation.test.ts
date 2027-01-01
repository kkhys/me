import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Post = {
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
};

type Translation = { id: string; body?: string; filePath?: string; data: { title: string } };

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

type Source = { directoryName: string; post: string; translation: string | undefined };

const load = (posts: Post[], translations: Translation[], sources: Source[] = []) => {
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

    const pairs = pairTranslations(posts as never, [translation("a"), translation("b")] as never);

    expect(pairs.map((pair) => [pair.post.id, pair.translation.data.title])).toEqual([
      ["b", "Post b"],
      ["a", "Post a"],
    ]);
  });

  it("names the file of a translation that matches no post", async () => {
    const posts = [post("a")];
    const { assertEveryTranslationHasPost } = await load(posts, []);

    expect(() =>
      assertEveryTranslationHasPost(posts as never, [translation("zzz")] as never),
    ).toThrow("blog/zzz/index.en.mdx");
  });

  it("names a translation by its id when it has no file path", async () => {
    const posts = [post("a")];
    const { assertEveryTranslationHasPost } = await load(posts, []);

    expect(() =>
      assertEveryTranslationHasPost(
        posts as never,
        [{ id: "zzz", data: { title: "Post zzz" } }] as never,
      ),
    ).toThrow("Translations without a post: zzz.");
  });

  it("fails the build over a translation whose slug matches no post", async () => {
    const { getTranslatedPosts } = await load([post("a")], [translation("zzz")]);

    await expect(getTranslatedPosts()).rejects.toThrow("Translations without a post");
  });

  it("passes over the translation of a draft without failing the build", async () => {
    const posts = [post("a"), post("d", { status: "draft" })];
    const { getTranslatedPosts } = await load(posts, [translation("a"), translation("d")]);

    expect((await getTranslatedPosts()).map((pair) => pair.post.id)).toEqual(["a"]);
  });

  it("puts a post under its English title and keeps the rest of its data", async () => {
    const posts = [post("a"), post("b", { category: "Life" })];
    const { getTranslatedPosts, withEnglishTitle } = await load(posts, [translation("b")]);

    const english = (await getTranslatedPosts()).map((pair) => withEnglishTitle(pair));

    expect(english.map(({ id, data }) => [id, data.title, data.category])).toEqual([
      ["b", "Post b", "Life"],
    ]);
    expect(posts[1]?.data.title).toBe("記事 b");
  });

  it("accepts a link to the English page of a translated post", async () => {
    const posts = [post("a"), post("b")];
    const { getTranslatedPosts } = await load(posts, [
      translation("a", "See [the other post](/en/blog/posts/b)."),
      translation("b", "https://example.com/en/blog/posts/a"),
    ]);

    expect(await getTranslatedPosts()).toHaveLength(2);
  });

  it("fails the build over a link to the English page of an untranslated post", async () => {
    const posts = [post("a"), post("b"), post("d", { status: "draft" })];
    const { getTranslatedPosts } = await load(posts, [
      translation("a", "See [b](/en/blog/posts/b) and\n\nhttps://example.com/en/blog/posts/d"),
      translation("d"),
    ]);

    await expect(getTranslatedPosts()).rejects.toThrow(
      "Links to posts that have no English page: blog/a/index.en.mdx: /en/blog/posts/b, blog/a/index.en.mdx: /en/blog/posts/d.",
    );
  });

  it("leaves alone what is not a link to one of this site's posts", async () => {
    const { getTranslatedPosts } = await load(
      [post("a")],
      [
        translation(
          "a",
          [
            "[a guide](https://vercel.example/en/blog/posts/hello-world)",
            "https://other.example/en/blog/posts/zzz",
            "The address is `/en/blog/posts/zzz`.",
            "```txt",
            "https://example.com/en/blog/posts/zzz",
            "[x](/en/blog/posts/zzz)",
            "```",
            "A deeper path, [x](/en/blog/posts/zzz/extra), is not a post either.",
          ].join("\n"),
        ),
      ],
    );

    expect(await getTranslatedPosts()).toHaveLength(1);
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

  it("names a translation by its id when a broken link is in one without a file path", async () => {
    const { getTranslatedPosts } = await load(
      [post("a")],
      [{ id: "a", body: "[b](/en/blog/posts/b)", data: { title: "Post a" } }],
    );

    await expect(getTranslatedPosts()).rejects.toThrow("no English page: a: /en/blog/posts/b.");
  });

  it("has nothing to check in a translation without a body", async () => {
    const { getTranslatedPosts } = await load(
      [post("a")],
      [{ id: "a", data: { title: "Post a" } }],
    );

    expect(await getTranslatedPosts()).toHaveLength(1);
  });

  it("hands back every checked pair, released or not", async () => {
    vi.stubEnv("DEV", false);
    const { getCheckedTranslations, getTranslatedPosts } = await load(
      [post("a")],
      [translation("a")],
    );

    expect((await getCheckedTranslations()).map((pair) => pair.post.id)).toEqual(["a"]);
    expect(await getTranslatedPosts()).toEqual([]);
  });

  it("checks the translations while the English pages are unreleased too", async () => {
    vi.stubEnv("DEV", false);
    const orphan = await load([post("a")], [translation("zzz")]);
    await expect(orphan.getTranslatedPosts()).rejects.toThrow("Translations without a post");

    vi.resetModules();
    vi.doMock("astro:env/client", () => ({ NODE_ENV: "production" }));
    const broken = await load([post("a")], [translation("a", "[b](/en/blog/posts/b)")]);
    await expect(broken.getTranslatedPosts()).rejects.toThrow("no English page");
  });

  it("counts no post as translated while the English pages are unreleased", async () => {
    vi.stubEnv("DEV", false);
    const { getTranslatedPosts } = await load([post("a")], [translation("a")]);

    expect(await getTranslatedPosts()).toEqual([]);
  });
});
