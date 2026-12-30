import { describe, expect, it } from "vitest";
import { IMAGE_TILES } from "#/features/home/config/tile";

describe("IMAGE_TILES", () => {
  it("gives every image tile a box coverSources can size by", () => {
    for (const { ratio, desktop, mobile } of Object.values(IMAGE_TILES)) {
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
