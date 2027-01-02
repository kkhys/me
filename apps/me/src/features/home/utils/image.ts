interface Dimensions {
  width: number;
  height: number;
}

// Multiples of the desktop width to offer. Up to 4 serves a desktop screen of
// any density; 6 is for a wide phone, where the box is half again as large
// and the screen has 3 device pixels a pixel.
const DENSITIES = [1, 2, 3, 4, 6];
/** CSS pixels in a rem, at the root font size the site leaves alone. */
export const REM = 16;

const FLOAT_NOISE = 1e-9;

const ceilToHundredth = (value: number): number => Math.ceil(value * 100 - FLOAT_NOISE) / 100;

/**
 * `sizes` and candidate widths for an image cropped to cover a box.
 *
 * An image wider in shape than its box is laid out wider than the box, the
 * overhang clipped: a 3:2 photo covering a square is 1.5 squares wide. Sized
 * by the box alone, the browser would fetch a file a third too small and
 * stretch it.
 *
 * @param box `ratio`: width / height. `desktop`: the width in rem from
 *   640px up. `mobile`: the width below that, as a CSS length.
 */
export const coverSources = (
  image: Dimensions,
  box: { ratio: number; desktop: number; mobile: string },
): { sizes: string; widths: number[] } => {
  const { ratio, desktop, mobile } = box;
  const factor = Math.max(1, image.width / image.height / ratio);
  const width = ceilToHundredth(desktop * factor);

  return {
    sizes: `(width >= 640px) ${width}rem, calc(${mobile} * ${ceilToHundredth(factor)})`,
    widths: DENSITIES.map((density) => Math.ceil(width * REM * density)),
  };
};
