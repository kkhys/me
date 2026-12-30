import { describe, expect, it } from "vitest";
import { coverSources } from "#/features/home/utils/image";

describe("coverSources", () => {
  it("sizes an image of the box's own shape by the box", () => {
    expect(
      coverSources({ width: 1000, height: 1000 }, { ratio: 1, desktop: 10, mobile: "50vw" }),
    ).toEqual({
      sizes: "(width >= 640px) 10rem, calc(50vw * 1)",
      widths: [160, 320, 480, 640],
    });
  });

  it("lays a wider image out wider than the box, by the difference in shape", () => {
    expect(
      coverSources({ width: 3000, height: 2000 }, { ratio: 1, desktop: 10, mobile: "50vw" }),
    ).toEqual({
      sizes: "(width >= 640px) 15rem, calc(50vw * 1.5)",
      widths: [240, 480, 720, 960],
    });
  });

  it("does the same for a portrait image in a taller box", () => {
    // 4:5 in a 4:9 box: 0.8 / 0.444… = 1.8 boxes wide.
    expect(
      coverSources({ width: 800, height: 1000 }, { ratio: 4 / 9, desktop: 10, mobile: "50vw" })
        .sizes,
    ).toBe("(width >= 640px) 18rem, calc(50vw * 1.8)");
  });

  it("never asks for less than the box when the image is the taller shape", () => {
    expect(
      coverSources({ width: 1000, height: 2000 }, { ratio: 1, desktop: 10, mobile: "50vw" }).sizes,
    ).toBe("(width >= 640px) 10rem, calc(50vw * 1)");
  });
});
