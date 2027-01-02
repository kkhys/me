import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vite-plus/test";
import { IMAGE_TILES, LABEL_BOX } from "#/features/home/config/tile";
import { coverRegion, labelRegion, labelTone, toneOfLuma } from "#/features/home/utils/tone";

describe("toneOfLuma", () => {
  it("calls a ground light from a little under the midpoint", () => {
    expect(toneOfLuma(0.9)).toBe("light");
    expect(toneOfLuma(0.44)).toBe("light");
    expect(toneOfLuma(0.43)).toBe("dark");
    expect(toneOfLuma(0.1)).toBe("dark");
  });
});

describe("coverRegion", () => {
  const whole = { left: 0, top: 0, right: 1, bottom: 1 };

  it("is the whole image when the image has the box's shape", () => {
    expect(coverRegion({ width: 800, height: 800 }, 1, whole)).toStrictEqual({
      left: 0,
      top: 0,
      width: 800,
      height: 800,
    });
  });

  it("drops the sides of an image wider than the box", () => {
    expect(coverRegion({ width: 1200, height: 800 }, 1, whole)).toStrictEqual({
      left: 200,
      top: 0,
      width: 800,
      height: 800,
    });
  });

  it("drops the top and bottom of an image taller than the box", () => {
    expect(coverRegion({ width: 800, height: 1200 }, 1, whole)).toStrictEqual({
      left: 0,
      top: 200,
      width: 800,
      height: 800,
    });
  });

  it("places the region inside what is left of the image", () => {
    expect(
      coverRegion({ width: 1200, height: 800 }, 1, { left: 0, top: 0.5, right: 0.5, bottom: 1 }),
    ).toStrictEqual({ left: 200, top: 400, width: 400, height: 400 });
  });

  it("never comes out empty", () => {
    expect(
      coverRegion({ width: 10, height: 10 }, 1, { left: 0.5, top: 0.5, right: 0.5, bottom: 0.5 }),
    ).toMatchObject({ width: 1, height: 1 });
  });
});

describe("labelRegion", () => {
  const { inset, height, width } = LABEL_BOX;

  it("is the label's own box: the lower left corner, less the inset", () => {
    const side = 10 * 16;

    expect(labelRegion(IMAGE_TILES["2x2"])).toStrictEqual({
      left: inset / side,
      top: 1 - (inset + height) / side,
      right: (inset + width) / side,
      bottom: 1 - inset / side,
    });
  });

  it("is a smaller part of a larger or taller tile", () => {
    expect(labelRegion(IMAGE_TILES["4x4"]).right).toBe((inset + width) / (21 * 16));
    expect(labelRegion(IMAGE_TILES["4x2"]).top).toBeCloseTo(1 - (inset + height) / (160 / (4 / 9)));
  });
});

describe("labelTone", () => {
  const size = { width: 300, height: 200 };
  const box = IMAGE_TILES["2x2"];
  let dir: string;

  const picture = async (
    name: string,
    quarter: { left: number; top: number },
  ): Promise<{ width: number; height: number; fsPath: string }> => {
    const file = join(dir, name);
    await sharp({ create: { ...size, channels: 3, background: "#fff" } })
      .composite([
        {
          input: { create: { width: 150, height: 100, channels: 3, background: "#000" } },
          ...quarter,
        },
      ])
      .png()
      .toFile(file);
    // What Astro keeps on an imported image, and `sourcePath` reads.
    return { ...size, fsPath: file };
  };

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "kkhys-me-tone-"));
  });

  it("reads the part of the picture behind the label, not the whole of it", async () => {
    await expect(labelTone(await picture("under.png", { left: 0, top: 100 }), box)).resolves.toBe(
      "dark",
    );
    await expect(
      labelTone(await picture("elsewhere.png", { left: 150, top: 0 }), box),
    ).resolves.toBe("light");
  });

  it("measures a picture once per box", async () => {
    const image = await picture("once.png", { left: 0, top: 100 });

    expect(labelTone(image, box)).toBe(labelTone(image, box));
    expect(labelTone(image, IMAGE_TILES["4x4"])).not.toBe(labelTone(image, box));
  });

  it("has no tone where the image is transparent under the label", async () => {
    const file = join(dir, "lines.png");
    await sharp({
      create: { ...size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .png()
      .toFile(file);
    const image = { ...size, fsPath: file };

    await expect(labelTone(image, box)).resolves.toBeUndefined();
  });

  it("has no tone for an image that is not a file of the build", () => {
    expect(labelTone(size, box)).toBeUndefined();
  });

  it("has no tone for an image whose path is empty", () => {
    const image = { ...size, fsPath: "" };

    expect(labelTone(image, box)).toBeUndefined();
  });
});
