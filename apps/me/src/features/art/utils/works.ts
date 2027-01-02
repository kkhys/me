import { pairCaptionsWithImages } from "#/features/art/utils/caption";
import type { Caption, ImageModules } from "#/features/art/utils/caption";

export interface Work<TImage> extends Caption {
  src: TImage;
}

const WORK_PATH_PATTERN = /\/works\/(?<slug>[^/]+)\.jpg$/u;

/** The image for a caption is `works/<slug>.jpg`. */
export const buildWorks = <TImage>(
  captions: readonly Caption[],
  modules: ImageModules<TImage>,
): Work<TImage>[] => {
  const images = new Map<string, TImage>();
  for (const [path, mod] of Object.entries(modules)) {
    const slug = WORK_PATH_PATTERN.exec(path)?.groups?.slug;
    if (slug !== undefined) {
      images.set(slug, mod.default);
    }
  }

  return pairCaptionsWithImages("works", captions, images, (caption, src) => ({
    ...caption,
    src,
  }));
};

/**
 * The tallest image's aspect ratio. Work detail pages reserve it for the
 * image, so the pager below stays put from one work to the next.
 */
export const tallestAspectRatio = (images: readonly { width: number; height: number }[]): number =>
  Math.min(...images.map(({ width, height }) => width / height));
