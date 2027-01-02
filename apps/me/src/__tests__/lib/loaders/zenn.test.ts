import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { Mock } from "vite-plus/test";
import { parseZennFeed, zennLoader } from "#/lib/loaders/zenn";

const buildItem = ({
  title = "<![CDATA[テスト記事]]>",
  link = "https://zenn.dev/kkhys/articles/test-article",
  pubDate = "Sun, 31 May 2026 04:16:54 GMT",
}: {
  title?: string;
  link?: string;
  pubDate?: string;
} = {}): string =>
  `<item><title>${title}</title><description><![CDATA[本文]]></description><link>${link}</link><guid isPermaLink="true">${link}</guid><pubDate>${pubDate}</pubDate></item>`;

const buildFeed = (items: string[]): string =>
  `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>feed</title>${items.join(
    "",
  )}</channel></rss>`;

interface ContextStandIn {
  store: { clear: Mock<() => void>; set: Mock<(entry: unknown) => boolean> };
  meta: {
    get: Mock<(key: string) => string | undefined>;
    set: Mock<(key: string, value: string) => void>;
    delete: Mock<(key: string) => void>;
    has: Mock<(key: string) => boolean>;
  };
  parseData: <TData>(props: { data: TData }) => Promise<Awaited<TData>>;
  generateDigest: Mock<() => string>;
  logger: {
    info: Mock<(message: string) => void>;
    warn: Mock<(message: string) => void>;
    error: Mock<(message: string) => void>;
  };
}

const createContext = (metavalues: Record<string, string> = {}): ContextStandIn => {
  const metaStore = new Map<string, string>(Object.entries(metavalues));
  return {
    store: {
      clear: vi.fn<() => void>(),
      set: vi.fn<(entry: unknown) => boolean>(() => true),
    },
    meta: {
      get: vi.fn<(key: string) => string | undefined>((key: string) => metaStore.get(key)),
      set: vi.fn<(key: string, value: string) => void>((key: string, value: string) => {
        metaStore.set(key, value);
      }),
      delete: vi.fn<(key: string) => void>((key: string) => {
        metaStore.delete(key);
      }),
      has: vi.fn<(key: string) => boolean>((key: string) => metaStore.has(key)),
    },
    parseData: <TData>({ data }: { data: TData }) => Promise.resolve(data),
    generateDigest: vi.fn<() => string>(() => "digest"),
    logger: {
      info: vi.fn<(message: string) => void>(),
      warn: vi.fn<(message: string) => void>(),
      error: vi.fn<(message: string) => void>(),
    },
  };
};

interface ResponseStandIn {
  ok: boolean;
  status: number;
  text: () => Promise<string>;
  headers: { get: (key: string) => string | null };
}

const okResponse = (
  body: string,
  lastModified: string | null = "Sun, 31 May 2026 05:56:28 GMT",
): ResponseStandIn => ({
  ok: true,
  status: 200,
  text: () => Promise.resolve(body),
  headers: {
    get: (key: string) => (key === "last-modified" ? lastModified : null),
  },
});

describe("parseZennFeed", () => {
  it("extracts title, url and publishedAt from a CDATA item", () => {
    const items = parseZennFeed(buildFeed([buildItem()]));

    expect(items).toStrictEqual([
      {
        id: "test-article",
        title: "テスト記事",
        url: "https://zenn.dev/kkhys/articles/test-article",
        publishedAt: new Date("Sun, 31 May 2026 04:16:54 GMT"),
      },
    ]);
  });

  it("parses multiple items", () => {
    const feed = buildFeed([
      buildItem({ link: "https://zenn.dev/kkhys/articles/a" }),
      buildItem({ link: "https://zenn.dev/kkhys/articles/b" }),
    ]);

    expect(parseZennFeed(feed).map((item) => item.id)).toStrictEqual(["a", "b"]);
  });

  it("decodes HTML entities in non-CDATA titles", () => {
    const feed = buildFeed([buildItem({ title: "A &amp; B &lt;tag&gt;" })]);

    expect(parseZennFeed(feed)[0]?.title).toBe("A & B <tag>");
  });

  it("skips items missing required fields", () => {
    const incomplete = "<item><title>no link or date</title></item>";

    expect(parseZennFeed(buildFeed([incomplete]))).toStrictEqual([]);
  });

  it("skips items with an unparseable publication date", () => {
    const feed = buildFeed([buildItem({ pubDate: "not a date" })]);

    expect(parseZennFeed(feed)).toStrictEqual([]);
  });

  it("returns an empty array for a feed without items", () => {
    expect(parseZennFeed(buildFeed([]))).toStrictEqual([]);
  });
});

describe("zennLoader", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("clears the store and sets an entry per feed item on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<() => Promise<ReturnType<typeof okResponse>>>(() =>
        Promise.resolve(okResponse(buildFeed([buildItem()]))),
      ),
    );

    const context = createContext();
    await zennLoader({ feedUrl: "https://zenn.dev/kkhys/feed" }).load(context);

    expect(context.store.clear).toHaveBeenCalledOnce();
    expect(context.store.set).toHaveBeenCalledWith({
      id: "test-article",
      data: {
        title: "テスト記事",
        url: "https://zenn.dev/kkhys/articles/test-article",
        publishedAt: new Date("Sun, 31 May 2026 04:16:54 GMT"),
      },
      digest: "digest",
    });
  });

  it("persists the Last-Modified header for conditional requests", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<() => Promise<ReturnType<typeof okResponse>>>(() =>
        Promise.resolve(okResponse(buildFeed([buildItem()]))),
      ),
    );

    const context = createContext();
    await zennLoader({ feedUrl: "https://zenn.dev/kkhys/feed" }).load(context);

    expect(context.meta.set).toHaveBeenCalledWith("last-modified", "Sun, 31 May 2026 05:56:28 GMT");
  });

  it("sends If-Modified-Since and reuses cached entries on a 304 response", async () => {
    const fetchMock = vi.fn<() => Promise<{ status: number; ok: boolean }>>(() =>
      Promise.resolve({ status: 304, ok: false }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const context = createContext({
      "last-modified": "Sun, 31 May 2026 05:56:28 GMT",
    });
    await zennLoader({ feedUrl: "https://zenn.dev/kkhys/feed" }).load(context);

    expect(fetchMock).toHaveBeenCalledWith("https://zenn.dev/kkhys/feed", {
      headers: { "If-Modified-Since": "Sun, 31 May 2026 05:56:28 GMT" },
    });
    expect(context.store.clear).not.toHaveBeenCalled();
    expect(context.store.set).not.toHaveBeenCalled();
  });

  it("logs an error and keeps existing entries when the fetch fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<() => Promise<{ ok: boolean; status: number; statusText: string }>>(() =>
        Promise.resolve({
          ok: false,
          status: 503,
          statusText: "Service Unavailable",
        }),
      ),
    );

    const context = createContext();
    await zennLoader({ feedUrl: "https://zenn.dev/kkhys/feed" }).load(context);

    expect(context.logger.error).toHaveBeenCalledOnce();
    expect(context.store.clear).not.toHaveBeenCalled();
    expect(context.store.set).not.toHaveBeenCalled();
  });

  it("logs a warning and keeps existing entries when the feed is empty", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<() => Promise<ReturnType<typeof okResponse>>>(() =>
        Promise.resolve(okResponse(buildFeed([]))),
      ),
    );

    const context = createContext();
    await zennLoader({ feedUrl: "https://zenn.dev/kkhys/feed" }).load(context);

    expect(context.logger.warn).toHaveBeenCalledOnce();
    expect(context.store.clear).not.toHaveBeenCalled();
  });
});
