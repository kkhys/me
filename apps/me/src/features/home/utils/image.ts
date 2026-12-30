interface Dimensions {
  width: number;
  height: number;
}

/** Multiples of the laid-out width to offer, for screens up to 4 device pixels a pixel. */
const DENSITIES = [1, 2, 3, 4];
const REM = 16;

/** Up to two decimals; 1.8000000000000003 is 1.8, not 1.81. */
const ceil = (value: number): number => Math.ceil(value * 100 - 1e-9) / 100;

/**
 * `sizes` and candidate widths for an image cropped to cover a box.
 *
 * An image wider in shape than its box is laid out wider than the box, the
 * overhang clipped: a 3:2 photo covering a square is 1.5 squares wide. Sized
 * by the box alone, the browser would fetch a file a third too small and
 * stretch it.
 *
 * @param boxRatio width / height of the box
 * @param desktop the box's width in rem from 640px up
 * @param mobile the box's width below that, as a CSS length
 */
export const coverSources = (
  image: Dimensions,
  boxRatio: number,
  desktop: number,
  mobile: string,
): { sizes: string; widths: number[] } => {
  const factor = Math.max(1, image.width / image.height / boxRatio);
  const width = ceil(desktop * factor);

  return {
    sizes: `(width >= 640px) ${width}rem, calc(${mobile} * ${ceil(factor)})`,
    widths: DENSITIES.map((density) => Math.ceil(width * REM * density)),
  };
};
