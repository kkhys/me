import { getCollection } from "astro:content";
import type { CollectionEntry } from "astro:content";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { apiContext } from "#/__tests__/helpers/api-context";
import { GET, getStaticPaths } from "#/pages/[id].[format]";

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

describe("[id].[format].ts API Route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("getStaticPaths", () => {
    it("should generate one path per entry with format derived from animated flag", async () => {
      const paths = await getStaticPaths();

      expect(paths).toHaveLength(2);
      expect(paths).toStrictEqual(
        expect.arrayContaining([
          expect.objectContaining({
            params: { id: stillEntry.id, format: "avif" },
          }),
          expect.objectContaining({
            params: { id: animatedEntry.id, format: "webp" },
          }),
        ]),
      );
    });

    it("should fail a build that has no entries", async () => {
      vi.stubEnv("PROD", true);
      vi.mocked(getCollection).mockResolvedValueOnce([]);

      await expect(getStaticPaths()).rejects.toThrow("No lgtm entries to build");
    });

    it("should let the dev server run without entries", async () => {
      vi.mocked(getCollection).mockResolvedValueOnce([]);

      await expect(getStaticPaths()).resolves.toStrictEqual([]);
    });
  });

  describe("handler of GET", () => {
    it("should return avif content type for still entries", async () => {
      const context = apiContext({
        params: { id: stillEntry.id, format: "avif" },
        props: { entry: stillEntry },
      });

      const response = await GET(context);

      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("image/avif");
    });

    it("should return webp content type for animated entries", async () => {
      const context = apiContext({
        params: { id: animatedEntry.id, format: "webp" },
        props: { entry: animatedEntry },
      });

      const response = await GET(context);

      expect(response.headers.get("Content-Type")).toBe("image/webp");
    });

    it("should set immutable cache control header", async () => {
      const context = apiContext({
        params: { id: stillEntry.id, format: "avif" },
        props: { entry: stillEntry },
      });

      const response = await GET(context);

      const cacheControl = response.headers.get("Cache-Control");

      expect(cacheControl).toContain("public");
      expect(cacheControl).toContain("max-age=31536000");
      expect(cacheControl).toContain("immutable");
    });

    it("should return Uint8Array for valid request", async () => {
      const context = apiContext({
        params: { id: stillEntry.id, format: "avif" },
        props: { entry: stillEntry },
      });

      const response = await GET(context);

      const body = await response.arrayBuffer();

      expect(body.byteLength).toBeGreaterThan(0);
    });
  });
});
