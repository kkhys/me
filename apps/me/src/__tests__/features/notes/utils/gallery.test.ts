import { describe, expect, it } from "vite-plus/test";
import {
  currentIndex,
  DRAG_COMMIT,
  dragOffset,
  nearestOffset,
  scrollable,
  stepOffset,
} from "#/features/notes/utils/gallery";

// Four 400px images in a 600px track: the track ends at 1000, short of the
// last image's own start.
const starts = [0, 400, 800, 1200];
const max = 1000;

describe("stepOffset", () => {
  it("steps forward to the next image's start", () => {
    expect(stepOffset(starts, 0, 1, max)).toBe(400);
    expect(stepOffset(starts, 400, 1, max)).toBe(800);
  });

  it("stops at the end of the track when the next start is out of reach", () => {
    expect(stepOffset(starts, 800, 1, max)).toBe(1000);
  });

  it("has nowhere to go forward at the end", () => {
    expect(stepOffset(starts, 1000, 1, max)).toBeUndefined();
  });

  it("steps back from the end to the image that starts before it", () => {
    expect(stepOffset(starts, 1000, -1, max)).toBe(800);
    expect(stepOffset(starts, 800, -1, max)).toBe(400);
  });

  it("has nowhere to go back at the start", () => {
    expect(stepOffset(starts, 0, -1, max)).toBeUndefined();
  });

  it("steps from a position between two images", () => {
    expect(stepOffset(starts, 250, 1, max)).toBe(400);
    expect(stepOffset(starts, 250, -1, max)).toBe(0);
  });

  it("treats a fractional offset as the image it rests on", () => {
    expect(stepOffset(starts, 399.6, 1, max)).toBe(800);
    expect(stepOffset(starts, 400.4, -1, max)).toBe(0);
  });

  it("goes nowhere in a track that does not overflow", () => {
    expect(stepOffset([0, 200], 0, 1, 0)).toBeUndefined();
    expect(stepOffset([0, 200], 0, -1, 0)).toBeUndefined();
  });
});

describe("scrollable", () => {
  it("only scrolls forward from the start", () => {
    expect(scrollable(0, max)).toStrictEqual({ back: false, forward: true });
  });

  it("scrolls both ways in the middle", () => {
    expect(scrollable(400, max)).toStrictEqual({ back: true, forward: true });
  });

  it("only scrolls back from the end, fractional or not", () => {
    expect(scrollable(999.5, max)).toStrictEqual({ back: true, forward: false });
  });

  it("scrolls neither way when the track does not overflow", () => {
    expect(scrollable(0, 0)).toStrictEqual({ back: false, forward: false });
  });
});

describe("nearestOffset", () => {
  it("rests on the image start closest to where the track was let go", () => {
    expect(nearestOffset(starts, 150, max)).toBe(0);
    expect(nearestOffset(starts, 250, max)).toBe(400);
    expect(nearestOffset(starts, 590, max)).toBe(400);
  });

  it("rests at the end of the track when that is closest", () => {
    expect(nearestOffset(starts, 950, max)).toBe(1000);
  });

  it("stays at the start of a track that does not overflow", () => {
    expect(nearestOffset([0, 200], 0, 0)).toBe(0);
    expect(nearestOffset([], 0, 0)).toBe(0);
  });
});

// Let go `travel` px from where the track was grabbed.
const dragged = (from: number, travel: number): number =>
  dragOffset({ starts, from, position: from - travel, travel, max });

describe("dragOffset", () => {
  it("returns to the image it started from after a short drag", () => {
    expect(dragged(400, DRAG_COMMIT - 1)).toBe(400);
    expect(dragged(400, -(DRAG_COMMIT - 1))).toBe(400);
  });

  it("steps to the neighbour the drag pulled in", () => {
    expect(dragged(400, -DRAG_COMMIT)).toBe(800);
    expect(dragged(400, DRAG_COMMIT)).toBe(0);
  });

  it("stops at the end of the track when the next start is out of reach", () => {
    expect(dragged(800, -DRAG_COMMIT)).toBe(1000);
  });

  it("stays at either end of the track", () => {
    expect(dragged(0, DRAG_COMMIT)).toBe(0);
    expect(dragged(1000, -DRAG_COMMIT)).toBe(1000);
  });

  it("rests on whichever image a long drag brought nearest", () => {
    expect(dragged(0, -750)).toBe(800);
  });
});

describe("currentIndex", () => {
  it("counts the image the track rests on", () => {
    expect(currentIndex(starts, 0, max)).toBe(0);
    expect(currentIndex(starts, 400, max)).toBe(1);
    expect(currentIndex(starts, 800, max)).toBe(2);
  });

  it("changes halfway between two images", () => {
    expect(currentIndex(starts, 190, max)).toBe(0);
    expect(currentIndex(starts, 210, max)).toBe(1);
  });

  it("counts the end of the track as the last image", () => {
    expect(currentIndex(starts, 1000, max)).toBe(3);
    expect(currentIndex(starts, 999.5, max)).toBe(3);
  });

  it("skips to the last image when several cannot reach their own start", () => {
    expect(currentIndex([0, 400, 800, 900, 1200], 850, 850)).toBe(4);
  });

  it("reaches the last image when it is wider than the track", () => {
    expect(currentIndex([0, 300], 300, 500)).toBe(1);
    expect(currentIndex([0, 300], 500, 500)).toBe(1);
  });

  it("stays on the first image of a track that does not overflow", () => {
    expect(currentIndex([0, 200], 0, 0)).toBe(0);
    expect(currentIndex([], 0, 0)).toBe(0);
  });
});
