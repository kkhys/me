import { sourcePath } from "@kkhys/ui/blur-placeholder";
import sharp from "sharp";
import { LABEL_BOX } from "#/features/home/config/tile";
import type { ImageTile, Tone } from "#/features/home/config/tile";
import { createCache } from "#/lib/api/cache";

interface Dimensions {
  width: number;
  height: number;
}

/** A part of an image, in its own pixels. */
interface Pixels extends Dimensions {
  left: number;
  top: number;
}

/** A part of a tile's box, as fractions of its width and height. */
export interface Region {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const REM = 16;

/** Where the label sits in a tile of `box`, at the tile's desktop size. */
export const labelRegion = ({ ratio, desktop }: ImageTile): Region => {
  const width = desktop * REM;
  const height = width / ratio;

  return {
    left: LABEL_BOX.inset / width,
    top: 1 - (LABEL_BOX.inset + LABEL_BOX.height) / height,
    right: (LABEL_BOX.inset + LABEL_BOX.width) / width,
    bottom: 1 - LABEL_BOX.inset / height,
  };
};

const LIGHT_FROM = 0.43;

/**
 * The glass that reads better over a ground of mean luma `luma` (0 to 1).
 * The two read equally well, about 7:1, at 0.43: under it dark glass with
 * light text has the higher contrast, over it light glass with dark text.
 * That is below the midpoint because a light glass lifts a mid grey further
 * from its dark text than a dark glass pulls it from its light text.
 */
export const toneOfLuma = (luma: number): Tone => (luma > LIGHT_FROM ? "light" : "dark");

/**
 * The pixels of an image that end up behind `region` once the image is
 * cropped to cover a box of `ratio` (width / height) about its centre.
 */
export const coverRegion = (image: Dimensions, ratio: number, region: Region): Pixels => {
  const wider = image.width / image.height > ratio;
  const width = wider ? Math.round(image.height * ratio) : image.width;
  const height = wider ? image.height : Math.round(image.width / ratio);
  const left = Math.round((image.width - width) / 2 + region.left * width);
  const top = Math.round((image.height - height) / 2 + region.top * height);

  return {
    left,
    top,
    width: Math.max(1, Math.round((region.right - region.left) * width)),
    height: Math.max(1, Math.round((region.bottom - region.top) * height)),
  };
};

const SAMPLE = 16;
const BYTE_MAX = 255;
const OPAQUE_FROM = 0.9;
const measured = createCache<Tone | undefined>();

const mean = (bytes: Uint8Array): number =>
  bytes.reduce((sum, byte) => sum + byte, 0) / bytes.length / BYTE_MAX;

/**
 * The tone of what lies behind the label of a tile of `box` that shows
 * `image`, measured once per image and box. Undefined where the label has
 * the page behind it and should follow the colour scheme: an image that is
 * not a file of the build (a remote one) cannot be read, and one that is
 * transparent under the label shows the tile's own ground there.
 */
export const labelTone = (
  image: Dimensions,
  box: ImageTile,
): Promise<Tone | undefined> | undefined => {
  const path = sourcePath(image);
  if (path === undefined || path === "") {
    return undefined;
  }

  return measured(`${path}|${box.ratio}|${box.desktop}`, async () => {
    // Opened as the blur placeholder opens it: orientation applied, and a
    // file sharp can still decode is not refused for its flaws.
    const under = sharp(path, { failOn: "none" })
      .rotate()
      .extract(coverRegion(image, box.ratio, labelRegion(box)))
      .resize(SAMPLE, SAMPLE, { fit: "fill" });
    const [alpha, lumas] = await Promise.all([
      under.clone().ensureAlpha().extractChannel("alpha").raw().toBuffer(),
      under.clone().removeAlpha().greyscale().raw().toBuffer(),
    ]);

    return mean(alpha) < OPAQUE_FROM ? undefined : toneOfLuma(mean(lumas));
  });
};
