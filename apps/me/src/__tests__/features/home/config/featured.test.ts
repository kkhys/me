import { describe, expect, it } from "vitest";
import { featured, fixtureFeatured } from "#/features/home/config/featured";

describe.each([
  ["featured", featured],
  ["fixtureFeatured", fixtureFeatured],
])("%s", (_, choice) => {
  it("names every work and post once", () => {
    const posts = choice.sewing.map(({ id }) => id);
    expect(new Set(choice.art).size).toBe(choice.art.length);
    expect(new Set(posts).size).toBe(posts.length);
  });

  it("names a sheet by a whole number from 1", () => {
    expect(Number.isInteger(choice.fashion.sheet)).toBe(true);
    expect(choice.fashion.sheet).toBeGreaterThan(0);
  });
});

describe("featured", () => {
  it("fills the tiles the Works section lays out", () => {
    // One large and two small works; one large and two wide posts.
    expect(featured.art).toHaveLength(3);
    expect(featured.sewing).toHaveLength(3);
  });
});
