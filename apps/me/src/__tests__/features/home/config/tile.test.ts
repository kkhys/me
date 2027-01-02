import { describe, expect, it } from "vite-plus/test";
import { IMAGE_TILES, POST_COVERS, SLIDE_COUNT } from "#/features/home/config/tile";

describe("image tiles and post covers (IMAGE_TILES, POST_COVERS)", () => {
  it("give every image a box coverSources can size by", () => {
    expect.hasAssertions();

    for (const { ratio, desktop, mobile } of [
      ...Object.values(IMAGE_TILES),
      ...Object.values(POST_COVERS),
    ]) {
      expect(ratio).toBeGreaterThan(0);
      expect(desktop).toBeGreaterThan(0);
      expect(mobile).not.toBe("");
    }
  });

  it("makes the tall tile narrower than it is high, and the others square", () => {
    expect(IMAGE_TILES["4x2"].ratio).toBeLessThan(1);
    expect(IMAGE_TILES["2x2"].ratio).toBe(1);
    expect(IMAGE_TILES["4x4"].ratio).toBe(1);
  });
});

describe("slide count (SLIDE_COUNT)", () => {
  it("is the five slides the cross-fade in bento-slides.astro is timed for", () => {
    expect(SLIDE_COUNT).toBe(5);
  });
});
