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
export const nearestOffset = (starts: readonly number[], position: number, max: number): number => {
  let nearest = 0;
  for (const start of starts) {
    const offset = Math.min(start, max);
    if (Math.abs(offset - position) < Math.abs(nearest - position)) {
      nearest = offset;
    }
  }
  return nearest;
};

/**
 * The image a track at `position` counts as showing, from 0: the one whose
 * start is nearest. The end of the track is the last image, which cannot
 * scroll to its own start. A track that does not overflow shows them all and
 * stays on the first.
 */
export const currentIndex = (starts: readonly number[], position: number, max: number): number => {
  if (max <= TOLERANCE) {
    return 0;
  }
  const rest = nearestOffset(starts, position, max);
  return Math.max(
    0,
    starts.findLastIndex((start) => Math.min(start, max) === rest),
  );
};

/** Sideways travel, in CSS px, past which a press on the track is a drag and not a click. */
export const DRAG_SLOP = 5;

/** Sideways travel, in CSS px, past which a released drag goes on to the neighbouring image. */
export const DRAG_COMMIT = 16;

/**
 * Where a track dragged from `from` and let go at `position` comes to rest:
 * the nearest image start, or, when that is still the one the drag began at,
 * the next start the way it was dragged once it went past DRAG_COMMIT.
 * `travel` is the pointer's, so a negative one goes forward.
 */
export const dragOffset = ({
  starts,
  from,
  position,
  travel,
  max,
}: {
  starts: readonly number[];
  from: number;
  position: number;
  travel: number;
  max: number;
}): number => {
  const nearest = nearestOffset(starts, position, max);
  if (nearest !== nearestOffset(starts, from, max) || Math.abs(travel) < DRAG_COMMIT) {
    return nearest;
  }
  return stepOffset(starts, nearest, travel < 0 ? 1 : -1, max) ?? nearest;
};

/** Which ways a track at `position` can still scroll. */
export const scrollable = (position: number, max: number): { back: boolean; forward: boolean } => ({
  back: position > TOLERANCE,
  forward: position < max - TOLERANCE,
});
