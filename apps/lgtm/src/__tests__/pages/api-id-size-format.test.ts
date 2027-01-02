import type { CollectionEntry } from "astro:content";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { apiContext } from "#/__tests__/helpers/api-context";
import { GET, getStaticPaths } from "#/pages/[id]-[size].[format]";

const stillEntry: CollectionEntry<"lgtm"> = {
  id: "01kcy2c0k82cmr4sy2ehadrfgk",
  collection: "lgtm",
  data: { image: "01.jpg", animated: false, description: "a cartoon cat giving a thumbs up" },
};

const animatedEntry: CollectionEntry<"lgtm"> = {
  id: "01kcy2c0k82cmr4sy2ehadrfgl",
  collection: "lgtm",
  data: { image: "01.webp", animated: true, description: "a looping animation of a dog nodding" },
};

vi.mock("astro:content", () => ({
  getCollection: vi.fn<() => Promise<(typeof stillEntry)[]>>(() =>
    Promise.resolve([stillEntry, animatedEntry]),
  ),
}));

vi.mock("#/components/lgtm-image", () => ({
  renderLgtmImage: vi.fn<() => Promise<Buffer>>(() =>
    Promise.resolve(Buffer.from("mock-image-data")),
  ),
  formatForEntry: (entry: { data: { animated: boolean } }) =>
    entry.data.animated ? "webp" : "avif",
  CONTENT_TYPES: { avif: "image/avif", webp: "image/webp" },
}));

describe("[id]-[size].[format].ts API Route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getStaticPaths", () => {
    it("should generate one path per entry per size with format derived from animated flag", async () => {
      expect.assertions(7);

      const paths = await getStaticPaths();

      // 2 entries × 3 sizes
      expect(paths).toHaveLength(6);

      for (const size of ["400", "1000", "1200"] as const) {
        expect(paths).toContainEqual(
          expect.objectContaining({
            params: { id: stillEntry.id, size, format: "avif" },
          }),
        );
        expect(paths).toContainEqual(
          expect.objectContaining({
            params: { id: animatedEntry.id, size, format: "webp" },
          }),
        );
      }
    });
  });

  describe("handler of GET", () => {
    it("should return avif for still entries", async () => {
      const context = apiContext({
        params: { id: stillEntry.id, size: "400", format: "avif" },
        props: { entry: stillEntry, size: 400 },
      });

      const response = await GET(context);

      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("image/avif");
    });

    it("should return webp for animated entries", async () => {
      const context = apiContext({
        params: { id: animatedEntry.id, size: "1000", format: "webp" },
        props: { entry: animatedEntry, size: 1000 },
      });

      const response = await GET(context);

      expect(response.headers.get("Content-Type")).toBe("image/webp");
    });

    it("should set immutable cache control header", async () => {
      const context = apiContext({
        params: { id: stillEntry.id, size: "400", format: "avif" },
        props: { entry: stillEntry, size: 400 },
      });

      const response = await GET(context);

      const cacheControl = response.headers.get("Cache-Control");

      expect(cacheControl).toContain("public");
      expect(cacheControl).toContain("max-age=31536000");
      expect(cacheControl).toContain("immutable");
    });

    it("should call renderLgtmImage with the parsed width", async () => {
      const { renderLgtmImage } = await import("#/components/lgtm-image");

      const context = apiContext({
        params: { id: stillEntry.id, size: "1200", format: "avif" },
        props: { entry: stillEntry, size: 1200 },
      });

      await GET(context);

      expect(renderLgtmImage).toHaveBeenCalledWith(
        expect.objectContaining({ id: stillEntry.id }),
        1200,
      );
    });
  });
});
