import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Connection, ConnectionKind } from "#/features/blog/utils/connections";

const SITE = "https://example.com";

type MockEntry = {
  id: string;
  body?: string;
  data: {
    title: string;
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
  return import("#/features/blog/utils/connections");
};

// selectConnections takes `CollectionEntry<"blog">`; the mock entries cover every
// field it reads, so the cast only bridges the generated content types.
type Entries = Parameters<Awaited<ReturnType<typeof loadModule>>["selectConnections"]>[0];

const connectionsOf = async (
  current: Omit<EntryInput, "id">,
  others: MockEntry[] = candidates,
): Promise<Connection[]> => {
  const collection = [createEntry({ id: "current", ...current }), ...others] as unknown as Entries;
  const { selectConnections } = await loadModule();

  return selectConnections(collection, collection[0]!);
};

const idsOf = (connections: Connection[], kind: ConnectionKind) =>
  connections.filter((connection) => connection.kind === kind).map(({ id }) => id);

const similarTo = async (current: Omit<EntryInput, "id">, others: MockEntry[] = candidates) =>
  idsOf(await connectionsOf(current, others), "similar").toSorted();

const quoteFrom = async (body: string) => {
  const connections = await connectionsOf({ category: "Life" }, [
    createEntry({ id: "other", body }),
  ]);

  return connections.find(({ id }) => id === "other")?.citingSentence;
};

const linkTo = (...ids: string[]) => ids.map((id) => `${SITE}/blog/posts/${id}`).join("\n\n");

beforeEach(() => {
  vi.resetModules();
  vi.doMock("astro:env/client", () => ({ NODE_ENV: "production" }));
});

describe("selectConnections", () => {
  it("holds the post itself as the one current connection", async () => {
    const connections = await connectionsOf({ category: "Tech", tags: ["React"] });

    expect(idsOf(connections, "current")).toEqual(["current"]);
  });

  it("returns what a connection displays", async () => {
    const [connection] = await connectionsOf({ category: "Tech", publishedAt: "2024-01-01" }, [
      createEntry({ id: "other", publishedAt: "2025-03-04" }),
    ]);

    expect(connection).toEqual({
      id: "other",
      title: "title-other",
      publishedAt: new Date("2025-03-04"),
      kind: "similar",
      citingSentence: undefined,
    });
  });

  it("orders the connections newest first, then by id", async () => {
    const connections = await connectionsOf({ category: "Tech", publishedAt: "2025-06-10" }, [
      createEntry({ id: "old", publishedAt: "2024-06-10" }),
      createEntry({ id: "new", publishedAt: "2026-01-01" }),
      createEntry({ id: "z-same-day", publishedAt: "2025-06-10" }),
      createEntry({ id: "a-same-day", publishedAt: "2025-06-10" }),
    ]);

    expect(connections.map(({ id }) => id)).toEqual([
      "new",
      "a-same-day",
      "current",
      "z-same-day",
      "old",
    ]);
  });

  it("returns nothing for a post that would stand alone", async () => {
    expect(await connectionsOf({ category: "DIY", tags: undefined })).toEqual([]);
  });

  describe("linked connections", () => {
    it("marks the posts the body links to, as a card or inline", async () => {
      const body = [
        "前回の記事です。",
        "",
        `${SITE}/blog/posts/a`,
        "",
        "詳しくは[こちら](/blog/posts/g)と[この節](/blog/posts/b#heading)に書きました。",
      ].join("\n");

      const connections = await connectionsOf({ category: "Tech", tags: ["React"], body });

      expect(idsOf(connections, "cites")).toEqual(["a", "b", "g"]);
    });

    it("marks the posts that link here, and leaves alone a link to another post", async () => {
      const connections = await connectionsOf({ category: "Life" }, [
        createEntry({ id: "links-here", body: "続きは[前回の記事](/blog/posts/current)から。" }),
        createEntry({ id: "links-elsewhere", body: "[別の記事](/blog/posts/other)です。" }),
      ]);

      expect(idsOf(connections, "citedBy")).toEqual(["links-here"]);
      expect(connections.map(({ id }) => id)).not.toContain("links-elsewhere");
    });

    it("marks a post linked in both directions as mutual", async () => {
      const connections = await connectionsOf({ category: "Tech", body: linkTo("next") }, [
        createEntry({ id: "next", body: linkTo("current") }),
      ]);

      expect(idsOf(connections, "mutual")).toEqual(["next"]);
      expect(idsOf(connections, "cites")).toEqual([]);
      expect(idsOf(connections, "citedBy")).toEqual([]);
    });

    it("keeps a linked post out of the similar connections", async () => {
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

      expect(idsOf(await connectionsOf({ category: "Tech", body }, others), "cites")).toHaveLength(
        8,
      );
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

    it("is absent on a connection the post only links to", async () => {
      const connections = await connectionsOf(
        { category: "Life", body: "詳しくは[前の記事](/blog/posts/other)に書きました。" },
        [createEntry({ id: "other" })],
      );

      expect(connections.find(({ id }) => id === "other")).toMatchObject({
        kind: "cites",
        citingSentence: undefined,
      });
    });
  });

  describe("similar connections", () => {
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
      const connections = await connectionsOf(current);

      vi.resetModules();
      expect(await connectionsOf(current, candidates.toReversed())).toEqual(connections);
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
