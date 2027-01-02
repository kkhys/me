import type { ImageMetadata } from "astro";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { pictureSources } from "../picture-sources";

type Options = Record<string, unknown> & { format: string; widths?: number[] };
interface Result {
  src: string;
  srcSet: { attribute: string };
  attributes: Record<string, unknown>;
}

const getImage = vi.hoisted(() =>
  vi.fn<(options: Options) => Promise<Result>>(({ src: _src, format, widths, ...attributes }) =>
    Promise.resolve({
      src: `/_astro/photo.${format}`,
      srcSet: {
        attribute: (widths ?? [])
          .map((width) => `/_astro/photo_${width}.${format} ${width}w`)
          .join(", "),
      },
      attributes,
    }),
  ),
);

vi.mock("astro:assets", () => ({ getImage }));

const image = (format: ImageMetadata["format"]): ImageMetadata => ({
  src: `/photo.${format}`,
  width: 2000,
  height: 1000,
  format,
});

describe("pictureSources", () => {
  beforeEach(() => {
    getImage.mockClear();
  });

  it("lists every width in avif and keeps sizes on the source", async () => {
    const { source } = await pictureSources({
      src: image("jpg"),
      widths: [640, 1280],
      sizes: "100vw",
    });

    expect(source).toStrictEqual({
      type: "image/avif",
      srcset: "/_astro/photo_640.avif 640w, /_astro/photo_1280.avif 1280w",
      sizes: "100vw",
    });
  });

  it("asks for the fallback as one file, without the widths", async () => {
    const src = image("jpg");

    const { img } = await pictureSources({
      src,
      widths: [640, 1280],
      sizes: "100vw",
      width: 672,
      quality: 80,
    });

    expect(getImage).toHaveBeenCalledTimes(2);
    expect(getImage).toHaveBeenCalledWith({ src, width: 672, quality: 80, format: "jpg" });
    expect(img).not.toHaveProperty("srcset");
    expect(img.src).toBe("/_astro/photo.jpg");
  });

  it("passes img attributes through, sizes excepted", async () => {
    const { img } = await pictureSources({
      src: image("jpg"),
      widths: [640],
      sizes: "100vw",
      alt: "A photo",
      loading: "eager",
    });

    expect(img).toStrictEqual({ src: "/_astro/photo.jpg", alt: "A photo", loading: "eager" });
  });

  it.each([
    ["jpg", "jpg"],
    ["jpeg", "jpeg"],
    ["png", "png"],
    ["webp", "png"],
  ] as const)("falls back from a %s source to %s", async (format, fallback) => {
    const { img } = await pictureSources({ src: image(format), widths: [640], sizes: "100vw" });

    expect(img.src).toBe(`/_astro/photo.${fallback}`);
  });
});
