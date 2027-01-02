/// <reference types="astro/client" />
import type { ImageMetadata, UnresolvedImageTransform } from "astro";
import { getImage } from "astro:assets";

export type PictureOptions = Omit<UnresolvedImageTransform, "src" | "format"> & {
  src: ImageMetadata;
  widths: number[];
  sizes: string;
};

interface PictureAttributes {
  source: { type: string; srcset: string; sizes: string };
  img: { src: string };
}

/**
 * The avif `<source>` and the one fallback `<img>` of a `<picture>`, as
 * attributes to spread. Everything but `widths` and `sizes` goes to
 * `getImage`, so `<img>` attributes (alt, class, loading, handlers) pass
 * through.
 *
 * Astro's `<Picture>` repeats every width in the fallback format. Only a
 * browser without AVIF asks for those files, and they were a third of me's
 * build output: enough to pass the 20,000 files Cloudflare Pages accepts.
 * The fallback here is one file, in the format `<Picture>` would pick, so an
 * image already built keeps its name.
 */
export const pictureSources = async ({
  widths,
  sizes,
  ...options
}: PictureOptions): Promise<PictureAttributes> => {
  const { format } = options.src;
  const [avif, fallback] = await Promise.all([
    getImage({ ...options, format: "avif", widths }),
    getImage({ ...options, format: format === "jpg" || format === "jpeg" ? format : "png" }),
  ]);
  return {
    source: { type: "image/avif", srcset: avif.srcSet.attribute, sizes },
    img: { ...fallback.attributes, src: fallback.src },
  };
};
