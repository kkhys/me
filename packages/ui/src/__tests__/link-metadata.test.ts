import type fetchSiteMetadata from "fetch-site-metadata";
import type { Metadata } from "fetch-site-metadata";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { Mock } from "vite-plus/test";
import { createMetadataFetcher } from "../link-metadata";

vi.mock("fetch-site-metadata", () => ({
  default: vi.fn<typeof fetchSiteMetadata>(),
}));

const fetched = async (): Promise<typeof fetchSiteMetadata> => {
  const { default: scrape } = await import("fetch-site-metadata");
  return scrape;
};

const SITE: Metadata = {
  title: "Example",
  description: "An example site",
  image: undefined,
  icon: undefined,
};

// JPEG magic number, padded so the signature check can read past the header.
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

const VIDEO_ID = "YeohjAYgyQ4";
const HQ_THUMBNAIL = `https://i.ytimg.com/vi/${VIDEO_ID}/hqdefault.jpg`;
const MAXRES_THUMBNAIL = `https://i.ytimg.com/vi/${VIDEO_ID}/maxresdefault.jpg`;

const documentWith = (meta: string): string =>
  `<!doctype html><html><head><title></title></head><body><script>var a=1;</script>${meta}</body></html>`;

type ResponseOptions = ConstructorParameters<typeof Response>[1];

const PAGE_HEADERS = { "content-type": "text/html; charset=utf-8" };

const SHARED_HEADERS = {
  accept: "text/html",
  "accept-language": "ja,en-US;q=0.7,en;q=0.3",
};

// Every scrape reads the page itself to learn the HTTP status, so any test that
// reaches the scraper has to answer that request. Image probes are told apart by
// the `accept` header the signature check sends.
const isImageRequest = (options: RequestInit | undefined): boolean =>
  new Headers(options?.headers).get("accept") === "image/*";

type FetchCall = (input: string | URL | Request, options?: RequestInit) => Promise<Response>;

const stubNetwork = (
  html: string = documentWith(""),
  init: ResponseOptions = {},
): Mock<FetchCall> => {
  const spy = vi.fn<FetchCall>((_input, options) =>
    Promise.resolve(
      isImageRequest(options)
        ? new Response(JPEG_BYTES)
        : new Response(html, { headers: PAGE_HEADERS, ...init }),
    ),
  );
  vi.stubGlobal("fetch", spy);
  return spy;
};

const OEMBED = {
  title: "I Left Tokyo for Rural Japan",
  author_name: "Keisuke",
  thumbnail_url: HQ_THUMBNAIL,
};

interface YoutubeStub {
  status?: number;
  payload?: unknown;
  /** Whether the 1280x720 still exists for this video. */
  maxres?: boolean;
  /** Whether the thumbnail oEmbed itself points at is reachable. */
  hq?: boolean;
}

const thumbnail = (exists: boolean): Promise<Response> =>
  Promise.resolve(exists ? new Response(JPEG_BYTES) : new Response(null, { status: 404 }));

const urlOf = (input: string | URL | Request): string =>
  input instanceof Request ? input.url : String(input);

// Typed from the call signature rather than `typeof fetch`: this package's
// lib declares static members on it that a bare mock can't satisfy.
const stubYoutube = ({
  status = 200,
  payload = OEMBED,
  maxres = true,
  hq = true,
}: YoutubeStub = {}): Mock<(input: string | URL | Request) => Promise<Response>> => {
  const spy = vi.fn<(input: string | URL | Request) => Promise<Response>>((input) => {
    const url = urlOf(input);
    if (url.startsWith("https://www.youtube.com/oembed")) {
      return Promise.resolve(Response.json(payload, { status }));
    }
    if (url === MAXRES_THUMBNAIL) {
      return thumbnail(maxres);
    }
    if (url === HQ_THUMBNAIL) {
      return thumbnail(hq);
    }
    // Anything else is the scraper reading the page to check its status.
    return Promise.resolve(new Response(documentWith(""), { headers: PAGE_HEADERS }));
  });
  vi.stubGlobal("fetch", spy);
  return spy;
};

const firstRequestUrl = (spy: ReturnType<typeof stubYoutube>): URL => {
  const input = spy.mock.calls[0]?.[0];
  if (input === undefined) {
    throw new Error("fetch was not called");
  }
  return new URL(urlOf(input));
};

describe("createMetadataFetcher", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("disabled", () => {
    it("returns the placeholder without touching the network", async () => {
      const getMetadata = createMetadataFetcher({ enabled: false });

      await expect(getMetadata("https://example.com")).resolves.toStrictEqual({
        title: "リンク",
        description: "外部リンク",
        image: undefined,
        icon: undefined,
      });
      await expect(fetched()).resolves.not.toHaveBeenCalled();
    });

    it("uses the app's placeholder and hands out one object per URL", async () => {
      const placeholder: Metadata = {
        title: "Link",
        description: "External link",
        image: undefined,
        icon: undefined,
      };
      const getMetadata = createMetadataFetcher({ enabled: false, placeholder });
      const first = await getMetadata("https://a.example");
      const again = await getMetadata("https://a.example");
      const other = await getMetadata("https://b.example");

      expect(first).toStrictEqual(placeholder);
      expect(again).toBe(first);
      expect(other).toStrictEqual(first);
      expect(other).not.toBe(first);
    });
  });

  describe("enabled", () => {
    it("fetches with the shared headers and caches per URL", async () => {
      const fetchSpy = stubNetwork();
      vi.mocked(await fetched()).mockResolvedValue(SITE);
      const getMetadata = createMetadataFetcher({ enabled: true });

      const first = await getMetadata("https://example.com");
      const second = await getMetadata("https://example.com");

      expect(first).toStrictEqual(SITE);
      expect(second).toBe(first);
      await expect(fetched()).resolves.toHaveBeenCalledExactlyOnceWith("https://example.com", {
        suppressAdditionalRequest: true,
        headers: SHARED_HEADERS,
      });
      expect(fetchSpy).toHaveBeenCalledExactlyOnceWith("https://example.com", {
        headers: SHARED_HEADERS,
      });
    });

    it("resolves to Not Found when the host answers with an error page", async () => {
      const fetchSpy = stubNetwork(
        "<!doctype html><html><head><title>403</title></head><body></body></html>",
        { status: 403 },
      );
      const getMetadata = createMetadataFetcher({ enabled: true });

      await expect(getMetadata("https://example.com")).resolves.toStrictEqual({
        title: "Not Found",
        description: "Page not found",
        image: undefined,
        icon: undefined,
      });
      // The error page is never parsed, so its <title> cannot become the card.
      await expect(fetched()).resolves.not.toHaveBeenCalled();
      expect(fetchSpy).toHaveBeenCalledOnce();
    });

    it("retries a refused URL instead of caching the failure", async () => {
      vi.mocked(await fetched()).mockResolvedValue(SITE);
      const spy = vi
        .fn<(input: string | URL | Request) => Promise<Response>>()
        .mockResolvedValueOnce(new Response(null, { status: 403 }))
        .mockResolvedValue(new Response(documentWith(""), { headers: PAGE_HEADERS }));
      vi.stubGlobal("fetch", spy);
      const getMetadata = createMetadataFetcher({ enabled: true });

      await expect(getMetadata("https://example.com")).resolves.toMatchObject({
        title: "Not Found",
      });
      await expect(getMetadata("https://example.com")).resolves.toStrictEqual(SITE);
    });

    it("resolves to Not Found on failure and retries on the next call", async () => {
      stubNetwork();
      vi.mocked(await fetched())
        .mockRejectedValueOnce(new Error("network"))
        .mockResolvedValueOnce(SITE);
      const getMetadata = createMetadataFetcher({ enabled: true });

      await expect(getMetadata("https://example.com")).resolves.toStrictEqual({
        title: "Not Found",
        description: "Page not found",
        image: undefined,
        icon: undefined,
      });
      await expect(getMetadata("https://example.com")).resolves.toStrictEqual(SITE);
      await expect(fetched()).resolves.toHaveBeenCalledTimes(2);
    });

    it("drops an SVG og:image so the image pipeline never sees it", async () => {
      stubNetwork();
      vi.mocked(await fetched()).mockResolvedValue({
        ...SITE,
        image: { src: "https://example.com/og.svg", width: "1200", height: "630", alt: "" },
      });
      const getMetadata = createMetadataFetcher({ enabled: true });
      const metadata = await getMetadata("https://example.com");

      expect(metadata.image).toBeUndefined();
    });
  });

  describe("videos on YouTube", () => {
    it("reads a video from oEmbed instead of the watch page", async () => {
      const fetchSpy = stubYoutube();
      const getMetadata = createMetadataFetcher({ enabled: true });

      await expect(getMetadata(`https://youtu.be/${VIDEO_ID}?si=Keif9yEo`)).resolves.toStrictEqual({
        title: OEMBED.title,
        description: OEMBED.author_name,
        icon: "https://www.youtube.com/favicon.ico",
        image: { src: MAXRES_THUMBNAIL, width: undefined, height: undefined, alt: undefined },
      });
      await expect(fetched()).resolves.not.toHaveBeenCalled();
      expect(firstRequestUrl(fetchSpy).searchParams.get("url")).toBe(
        `https://www.youtube.com/watch?v=${VIDEO_ID}`,
      );
    });

    it("keeps the oEmbed thumbnail when the 1280x720 still is missing", async () => {
      stubYoutube({ maxres: false });
      const getMetadata = createMetadataFetcher({ enabled: true });

      const metadata = await getMetadata(`https://youtu.be/${VIDEO_ID}`);

      expect(metadata.image?.src).toBe(HQ_THUMBNAIL);
    });

    it("drops the image when no thumbnail is reachable", async () => {
      stubYoutube({ maxres: false, hq: false });
      const getMetadata = createMetadataFetcher({ enabled: true });

      const metadata = await getMetadata(`https://youtu.be/${VIDEO_ID}`);

      expect(metadata).toMatchObject({ title: OEMBED.title, image: undefined });
    });

    it.each([
      `https://www.youtube.com/watch?v=${VIDEO_ID}&t=10s`,
      `https://m.youtube.com/watch?v=${VIDEO_ID}`,
      `https://music.youtube.com/watch?v=${VIDEO_ID}`,
      `https://www.youtube.com/shorts/${VIDEO_ID}`,
      `https://www.youtube.com/embed/${VIDEO_ID}`,
      `https://www.youtube.com/live/${VIDEO_ID}`,
    ])("recognizes %s as a video", async (url) => {
      stubYoutube();
      const getMetadata = createMetadataFetcher({ enabled: true });

      await expect(getMetadata(url)).resolves.toMatchObject({ title: OEMBED.title });
      await expect(fetched()).resolves.not.toHaveBeenCalled();
    });

    it.each([
      "https://www.youtube.com/@keisuke_life",
      "https://www.youtube.com/watch?v=too-short",
      "https://notyoutube.example/watch?v=YeohjAYgyQ4",
    ])("leaves %s to the scraper", async (url) => {
      const fetchSpy = stubYoutube();
      vi.mocked(await fetched()).mockResolvedValue(SITE);
      const getMetadata = createMetadataFetcher({ enabled: true });

      await expect(getMetadata(url)).resolves.toStrictEqual(SITE);
      expect(fetchSpy).not.toHaveBeenCalledWith(
        expect.stringContaining("youtube.com/oembed"),
        expect.anything(),
      );
    });

    it("hands a string that is no URL to the scraper", async () => {
      const fetchSpy = stubYoutube();
      vi.mocked(await fetched()).mockResolvedValue(SITE);
      const getMetadata = createMetadataFetcher({ enabled: true });

      await expect(getMetadata("not a url")).resolves.toStrictEqual(SITE);
      expect(fetchSpy).not.toHaveBeenCalledWith(
        expect.stringContaining("youtube.com/oembed"),
        expect.anything(),
      );
    });

    it("falls back to the scraper when oEmbed refuses the video", async () => {
      stubYoutube({ status: 401 });
      vi.mocked(await fetched()).mockResolvedValue(SITE);
      const getMetadata = createMetadataFetcher({ enabled: true });

      await expect(getMetadata(`https://youtu.be/${VIDEO_ID}`)).resolves.toStrictEqual(SITE);
      await expect(fetched()).resolves.toHaveBeenCalledOnce();
    });

    it.each([null, "not an object", { author_name: "Keisuke" }, { ...OEMBED, title: 404 }])(
      "falls back to the scraper when oEmbed answers %j",
      async (payload) => {
        stubYoutube({ payload });
        vi.mocked(await fetched()).mockResolvedValue(SITE);
        const getMetadata = createMetadataFetcher({ enabled: true });

        await expect(getMetadata(`https://youtu.be/${VIDEO_ID}`)).resolves.toStrictEqual(SITE);
        await expect(fetched()).resolves.toHaveBeenCalledOnce();
      },
    );
  });

  describe("preloaded", () => {
    const CHANNEL = "https://www.youtube.com/@keisuke_life";
    const PRESET: Metadata = {
      title: "Channel",
      description: "A channel",
      image: undefined,
      icon: undefined,
    };

    it("answers from the preloaded entry without touching the network", async () => {
      const getMetadata = createMetadataFetcher({
        enabled: true,
        preloaded: { [CHANNEL]: PRESET },
      });

      await expect(getMetadata(CHANNEL)).resolves.toStrictEqual(PRESET);
      await expect(fetched()).resolves.not.toHaveBeenCalled();
    });

    it("scrapes a URL the preload does not cover", async () => {
      stubNetwork();
      vi.mocked(await fetched()).mockResolvedValue(SITE);
      const getMetadata = createMetadataFetcher({
        enabled: true,
        preloaded: { [CHANNEL]: PRESET },
      });

      await expect(getMetadata("https://example.com")).resolves.toStrictEqual(SITE);
      await expect(fetched()).resolves.toHaveBeenCalledOnce();
    });

    it("still hands out the placeholder while disabled", async () => {
      const getMetadata = createMetadataFetcher({
        enabled: false,
        preloaded: { [CHANNEL]: PRESET },
      });

      await expect(getMetadata(CHANNEL)).resolves.toMatchObject({ title: "リンク" });
    });
  });

  // fetch-site-metadata stops parsing at the first element that cannot precede
  // <body>, and a YouTube channel page puts its og:* meta well past that point.
  describe("metadata past the end of the streaming parse", () => {
    const CHANNEL = "https://www.youtube.com/@keisuke_life";
    const ICON = "https://www.youtube.com/favicon.ico";
    const AVATAR = "https://yt3.example/avatar.jpg";

    const EMPTY: Metadata = {
      title: undefined,
      description: undefined,
      image: undefined,
      icon: ICON,
    };

    it("re-reads the whole document when the stream yielded no title", async () => {
      vi.mocked(await fetched()).mockResolvedValue(EMPTY);
      const fetchSpy = stubNetwork(
        documentWith(
          '<meta property="og:title" content="山白Shanbai">' +
            '<meta property="og:description" content="handicrafts">' +
            `<meta property="og:image" content="${AVATAR}">`,
        ),
      );
      const getMetadata = createMetadataFetcher({ enabled: true });

      await expect(getMetadata(CHANNEL)).resolves.toStrictEqual({
        title: "山白Shanbai",
        description: "handicrafts",
        icon: ICON,
        image: { src: AVATAR, width: undefined, height: undefined, alt: undefined },
      });
      expect(fetchSpy.mock.calls[0]?.[0]).toBe(CHANNEL);
    });

    it("keeps the empty result when the document carries no metadata either", async () => {
      vi.mocked(await fetched()).mockResolvedValue(EMPTY);
      stubNetwork();
      const getMetadata = createMetadataFetcher({ enabled: true });

      await expect(getMetadata(CHANNEL)).resolves.toStrictEqual(EMPTY);
    });

    it("leaves a page the stream read in full alone", async () => {
      vi.mocked(await fetched()).mockResolvedValue(SITE);
      const fetchSpy = stubNetwork();
      const getMetadata = createMetadataFetcher({ enabled: true });

      await expect(getMetadata(CHANNEL)).resolves.toStrictEqual(SITE);
      // The status check reads the page once; the repair pass adds no second read.
      expect(fetchSpy).toHaveBeenCalledOnce();
    });
  });
});
