import type { ImageMetadata } from "astro";
import type { ImageModules } from "#/features/art/utils/caption";

export const workModules: ImageModules<ImageMetadata> = import.meta.glob(
  "../../../../__fixtures__/art/works/*.jpg",
  { eager: true },
);

export const fashionModules: ImageModules<ImageMetadata> = import.meta.glob(
  "../../../../__fixtures__/art/fashion/*/*.jpg",
  { eager: true },
);
