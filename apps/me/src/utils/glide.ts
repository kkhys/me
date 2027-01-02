/* The glide of a dragged scroller after the mouse lets go (the notes'
   gallery and the zoomed strip): a critically damped spring that starts at
   the speed of the hand and comes to rest on the target without passing it.
   The browser's own smooth scroll starts from a standstill whatever the drag
   was doing, which reads as a hitch. */

export interface DragSample {
  /** clientX of a pointer move. */
  x: number;
  /** Its `event.timeStamp`, in ms. */
  time: number;
}

export const PRIOR_SAMPLES = 7;

/** How far back, in ms, the moves of a drag still say how fast it was let go. */
const VELOCITY_WINDOW = 100;

/**
 * Speed of the pointer at the release, in px/ms, from the moves of the last
 * VELOCITY_WINDOW. Measured up to `now`, so a hand that stopped before it let
 * go counts as slow, and one that rested longer than the window as still.
 */
export const releaseVelocity = (samples: readonly DragSample[], now: number): number => {
  const recent = samples.filter(({ time }) => now - time <= VELOCITY_WINDOW);
  const [first] = recent;
  const last = recent.at(-1);
  if (!first || !last || now <= first.time) {
    return 0;
  }
  return (last.x - first.x) / (now - first.time);
};

/** Stiffness of the spring, per ms: a glide from rest is all but done in 0.4s. */
const SPRING = 0.015;

/**
 * The spring `elapsed` ms after it was let go `distance` px from its target
 * (0) at `velocity` px/ms: where it is and how fast it moves. A velocity
 * towards the target beyond what the spring absorbs is cut down to that, so
 * the glide never passes the target and comes back.
 */
export const springAt = (
  distance: number,
  velocity: number,
  elapsed: number,
): { offset: number; velocity: number } => {
  const raw = velocity + SPRING * distance;
  const slope = raw * distance < 0 ? 0 : raw;
  const decay = Math.exp(-SPRING * elapsed);
  const offset = (distance + slope * elapsed) * decay;
  return { offset, velocity: slope * decay - SPRING * offset };
};

/**
 * How long, in ms, a scroll stays still before it counts as ended, in a
 * browser without `scrollend`.
 */
export const SETTLE_DELAY_MS = 120;

/** Within this of the target, in px and px/ms, the glide is over. */
const REST_OFFSET = 0.5;
const REST_SPEED = 0.02;

interface Scroller {
  scrollLeft: number;
  scrollTo: (options: ScrollToOptions) => void;
}

/**
 * Glides `track` to the scroll offset `to`, starting at `velocity` px/ms of
 * scroll, and calls `done` once it rests there: always from a later frame,
 * never from this call. Reduced motion jumps. Returns a function that stops
 * the glide where it is, after which `done` is not called.
 */
export const glide = (
  track: Scroller,
  to: number,
  velocity: number,
  done: () => void,
): (() => void) => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const distance = track.scrollLeft - to;
  const start = performance.now();
  let frame = requestAnimationFrame(function step(now) {
    // A frame's timestamp can predate the call that asked for it.
    const spring = springAt(distance, velocity, Math.max(0, now - start));
    if (
      still ||
      (Math.abs(spring.offset) < REST_OFFSET && Math.abs(spring.velocity) < REST_SPEED)
    ) {
      track.scrollTo({ left: to, behavior: "instant" });
      done();
      return;
    }
    track.scrollTo({ left: to + spring.offset, behavior: "instant" });
    frame = requestAnimationFrame(step);
  });
  return () => {
    cancelAnimationFrame(frame);
  };
};
