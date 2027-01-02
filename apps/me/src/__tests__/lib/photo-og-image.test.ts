import type { ImageMetadata } from "astro";
import { describe, expect, it, vi } from "vite-plus/test";
import { buildOgImage } from "#/lib/photo-og-image";

const getImage = vi.hoisted(() =>
  vi.fn<(options: Record<string, unknown>) => Promise<{ src: string }>>(() =>
    Promise.resolve({ src: "/_astro/work.jpg" }),
  ),
);

vi.mock("astro:assets", () => ({ getImage }));

const image = (width: number, height: number): ImageMetadata => ({
  src: "/work.jpg",
  width,
  height,
  format: "jpg",
});

describe("buildOgImage", () => {
  it("requests a 1200px JPEG and keeps the work's own aspect ratio", async () => {
    const source = image(2400, 1714);

    await expect(buildOgImage(source)).resolves.toStrictEqual({
      src: "/_astro/work.jpg",
      width: 1200,
      height: 857,
    });
    expect(getImage).toHaveBeenCalledWith({ src: source, width: 1200, format: "jpg", quality: 80 });
  });

  it("rounds the height of a portrait sheet", async () => {
    await expect(buildOgImage(image(1920, 2400))).resolves.toMatchObject({ height: 1500 });
    await expect(buildOgImage(image(1000, 1333))).resolves.toMatchObject({ height: 1600 });
  });
});
