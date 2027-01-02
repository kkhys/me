import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { Mock } from "vite-plus/test";
import { ogImagePath } from "#/lib/og-gradient";

const SITE = "https://example.com";
const POST_IMAGE = `${SITE}${ogImagePath("/blog/posts/b1linked")}`;

interface MockEntry {
  id: string;
  body: string;
  data: { title: string; status: "published" | "draft"; publishedAt: Date };
}

const entries: MockEntry[] = [
  {
    id: "b1linked",
    body: "リンク先の本文です。\n\n## 見出し\n\n続きの文です。",
    data: { title: "リンク先", status: "published", publishedAt: new Date("2025-01-01") },
  },
  {
    id: "b1draft",
    body: "下書きです。",
    data: { title: "下書き", status: "draft", publishedAt: new Date("2025-01-02") },
  },
];

const translations = [
  {
    id: "b1linked",
    body: "The body of the linked post.\n\n## A heading\n\nIts next sentence.",
    data: { title: "The linked post" },
  },
];

const loadModule = ({ nodeEnv = "production" }: { nodeEnv?: string } = {}): Promise<
  typeof import("#/features/blog/utils/own-post")
> => {
  vi.doMock("astro:env/client", () => ({ NODE_ENV: nodeEnv }));
  vi.doMock("astro:content", () => ({
    getCollection: vi.fn<(name: string) => Promise<unknown[]>>((name) =>
      Promise.resolve(name === "blogEn" ? translations : entries),
    ),
  }));
  return import("#/features/blog/utils/own-post");
};

/** Answers every probe with `status`, and records what was asked for. */
const mockFetch = (status: number): Mock<typeof fetch> => {
  const spy = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status }));
  vi.stubGlobal("fetch", spy);
  return spy;
};

describe("own-post", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("CI", "");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  describe("getOwnPostId", () => {
    it("returns the slug of a post URL on this site", async () => {
      const { getOwnPostId } = await loadModule();

      expect(getOwnPostId(`${SITE}/blog/posts/b1linked`)).toBe("b1linked");
      expect(getOwnPostId(`${SITE}/blog/posts/b1linked/`)).toBe("b1linked");
    });

    it("knows the post and the language of an English address", async () => {
      const { getOwnPost, getOwnPostId } = await loadModule();

      expect(getOwnPost(`${SITE}/en/blog/posts/b1linked`)).toStrictEqual({
        id: "b1linked",
        locale: "en",
      });
      expect(getOwnPost(`${SITE}/blog/posts/b1linked`)).toStrictEqual({
        id: "b1linked",
        locale: "ja",
      });
      expect(getOwnPostId(`${SITE}/en/blog/posts/b1linked/`)).toBe("b1linked");
      expect(getOwnPost(`${SITE}/en/about`)).toBeUndefined();
    });

    it("ignores other sites, other pages and deeper paths", async () => {
      const { getOwnPostId } = await loadModule();

      expect(getOwnPostId("https://other.example/blog/posts/b1linked")).toBeUndefined();
      expect(getOwnPostId(`${SITE}/about`)).toBeUndefined();
      expect(getOwnPostId(`${SITE}/blog/posts/`)).toBeUndefined();
      expect(getOwnPostId(`${SITE}/blog/posts/b1linked/extra`)).toBeUndefined();
      expect(getOwnPostId(`${SITE}/blog/posts/b1linked#heading`)).toBeUndefined();
    });
  });

  describe("getCardPostIds", () => {
    it("collects post URLs that stand alone on a line, once each", async () => {
      const { getCardPostIds } = await loadModule();
      const body = [
        "前回の記事です。",
        "",
        `${SITE}/blog/posts/b1linked`,
        "",
        `  ${SITE}/blog/posts/b1other  `,
        "",
        `本文中の[リンク](${SITE}/blog/posts/b1inline)は対象外です。`,
        "",
        `${SITE}/blog/posts/b1linked`,
        "https://other.example/blog/posts/b1foreign",
      ].join("\n");

      expect(getCardPostIds(body)).toStrictEqual(["b1linked", "b1other"]);
    });
  });

  describe("getLinkedPostIds", () => {
    it("collects cards and root-relative inline links, once each", async () => {
      const { getLinkedPostIds } = await loadModule();
      const body = [
        `${SITE}/blog/posts/b1card`,
        "",
        "[前回](/blog/posts/b1inline)と[その節](/blog/posts/b1anchor#h1abc)、",
        '[末尾のスラッシュ](/blog/posts/b1slash/)、[タイトル付き](/blog/posts/b1title "題")です。',
        "",
        "[カードと同じ記事](/blog/posts/b1card)も[もう一度](/blog/posts/b1inline)書きます。",
      ].join("\n");

      expect(getLinkedPostIds(body)).toStrictEqual([
        "b1card",
        "b1inline",
        "b1anchor",
        "b1slash",
        "b1title",
      ]);
    });

    it("ignores other pages, deeper paths and other sites", async () => {
      const { getLinkedPostIds } = await loadModule();
      const body = [
        "[一覧](/blog/posts)と[タグ](/blog/tags/react)、[深いパス](/blog/posts/b1deep/extra)、",
        "[他のサイト](https://other.example/blog/posts/b1foreign)、文中の /blog/posts/b1bare です。",
      ].join("\n");

      expect(getLinkedPostIds(body)).toStrictEqual([]);
    });

    it("answers a body it has seen from memory", async () => {
      const { getLinkedPostIds } = await loadModule();
      const body = "[前回](/blog/posts/b1inline)";

      expect(getLinkedPostIds(body)).toBe(getLinkedPostIds(body));
    });
  });

  describe("getOwnPostMetadata", () => {
    it("builds the card from the collection, with the og:image once it is deployed", async () => {
      const fetchSpy = mockFetch(200);
      const { getOwnPostMetadata } = await loadModule();

      const metadata = await getOwnPostMetadata("b1linked");

      expect(metadata?.title).toMatch(/^リンク先｜/u);
      expect(metadata?.description).toBe("リンク先の本文です。 続きの文です。");
      expect(metadata?.icon).toBe(`${SITE}/apple-touch-icon.png`);
      expect(metadata?.image?.src).toBe(POST_IMAGE);
      expect(fetchSpy).toHaveBeenCalledExactlyOnceWith(POST_IMAGE, { method: "HEAD" });
    });

    it("builds the card of an English address from the translation", async () => {
      const fetchSpy = mockFetch(200);
      const { getOwnPostMetadata } = await loadModule();

      const metadata = await getOwnPostMetadata("b1linked", "en");

      expect(metadata?.title).toMatch(/^The linked post \| /u);
      expect(metadata?.description).toBe("The body of the linked post. Its next sentence.");
      expect(metadata?.image?.src).toBe(POST_IMAGE);
      expect(fetchSpy).toHaveBeenCalledExactlyOnceWith(POST_IMAGE, { method: "HEAD" });
    });

    it("keeps the cards of the two languages of a post apart", async () => {
      mockFetch(200);
      const { getOwnPostMetadata } = await loadModule();

      const japanese = await getOwnPostMetadata("b1linked");
      const english = await getOwnPostMetadata("b1linked", "en");

      expect(japanese?.title).toMatch(/^リンク先｜/u);
      expect(english?.title).toMatch(/^The linked post/u);
    });

    it("leaves the English address of an untranslated post to the scraper", async () => {
      mockFetch(200);
      const { getOwnPostMetadata } = await loadModule();

      await expect(getOwnPostMetadata("b1draft", "en")).resolves.toBeUndefined();
      await expect(getOwnPostMetadata("unknown", "en")).resolves.toBeUndefined();
    });

    it("keeps the title and description when the og:image is not deployed yet", async () => {
      mockFetch(404);
      const { getOwnPostMetadata } = await loadModule();

      const metadata = await getOwnPostMetadata("b1linked");

      expect(metadata?.title).toMatch(/^リンク先｜/u);
      expect(metadata?.image).toBeUndefined();
    });

    it("drops the og:image when the probe cannot reach the site", async () => {
      vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockRejectedValue(new Error("offline")));
      const { getOwnPostMetadata } = await loadModule();

      const metadata = await getOwnPostMetadata("b1linked");

      expect(metadata?.image).toBeUndefined();
    });

    it("probes each post once per build", async () => {
      const fetchSpy = mockFetch(200);
      const { getOwnPostMetadata } = await loadModule();

      const [first, second] = await Promise.all([
        getOwnPostMetadata("b1linked"),
        getOwnPostMetadata("b1linked"),
      ]);

      expect(first).toBe(second);
      expect(fetchSpy).toHaveBeenCalledOnce();
    });

    it("leaves unknown and draft slugs to the scraper", async () => {
      const fetchSpy = mockFetch(200);
      const { getOwnPostMetadata } = await loadModule();

      await expect(getOwnPostMetadata("b1missing")).resolves.toBeUndefined();
      await expect(getOwnPostMetadata("b1draft")).resolves.toBeUndefined();
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("stays off the network outside production builds and in CI", async () => {
      const fetchSpy = mockFetch(200);

      const dev = await loadModule({ nodeEnv: "development" });

      await expect(dev.getOwnPostMetadata("b1linked")).resolves.toBeUndefined();

      vi.resetModules();
      vi.stubEnv("CI", "true");
      const ci = await loadModule();

      await expect(ci.getOwnPostMetadata("b1linked")).resolves.toBeUndefined();

      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });

  describe("getOwnPostCardMetadata", () => {
    it("resolves the cards of a body, in order, and none for a missing body", async () => {
      mockFetch(200);
      const { getOwnPostCardMetadata } = await loadModule();

      const cards = await getOwnPostCardMetadata(
        `本文\n\n${SITE}/blog/posts/b1linked\n\n${SITE}/blog/posts/b1draft\n`,
      );

      expect(cards.map((card) => card?.title)).toStrictEqual([
        expect.stringContaining("リンク先"),
        undefined,
      ]);
      await expect(getOwnPostCardMetadata(undefined)).resolves.toStrictEqual([]);
    });

    it("resolves a card to an English address in English", async () => {
      mockFetch(200);
      const { getOwnPostCardMetadata } = await loadModule();

      const cards = await getOwnPostCardMetadata(`Text\n\n${SITE}/en/blog/posts/b1linked\n`);

      expect(cards.map((card) => card?.title)).toStrictEqual([
        expect.stringContaining("The linked post"),
      ]);
    });
  });
});
