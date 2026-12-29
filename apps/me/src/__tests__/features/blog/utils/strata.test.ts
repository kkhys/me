import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Layer, LayerKind } from "#/features/blog/utils/strata";

const SITE = "https://example.com";

type MockEntry = {
  id: string;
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

type EntryInput = {
  id: string;
  category?: string;
  tags?: string[] | undefined;
  status?: MockEntry["data"]["status"];
  publishedAt?: string;
  body?: string;
};

const createEntry = ({ id, category, tags, status, publishedAt, body }: EntryInput): MockEntry => ({
  id,
  ...(body !== undefined && { body }),
  data: {
    title: `title-${id}`,
    emoji: "📝",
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

const loadModule = () => {
  vi.doMock("astro:content", () => ({ getCollection: vi.fn<() => Promise<never[]>>() }));
  return import("#/features/blog/utils/strata");
};

// selectStrata takes `CollectionEntry<"blog">`; the mock entries cover every
// field it reads, so the cast only bridges the generated content types.
type Entries = Parameters<Awaited<ReturnType<typeof loadModule>>["selectStrata"]>[0];

const strataOf = async (
  current: Omit<EntryInput, "id">,
  others: MockEntry[] = candidates,
): Promise<Layer[]> => {
  const collection = [createEntry({ id: "current", ...current }), ...others] as unknown as Entries;
  const { selectStrata } = await loadModule();

  return selectStrata(collection, collection[0]!);
};

const idsOf = (layers: Layer[], kind: LayerKind) =>
  layers.filter((layer) => layer.kind === kind).map(({ id }) => id);

const similarTo = async (current: Omit<EntryInput, "id">, others: MockEntry[] = candidates) =>
  idsOf(await strataOf(current, others), "similar").toSorted();

const quoteFrom = async (body: string) => {
  const layers = await strataOf({ category: "Life" }, [createEntry({ id: "other", body })]);

  return layers.find(({ id }) => id === "other")?.citingSentence;
};

const linkTo = (...ids: string[]) => ids.map((id) => `${SITE}/blog/posts/${id}`).join("\n\n");

const gap = async (newer: string, older: string) => {
  const { formatGap } = await loadModule();

  return formatGap(new Date(newer), new Date(older));
};

beforeEach(() => {
  vi.resetModules();
  vi.doMock("astro:env/client", () => ({ NODE_ENV: "production" }));
});

describe("selectStrata", () => {
  it("holds the post itself as the one current layer", async () => {
    const layers = await strataOf({ category: "Tech", tags: ["React"] });

    expect(idsOf(layers, "current")).toEqual(["current"]);
  });

  it("returns what a layer displays", async () => {
    const [layer] = await strataOf({ category: "Tech", publishedAt: "2024-01-01" }, [
      createEntry({ id: "other", publishedAt: "2025-03-04" }),
    ]);

    expect(layer).toEqual({
      id: "other",
      title: "title-other",
      emoji: "📝",
      publishedAt: new Date("2025-03-04"),
      kind: "similar",
      size: "sm",
      citingSentence: undefined,
    });
  });

  it("orders the layers newest first, then by id", async () => {
    const layers = await strataOf({ category: "Tech", publishedAt: "2025-06-10" }, [
      createEntry({ id: "old", publishedAt: "2024-06-10" }),
      createEntry({ id: "new", publishedAt: "2026-01-01" }),
      createEntry({ id: "z-same-day", publishedAt: "2025-06-10" }),
      createEntry({ id: "a-same-day", publishedAt: "2025-06-10" }),
    ]);

    expect(layers.map(({ id }) => id)).toEqual([
      "new",
      "a-same-day",
      "current",
      "z-same-day",
      "old",
    ]);
  });

  it("returns nothing for a post that would stand alone", async () => {
    expect(await strataOf({ category: "DIY", tags: undefined })).toEqual([]);
  });

  describe("linked layers", () => {
    it("marks the posts the body links to, as a card or inline", async () => {
      const body = [
        "前回の記事です。",
        "",
        `${SITE}/blog/posts/a`,
        "",
        "詳しくは[こちら](/blog/posts/g)と[この節](/blog/posts/b#heading)に書きました。",
      ].join("\n");

      const layers = await strataOf({ category: "Tech", tags: ["React"], body });

      expect(idsOf(layers, "cites")).toEqual(["a", "b", "g"]);
    });

    it("marks the posts that link here, and leaves alone a link to another post", async () => {
      const layers = await strataOf({ category: "Life" }, [
        createEntry({ id: "links-here", body: "続きは[前回の記事](/blog/posts/current)から。" }),
        createEntry({ id: "links-elsewhere", body: "[別の記事](/blog/posts/other)です。" }),
      ]);

      expect(idsOf(layers, "citedBy")).toEqual(["links-here"]);
      expect(layers.map(({ id }) => id)).not.toContain("links-elsewhere");
    });

    it("marks a post linked in both directions as mutual", async () => {
      const layers = await strataOf({ category: "Tech", body: linkTo("next") }, [
        createEntry({ id: "next", body: linkTo("current") }),
      ]);

      expect(idsOf(layers, "mutual")).toEqual(["next"]);
      expect(idsOf(layers, "cites")).toEqual([]);
      expect(idsOf(layers, "citedBy")).toEqual([]);
    });

    it("keeps a linked post out of the similar layers", async () => {
      const body = linkTo("a");

      expect(await similarTo({ category: "Tech", tags: ["React", "TypeScript"], body })).toEqual([
        "b",
        "e",
        "f",
        "g",
      ]);
    });

    it("shows every linked post, however many there are", async () => {
      const others = Array.from({ length: 8 }, (_, index) =>
        createEntry({ id: `p${index}`, category: "Life" }),
      );
      const body = linkTo(...others.map(({ id }) => id));

      expect(idsOf(await strataOf({ category: "Tech", body }, others), "cites")).toHaveLength(8);
    });
  });

  describe("citing sentence", () => {
    it("is the sentence that links here, as plain text", async () => {
      expect(
        await quoteFrom(
          "はじめに。\nボクシングを始めたときのことは、[6月の**記事**](/blog/posts/current)に書きました。\nおわりに。",
        ),
      ).toBe("ボクシングを始めたときのことは、6月の記事に書きました。");
    });

    it("accepts a fragment after the slug", async () => {
      expect(await quoteFrom("詳しくは[この節](/blog/posts/current#heading)に書きました。")).toBe(
        "詳しくはこの節に書きました。",
      );
    });

    it("is absent for a card, which has no sentence of its own", async () => {
      expect(await quoteFrom(`前回の記事です。\n\n${linkTo("current")}`)).toBeUndefined();
    });

    it("is absent when the line is little more than the link", async () => {
      expect(await quoteFrom("- [第1回の記事のタイトル](/blog/posts/current)")).toBeUndefined();
      expect(await quoteFrom("前回: [第1回の記事のタイトル](/blog/posts/current)")).toBeUndefined();
    });

    it("drops the list marker of a list item", async () => {
      expect(
        await quoteFrom("- 道具については[前の記事](/blog/posts/current)にまとめています。"),
      ).toBe("道具については前の記事にまとめています。");
    });

    it("skips a link to a post whose slug merely starts the same", async () => {
      expect(
        await quoteFrom(
          "これは[別の記事](/blog/posts/currently)の話です。\n\n[前回の記事](/blog/posts/current)の続きを書きます。",
        ),
      ).toBe("前回の記事の続きを書きます。");
    });

    it("finds the link behind another one on the same line", async () => {
      expect(
        await quoteFrom(
          "[別の記事](/blog/posts/currently)と[前回の記事](/blog/posts/current)の続きを書きます。",
        ),
      ).toBe("別の記事と前回の記事の続きを書きます。");
    });

    it("keeps the words of inline code and of snake_case names", async () => {
      expect(
        await quoteFrom(
          "[SSH鍵で`UseKeychain`を使ったとき](/blog/posts/current)と同じ発想で、`use_key_chain`も試しました。",
        ),
      ).toBe("SSH鍵でUseKeychainを使ったときと同じ発想で、use_key_chainも試しました。");
    });

    it("takes the sentence with the link out of a line of several", async () => {
      expect(
        await quoteFrom(
          "まず別の話をします。続きは[前回の記事](/blog/posts/current)に書きました。最後にまた別の話です。",
        ),
      ).toBe("続きは前回の記事に書きました。");
    });

    it("cuts a long sentence around the link and marks the cuts", async () => {
      const sentence = await quoteFrom(
        `${"長い前置きが続きます、".repeat(10)}[前回の記事](/blog/posts/current)に書きました、${"そして話は続きます、".repeat(10)}おわり。`,
      );

      expect(sentence).toMatch(/^….*前回の記事に書きました.*…$/u);
      expect(sentence).toHaveLength(92);
    });

    it("cuts only the tail when the link opens a long sentence", async () => {
      const sentence = await quoteFrom(
        `[前回](/blog/posts/current)に書きました、${"そして話は続きます、".repeat(10)}おわり。`,
      );

      expect(sentence).toMatch(/^前回に書きました、.*…$/u);
      expect(sentence).toHaveLength(91);
    });

    it("keeps the link in view when it closes a long sentence", async () => {
      const sentence = await quoteFrom(
        `${"長い前置きが続きます、".repeat(10)}[前回](/blog/posts/current)に書きました。`,
      );

      expect(sentence).toMatch(/^….*前回に書きました。$/u);
      expect(sentence).toHaveLength(91);
    });

    it("is absent on a layer the post only links to", async () => {
      const layers = await strataOf(
        { category: "Life", body: "詳しくは[前の記事](/blog/posts/other)に書きました。" },
        [createEntry({ id: "other" })],
      );

      expect(layers.find(({ id }) => id === "other")).toMatchObject({
        kind: "cites",
        citingSentence: undefined,
      });
    });
  });

  describe("size", () => {
    it.each([
      [0, "sm"],
      [2999, "sm"],
      [3000, "md"],
      [8999, "md"],
      [9000, "lg"],
    ])("a body of %i characters is %s", async (length, size) => {
      const layers = await strataOf({ category: "Tech" }, [
        createEntry({ id: "other", body: "あ".repeat(length) }),
      ]);

      expect(layers.find(({ id }) => id === "other")?.size).toBe(size);
    });
  });

  describe("similar layers", () => {
    it("include cross-category posts that share tags, and no others", async () => {
      expect(await similarTo({ category: "Life", tags: ["React"] })).toEqual(["a", "b", "e", "g"]);
    });

    it("keep the highest-scoring posts when more score than fit", async () => {
      expect(await similarTo({ category: "Tech", tags: ["React", "TypeScript"] })).toEqual([
        "a",
        "b",
        "e",
        "f",
        "g",
      ]);
    });

    it("fall back to same-category posts without shared tags", async () => {
      expect(await similarTo({ category: "Life", tags: undefined })).toEqual(["e"]);
    });

    it("break ties by the closest publish date, then by id", async () => {
      const similar = await similarTo({ category: "Tech", publishedAt: "2025-06-10" }, [
        createEntry({ id: "year-before", publishedAt: "2024-06-10" }),
        createEntry({ id: "two-years-before", publishedAt: "2023-06-10" }),
        createEntry({ id: "week-after", publishedAt: "2025-06-17" }),
        createEntry({ id: "day-before", publishedAt: "2025-06-09" }),
        createEntry({ id: "z-day-after", publishedAt: "2025-06-11" }),
        createEntry({ id: "a-day-after", publishedAt: "2025-06-11" }),
        createEntry({ id: "same-day", publishedAt: "2025-06-10" }),
      ]);

      expect(similar).toEqual([
        "a-day-after",
        "day-before",
        "same-day",
        "week-after",
        "z-day-after",
      ]);
    });

    it("are the same however the collection is ordered", async () => {
      const current = { category: "Tech", tags: ["React"] };
      const layers = await strataOf(current);

      vi.resetModules();
      expect(await strataOf(current, candidates.toReversed())).toEqual(layers);
    });

    it("give way to linked posts, down to two", async () => {
      const current = { category: "Tech", tags: ["React", "TypeScript"] };
      expect(await similarTo(current)).toHaveLength(5);
      vi.resetModules();
      expect(await similarTo({ ...current, body: linkTo("c") })).toHaveLength(4);
      vi.resetModules();
      expect(await similarTo({ ...current, body: linkTo("a", "b", "c", "d") })).toEqual(["f", "g"]);
    });
  });
});

describe("formatGap", () => {
  it("is absent between layers less than four months apart", async () => {
    expect(await gap("2026-06-20T12:00", "2026-02-21T12:00")).toBeUndefined();
    expect(await gap("2026-06-20T12:00", "2026-06-20T12:00")).toBeUndefined();
  });

  it("counts whole months", async () => {
    expect(await gap("2026-06-20T12:00", "2026-02-20T12:00")).toBe("4か月");
    expect(await gap("2026-12-22T12:00", "2026-06-20T12:00")).toBe("6か月");
  });

  it("counts years, with and without months left over", async () => {
    expect(await gap("2024-02-16T12:00", "2021-05-09T12:00")).toBe("2年9か月");
    expect(await gap("2026-06-20T12:00", "2025-06-20T12:00")).toBe("1年");
  });
});
