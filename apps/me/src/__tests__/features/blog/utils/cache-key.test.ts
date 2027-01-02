import type { CollectionEntry } from "astro:content";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

type Entry = CollectionEntry<"blog">;

const createEntry = (
  id: string,
  overrides: Partial<Entry["data"]> & {
    digest?: string | undefined;
    body?: string | undefined;
  } = {},
): Entry => {
  const { digest, body, ...data } = overrides;
  return {
    id,
    collection: "blog",
    ...(digest !== undefined && { digest }),
    ...(body !== undefined && { body }),
    data: {
      title: `title-${id}`,
      emoji: "📝",
      category: "Tech",
      status: "published",
      publishedAt: new Date("2025-01-01"),
      ...data,
    },
  };
};

const first = (entries: Entry[]): Entry => {
  const [entry] = entries;
  if (entry === undefined) {
    throw new Error("no entries");
  }
  return entry;
};

const loadModule = (): Promise<typeof import("#/features/blog/utils/cache-key")> => {
  vi.doMock("astro:env/client", () => ({ NODE_ENV: "production" }));
  vi.doMock("astro:content", () => ({ getCollection: vi.fn<() => Promise<never[]>>() }));
  return import("#/features/blog/utils/cache-key");
};

describe("toCacheKey", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("is stable for equal input and distinct for different input", async () => {
    const { toCacheKey } = await loadModule();

    expect(toCacheKey({ a: 1, b: [new Date("2025-01-01")] })).toBe(
      toCacheKey({ a: 1, b: [new Date("2025-01-01")] }),
    );
    expect(toCacheKey({ a: 1 })).not.toBe(toCacheKey({ a: 2 }));
    expect(toCacheKey({ a: 1 })).toMatch(/^[0-9a-f]{16}$/u);
  });
});

describe("withCacheKey", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("keys each path on its props and keeps params and props intact", async () => {
    const { toCacheKey, withCacheKey } = await loadModule();
    const paths = [
      { params: { page: undefined }, props: { page: { data: ["a"], currentPage: 1 } } },
      { params: { page: "2" }, props: { page: { data: ["b"], currentPage: 2 } } },
    ];

    const keyed = withCacheKey(paths);

    expect(keyed).toHaveLength(2);
    expect(keyed[0]).toStrictEqual({ ...paths[0], cacheKey: toCacheKey(paths[0]?.props) });
    expect(keyed[1]).toStrictEqual({ ...paths[1], cacheKey: toCacheKey(paths[1]?.props) });
    expect(keyed[0]?.cacheKey).not.toBe(keyed[1]?.cacheKey);
  });
});

describe("getPostCacheKey", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  const target = createEntry("target", { digest: "d-target", tags: ["React"] });
  const sibling = createEntry("sibling", { digest: "d-sibling", tags: ["React"] });
  const unrelated = createEntry("unrelated", { digest: "d-unrelated", category: "Life" });

  it("returns undefined when the entry has no digest", async () => {
    const { getPostCacheKey } = await loadModule();
    const noDigest = createEntry("no-digest");

    expect(getPostCacheKey([noDigest], noDigest, [])).toBeUndefined();
  });

  it("is deterministic across calls", async () => {
    const { getPostCacheKey } = await loadModule();
    const entries = [target, sibling, unrelated];

    expect(getPostCacheKey(entries, first(entries), [])).toBe(
      getPostCacheKey(entries, first(entries), []),
    );
  });

  it("changes when the entry body or a related post's displayed data changes", async () => {
    const { getPostCacheKey } = await loadModule();
    const entries = [target, sibling, unrelated];
    const base = getPostCacheKey(entries, first(entries), []);

    const edited = [
      createEntry("target", { digest: "d-target-2", tags: ["React"] }),
      sibling,
      unrelated,
    ];

    expect(getPostCacheKey(edited, first(edited), [])).not.toBe(base);

    const renamedSibling = [
      target,
      createEntry("sibling", { digest: "d-sibling", tags: ["React"], title: "renamed" }),
      unrelated,
    ];

    expect(getPostCacheKey(renamedSibling, first(renamedSibling), [])).not.toBe(base);
  });

  it("changes when a new related post appears but not when an unrelated post changes", async () => {
    const { getPostCacheKey } = await loadModule();
    const entries = [target, sibling, unrelated];
    const base = getPostCacheKey(entries, first(entries), []);

    const withNewRelated = [
      target,
      sibling,
      unrelated,
      createEntry("newcomer", { digest: "d-new", tags: ["React"] }),
    ];

    expect(getPostCacheKey(withNewRelated, first(withNewRelated), [])).not.toBe(base);

    const unrelatedEdited = [
      target,
      sibling,
      createEntry("unrelated", { digest: "d-unrelated-2", category: "Life", title: "renamed" }),
    ];

    expect(getPostCacheKey(unrelatedEdited, first(unrelatedEdited), [])).toBe(base);
  });

  it("ignores body-only edits of a related post", async () => {
    const { getPostCacheKey } = await loadModule();
    const entries = [target, sibling];
    const base = getPostCacheKey(entries, first(entries), []);

    const siblingBodyEdited = [
      target,
      createEntry("sibling", { digest: "d-sibling-2", tags: ["React"] }),
    ];

    expect(getPostCacheKey(siblingBodyEdited, first(siblingBodyEdited), [])).toBe(base);
  });

  it("changes when another post gains a link to the entry, not on its other body edits", async () => {
    const { getPostCacheKey } = await loadModule();
    const later = createEntry("later", { digest: "d-later", tags: ["React"] });
    const entries = [target, sibling, later];
    const base = getPostCacheKey(entries, first(entries), []);

    // "later" ties with "sibling" and sorts first by id; the link lifts
    // "sibling" above it.
    const siblingLinksBack = [
      target,
      createEntry("sibling", {
        digest: "d-sibling-2",
        tags: ["React"],
        body: "[前回](/blog/posts/target)",
      }),
      later,
    ];

    expect(getPostCacheKey(siblingLinksBack, first(siblingLinksBack), [])).not.toBe(base);

    const siblingLinksElsewhere = [
      target,
      createEntry("sibling", {
        digest: "d-sibling-3",
        tags: ["React"],
        body: "[別の記事](/blog/posts/unrelated)",
      }),
      later,
    ];

    expect(getPostCacheKey(siblingLinksElsewhere, first(siblingLinksElsewhere), [])).toBe(base);
  });

  it("changes when the entry's body links to a related post, which then leaves the list", async () => {
    const { getPostCacheKey } = await loadModule();
    const entries = [target, sibling];
    const linking = [
      createEntry("target", {
        digest: "d-target",
        tags: ["React"],
        body: "https://example.com/blog/posts/sibling",
      }),
      sibling,
    ];

    expect(getPostCacheKey(linking, first(linking), [])).not.toBe(
      getPostCacheKey(entries, first(entries), []),
    );
  });

  it("ignores a new post that ranks below the ones shown", async () => {
    const { getPostCacheKey } = await loadModule();
    const shown = ["s1", "s2", "s3", "s4", "s5"].map((id) =>
      createEntry(id, { digest: `d-${id}`, tags: ["React"] }),
    );
    const entries = [target, ...shown];
    const base = getPostCacheKey(entries, first(entries), []);

    const withLowerRanked = [
      target,
      ...shown,
      createEntry("category-only", { digest: "d-category-only" }),
    ];

    expect(getPostCacheKey(withLowerRanked, first(withLowerRanked), [])).toBe(base);

    const withHigherRanked = [
      target,
      ...shown,
      createEntry("links-back", {
        digest: "d-links-back",
        tags: ["React"],
        body: "[前回](/blog/posts/target)",
      }),
    ];

    expect(getPostCacheKey(withHigherRanked, first(withHigherRanked), [])).not.toBe(base);
  });

  it("changes when what a link card to another own post renders changes", async () => {
    const { getPostCacheKey } = await loadModule();
    const entries = [target, sibling];
    const card = { title: "linked", description: "body", icon: "icon.png", image: undefined };
    const base = getPostCacheKey(entries, first(entries), [card]);

    expect(getPostCacheKey(entries, first(entries), [{ ...card }])).toBe(base);
    expect(getPostCacheKey(entries, first(entries), [])).not.toBe(base);
    expect(getPostCacheKey(entries, first(entries), [{ ...card, title: "renamed" }])).not.toBe(
      base,
    );
    // The og:image of a post published in the same build only exists on the
    // deployed site from the next build on.
    expect(
      getPostCacheKey(entries, first(entries), [{ ...card, image: { src: "og.png" } }]),
    ).not.toBe(base);
  });
});
