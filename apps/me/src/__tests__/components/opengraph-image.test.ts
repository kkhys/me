import sharp from "sharp";
import { describe, expect, it } from "vite-plus/test";
import { opengraphImage } from "#/components/opengraph-image";
import { siteOpengraphImage } from "#/components/site-opengraph-image";

const WIDTH = 1200;
const HEIGHT = 630;
const PADDING = 80;

interface Region {
  left: number;
  top: number;
  width: number;
  height: number;
}

// A region with no text in it is a single flat colour. stats() reads the
// input image and ignores extract(), so the crop is materialised first.
const hasInk = async (image: Buffer, region: Region): Promise<boolean> => {
  const crop = await sharp(image).extract(region).png().toBuffer();
  const { channels } = await sharp(crop).stats();
  return channels.some(({ min, max }) => min !== max);
};

const frame = { left: 0, top: 0, width: WIDTH, height: HEIGHT };
const margins: Region[] = [
  { left: 0, top: 0, width: WIDTH, height: PADDING },
  { left: 0, top: HEIGHT - PADDING, width: WIDTH, height: PADDING },
  { left: 0, top: 0, width: PADDING, height: HEIGHT },
  { left: WIDTH - PADDING, top: 0, width: PADDING, height: HEIGHT },
];

interface Measurement {
  size: number[];
  text: boolean;
  margins: boolean[];
}

const measure = async (image: Buffer): Promise<Measurement> => {
  const { width, height } = await sharp(image).metadata();
  return {
    size: [width, height],
    text: await hasInk(image, frame),
    margins: await Promise.all(margins.map((margin) => hasInk(image, margin))),
  };
};

const textInsidePadding = {
  size: [WIDTH, HEIGHT],
  text: true,
  margins: [false, false, false, false],
};

describe("opengraphImage", () => {
  it("keeps a one-line title inside the padded frame", async () => {
    const image = await opengraphImage({ title: "デスク構成スナップショット2026" });

    await expect(measure(image)).resolves.toStrictEqual(textInsidePadding);
  });

  it("wraps a long title instead of running past the frame", async () => {
    const image = await opengraphImage({
      title: "ストライプジャケットの製作日記（8/9）｜肩入れと衿ぐり編",
    });

    await expect(measure(image)).resolves.toStrictEqual(textInsidePadding);
  });
});

describe("siteOpengraphImage", () => {
  it("keeps the site name inside the padded frame", async () => {
    await expect(measure(await siteOpengraphImage())).resolves.toStrictEqual(textInsidePadding);
  });
});
