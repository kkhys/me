import { describe, expect, it } from "vitest";
import { featured } from "#/features/home/config/featured";

describe("featured", () => {
  it("names every work and post once", () => {
    const posts = featured.sewing.map(({ id }) => id);
    expect(new Set(featured.art).size).toBe(featured.art.length);
    expect(new Set(posts).size).toBe(posts.length);
  });

  it("fills the tiles the Works section lays out", () => {
    // One large and two small works; one large and two wide posts.
    expect(featured.art).toHaveLength(3);
    expect(featured.sewing).toHaveLength(3);
  });

  it("names a sheet by a whole number from 1", () => {
    expect(Number.isInteger(featured.fashion.sheet)).toBe(true);
    expect(featured.fashion.sheet).toBeGreaterThan(0);
  });
});
