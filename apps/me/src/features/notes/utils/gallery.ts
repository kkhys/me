/* Scroll arithmetic of the image gallery; the DOM wiring lives in
   components/note-images.astro. */

/** Scroll offsets are fractional, so positions this close count as the same. */
const TOLERANCE = 1;

/**
 * The scroll offset one press of a step button away from `from`: the start of
 * the next image in that direction. The last images cannot scroll to their
 * own start, so every start is capped at `max`, the end of the track.
 * Undefined when `from` is already at that end.
 */
export const stepOffset = (
  starts: readonly number[],
  from: number,
  direction: 1 | -1,
  max: number,
): number | undefined => {
  const offsets = starts.map((start) => Math.min(start, max));
  return direction === 1
    ? offsets.find((offset) => offset > from + TOLERANCE)
    : offsets.findLast((offset) => offset < from - TOLERANCE);
};

/**
 * Where a track let go at `position` comes to rest: the nearest image start,
 * or the end of the track.
 */
export const nearestOffset = (starts: readonly number[], position: number, max: number): number =>
  starts
    .map((start) => Math.min(start, max))
    .reduce(
      (nearest, offset) =>
        Math.abs(offset - position) < Math.abs(nearest - position) ? offset : nearest,
      0,
    );

/** Sideways travel, in CSS px, past which a press on the track is a drag and not a click. */
export const DRAG_SLOP = 5;

/** Which ways a track at `position` can still scroll. */
export const scrollable = (position: number, max: number) => ({
  back: position > TOLERANCE,
  forward: position < max - TOLERANCE,
});
