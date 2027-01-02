import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { glide, releaseVelocity, springAt } from "#/utils/glide";

describe("releaseVelocity", () => {
  it("is the travel of the recent moves over the time up to the release", () => {
    const samples = [
      { x: 500, time: 1000 },
      { x: 480, time: 1016 },
      { x: 450, time: 1032 },
    ];

    expect(releaseVelocity(samples, 1040)).toBeCloseTo(-50 / 40);
  });

  it("ignores moves older than the window", () => {
    const samples = [
      { x: 900, time: 800 },
      { x: 500, time: 1000 },
      { x: 460, time: 1020 },
    ];

    expect(releaseVelocity(samples, 1040)).toBeCloseTo(-40 / 40);
  });

  it("slows down for a hand that stopped before letting go", () => {
    const samples = [
      { x: 500, time: 1000 },
      { x: 400, time: 1010 },
    ];

    expect(Math.abs(releaseVelocity(samples, 1090))).toBeLessThan(
      Math.abs(releaseVelocity(samples, 1012)),
    );
  });

  it("is zero for a hand that rested, and for a drag with no moves", () => {
    expect(releaseVelocity([{ x: 500, time: 1000 }], 1200)).toBe(0);
    expect(releaseVelocity([{ x: 500, time: 1000 }], 1000)).toBe(0);
    expect(releaseVelocity([], 1000)).toBe(0);
  });
});

describe("springAt", () => {
  it("starts where and as fast as it was let go", () => {
    expect(springAt(300, -1, 0)).toStrictEqual({ offset: 300, velocity: -1 });
    expect(springAt(-300, 0, 0)).toStrictEqual({ offset: -300, velocity: 0 });
  });

  it("comes to rest on the target", () => {
    const { offset, velocity } = springAt(1100, 0, 1000);

    expect(Math.abs(offset)).toBeLessThan(0.5);
    expect(Math.abs(velocity)).toBeLessThan(0.02);
  });

  it("never passes the target, however fast it was thrown at it", () => {
    expect.assertions(252);

    for (let elapsed = 0; elapsed <= 1000; elapsed += 8) {
      expect(springAt(100, -20, elapsed).offset).toBeGreaterThanOrEqual(0);
      expect(springAt(-100, 20, elapsed).offset).toBeLessThanOrEqual(0);
    }
  });

  it("gets there sooner when let go at speed", () => {
    expect(springAt(400, -2, 100).offset).toBeLessThan(springAt(400, 0, 100).offset);
  });

  it("turns round when let go moving away from the target", () => {
    expect(springAt(100, 1, 30).offset).toBeGreaterThan(100);
    expect(Math.abs(springAt(100, 1, 1500).offset)).toBeLessThan(0.5);
  });
});

describe("glide", () => {
  let frames: FrameRequestCallback[];
  let reducedMotion: boolean;
  let track: { scrollLeft: number; scrollTo: (options: ScrollToOptions) => void };

  // Runs the frames a glide asked for, 16ms apart, until it asks for no more.
  const run = (limit = 200): void => {
    let now = 0;
    for (let count = 0; count < limit && frames.length > 0; count += 1) {
      now += 16;
      frames.shift()?.(now);
    }
  };

  beforeEach(() => {
    frames = [];
    reducedMotion = false;
    track = {
      scrollLeft: 0,
      scrollTo({ left }) {
        this.scrollLeft = left ?? this.scrollLeft;
      },
    };
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {
      frames = [];
    });
    vi.stubGlobal("matchMedia", () => ({ matches: reducedMotion }));
    vi.spyOn(performance, "now").mockReturnValue(0);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("moves the track towards the target frame by frame and rests exactly on it", () => {
    const done = vi.fn<() => void>();
    glide(track, 400, 0, done);

    expect(done).not.toHaveBeenCalled();

    frames.shift()?.(16);
    const early = track.scrollLeft;

    expect(early).toBeGreaterThan(0);
    expect(early).toBeLessThan(400);

    frames.shift()?.(32);

    expect(track.scrollLeft).toBeGreaterThan(early);
    expect(done).not.toHaveBeenCalled();

    run();

    expect(track.scrollLeft).toBe(400);
    expect(done).toHaveBeenCalledOnce();
    expect(frames).toHaveLength(0);
  });

  it("stops where it is when cancelled, without reporting an end", () => {
    const done = vi.fn<() => void>();
    const stop = glide(track, 400, 0, done);
    frames.shift()?.(16);
    const left = track.scrollLeft;
    stop();
    run();

    expect(track.scrollLeft).toBe(left);
    expect(done).not.toHaveBeenCalled();
  });

  it("jumps under reduced motion, still from a later frame", () => {
    reducedMotion = true;
    const done = vi.fn<() => void>();
    glide(track, 400, 2, done);

    expect(done).not.toHaveBeenCalled();

    frames.shift()?.(16);

    expect(track.scrollLeft).toBe(400);
    expect(done).toHaveBeenCalledOnce();
    expect(frames).toHaveLength(0);
  });

  it("does not run backwards on a frame stamped before the call", () => {
    vi.spyOn(performance, "now").mockReturnValue(100);
    glide(track, 400, 0, vi.fn<() => void>());
    frames.shift()?.(90);

    expect(track.scrollLeft).toBe(0);
  });
});
