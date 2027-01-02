import sharp from "sharp";
import { describe, expect, it } from "vite-plus/test";
import {
  findGradientNames,
  gradientImage,
  gradientName,
  gradientPath,
  gradientSvg,
  ogImagePath,
  oklchToHex,
} from "#/lib/og-gradient";

const stops = (svg: string): { offset: number; color: string | undefined }[] =>
  [...svg.matchAll(/<stop offset="(?<offset>[^"]+)" stop-color="(?<color>[^"]+)"\/>/gu)].map(
    (match) => ({ offset: Number(match.groups?.offset), color: match.groups?.color }),
  );

// How far a decoded pixel is from a colour, summed over its channels: JPEG does not keep it exact.
const distance = (pixel: Uint8Array, [red, green, blue]: [number, number, number]): number => {
  const [first = 0, second = 0, third = 0] = pixel;

  return Math.abs(first - red) + Math.abs(second - green) + Math.abs(third - blue);
};

const paths = Array.from({ length: 5000 }, (_, index) => `/notes/posts/${index}`);

describe("og-gradient", () => {
  describe("gradientName", () => {
    it("keeps the favicon's gradient for the home page", () => {
      expect(gradientName("/")).toBe("home");
      expect(gradientName("/index.html")).toBe("home");
    });

    it("names any other page by seven bytes of its address's hash", () => {
      expect(gradientName("/blog/posts/b19rznx")).toMatch(/^[\da-f]{14}$/u);
    });

    it("reads a built page's file name as its address", () => {
      expect(gradientName("/about.html")).toBe(gradientName("/about"));
      expect(gradientName("/notes/")).toBe(gradientName("/notes"));
    });

    it("gives the two languages of a page one gradient", () => {
      expect(gradientName("/en/blog/posts/b19rznx")).toBe(gradientName("/blog/posts/b19rznx"));
    });
  });

  describe("ogImagePath", () => {
    it("is the path of the page's gradient", () => {
      expect(ogImagePath("/")).toBe("/api/gradient/home.jpg");
      expect(ogImagePath("/en/about")).toBe(gradientPath(gradientName("/about")));
    });
  });

  describe("findGradientNames", () => {
    it("reads the names out of the addresses in a page", () => {
      const html = `<meta property="og:image" content="https://example.com/api/gradient/home.jpg"><img src="/api/gradient/0123456789abcd.jpg">`;

      expect(findGradientNames(html)).toStrictEqual(["home", "0123456789abcd"]);
    });

    it("passes over an address that names no gradient", () => {
      expect(findGradientNames("/api/gradient/0123.jpg /api/gradient/home.png")).toStrictEqual([]);
    });
  });

  describe("oklchToHex", () => {
    it("converts the ends of the grey axis", () => {
      expect(oklchToHex(0, 0, 0)).toBe("#000000");
      expect(oklchToHex(1, 0, 0)).toBe("#ffffff");
    });

    it("refuses a colour outside sRGB instead of writing a broken one", () => {
      expect(() => oklchToHex(0.5, 0.4, 150)).toThrow(RangeError);
    });

    it("converts a colour of the palette", () => {
      // uchu-blue-4 and uchu-red-4 (packages/styles/uchu.css), with the hex uchu publishes for them.
      expect(oklchToHex(0.6239, 0.181, 258.33)).toBe("#3984f2");
      expect(oklchToHex(0.6273, 0.209, 12.37)).toBe("#ea3c65");
    });
  });

  describe("gradientSvg", () => {
    it("is the favicon's gradient for the home page", () => {
      expect(stops(gradientSvg("home"))).toStrictEqual([
        { offset: 0, color: "#dbe7f0" },
        { offset: 0.5, color: "#527ce0" },
        { offset: 1, color: "#03077c" },
      ]);
    });

    it("draws the lowest name from the horizon to the darkest and greyest height, with the narrowest turn", () => {
      const drawn = stops(gradientSvg("00000000000000"));

      expect(drawn).toHaveLength(17);
      expect(drawn.at(0)).toStrictEqual({ offset: 0, color: oklchToHex(0.97, 0.006, 0) });
      expect(drawn.at(-1)).toStrictEqual({ offset: 1, color: oklchToHex(0.48, 0.03, 20) });
    });

    it("draws the highest name to the lightest and clearest height, the horizon a quarter in", () => {
      const hue = (0xff_ff / 0x1_00_00) * 360;
      const drawn = stops(gradientSvg("ffffffffffffff"));

      expect(drawn.at(0)).toStrictEqual({ offset: 0.25, color: oklchToHex(0.97, 0.006, hue) });
      expect(drawn.at(-1)).toStrictEqual({ offset: 1, color: oklchToHex(0.58, 0.048, hue + 60) });
    });

    it("lays a belt of a second hue between the two, its hue set by the last byte", () => {
      const near = stops(gradientSvg("00000000000000"));
      const far = stops(gradientSvg("000000000000ff"));

      expect(far.at(0)).toStrictEqual(near.at(0));
      expect(far.at(-1)).toStrictEqual(near.at(-1));
      expect(far.at(7)?.color).not.toBe(near.at(7)?.color);
    });

    it("draws every page a gradient of its own", () => {
      const gradients = paths.map((path) => gradientSvg(gradientName(path)));

      expect(new Set(gradients).size).toBe(paths.length);
    });
  });

  describe("gradientImage", () => {
    it("renders a 1200x630 JPEG that runs from the first stop to the last", async () => {
      const image = await gradientImage("home");
      const { format, width, height } = await sharp(image).metadata();
      const pixels = await sharp(image).raw().toBuffer();

      expect([format, width, height]).toStrictEqual(["jpeg", 1200, 630]);
      expect(distance(pixels.subarray(0, 3), [0xdb, 0xe7, 0xf0])).toBeLessThan(8);
      expect(distance(pixels.subarray(-3), [0x03, 0x07, 0x7c])).toBeLessThan(8);
    });
  });
});
