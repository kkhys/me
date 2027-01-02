import { createHash } from "node:crypto";
import { normalizePathname } from "@kkhys/seo/pathname";
import sharp from "sharp";
import { faviconStops } from "../config/favicon";
import { defaultLocale, localizePath } from "../config/i18n";

const WIDTH = 1200;
const HEIGHT = 630;
const HOME = "home";
/** The directory of a build the gradients are written into. */
export const GRADIENT_DIRECTORY = "/api/gradient/";
const REFERENCE = new RegExp(String.raw`${GRADIENT_DIRECTORY}(${HOME}|[\da-f]{14})\.jpg`, "gu");

interface Stop {
  offset: number;
  color: string;
}

/**
 * The name of a page's gradient. The home page has the favicon's; any other
 * address gives the first seven bytes of its hash, which are all its gradient
 * is drawn from. The two languages of a page share one.
 */
export const gradientName = (pathname: string): string => {
  const key = localizePath(normalizePathname(pathname), defaultLocale);

  return key === "/" ? HOME : createHash("sha256").update(key).digest("hex").slice(0, 14);
};

/** The path the gradient `name` is served at. */
export const gradientPath = (name: string): string => `${GRADIENT_DIRECTORY}${name}.jpg`;

/** The path of the OG image of the page at `pathname`. */
export const ogImagePath = (pathname: string): string => gradientPath(gradientName(pathname));

/** The name in every address of a gradient that `text` holds. */
export const findGradientNames = (text: string): string[] =>
  [...text.matchAll(REFERENCE)].map((match) => match[1]!);

const toLinearSrgb = (lightness: number, chroma: number, hue: number) => {
  const radians = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(radians);
  const b = chroma * Math.sin(radians);

  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
};

const linearToGamma = (channel: number) =>
  channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055;

/** An OKLCH colour as sRGB hex. It does no gamut mapping: the colour has to be inside sRGB. */
export const oklchToHex = (lightness: number, chroma: number, hue: number): string =>
  `#${toLinearSrgb(lightness, chroma, hue)
    .map((channel) =>
      Math.round(linearToGamma(channel) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

const mix = (from: number, to: number, t: number) => from + (to - from) * t;
const between = (byte: number, from: number, to: number) => mix(from, to, byte / 255);

const STEPS = 16;
const WHITE = { lightness: 0.97, chroma: 0.006 };
// Where the belt sits on the way, how far it spreads to either side, and what
// it adds at its middle.
const BELT = { centre: 0.45, width: 0.32, lightness: 0.012, chroma: 0.014 };

const smooth = (t: number) => t * t * (3 - 2 * t);

// A page's gradient is a sky at twilight, close to grey like the site itself:
// a pale horizon in one corner, a belt of a second hue above it, and a deep,
// greyer height in the other corner, where the page's hue shows. Its name
// sets the hue, how far the hue turns on the way, the lightness and chroma of
// the height, how far the horizon reaches, and how far the belt's hue swings.
const pageStops = (name: string): Stop[] => {
  const bytes = Buffer.from(name, "hex");
  const hue = (bytes.readUInt16BE(0) / 0x1_00_00) * 360;
  const turn = between(bytes.readUInt8(2), 20, 60);
  const lightness = between(bytes.readUInt8(3), 0.48, 0.58);
  const chroma = between(bytes.readUInt8(4), 0.03, 0.048);
  const reach = between(bytes.readUInt8(5), 0, 0.25);
  const swing = between(bytes.readUInt8(6), 50, 90);

  return Array.from({ length: STEPS + 1 }, (_, index) => {
    const t = index / STEPS;
    // Slow out of the horizon and slow into the height, as a sky deepens.
    const depth = smooth(t) ** 1.25;
    // 1 at the middle of the belt, 0 from its edges on.
    const belt = Math.cos((Math.min(1, Math.abs(t - BELT.centre) / BELT.width) * Math.PI) / 2) ** 2;

    return {
      offset: mix(reach, 1, t),
      color: oklchToHex(
        mix(WHITE.lightness, lightness, depth) + belt * BELT.lightness,
        mix(WHITE.chroma, chroma, depth) + belt * BELT.chroma,
        // The hue keeps most of its turn for the height.
        hue + turn * t ** 2 - belt * swing,
      ),
    };
  });
};

export const gradientSvg = (name: string): string => {
  const colors: readonly Stop[] = name === HOME ? faviconStops : pageStops(name);
  const stops = colors
    .map(({ offset, color }) => `<stop offset="${offset}" stop-color="${color}"/>`)
    .join("");

  // Corner to corner in bounding-box units is what CSS calls `to bottom
  // right`, the direction of the favicon.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}"><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
};

/** The gradient as a 1200x630 JPEG. */
export const gradientImage = (name: string): Promise<Buffer> =>
  sharp(Buffer.from(gradientSvg(name)))
    // Not mozjpeg: it makes a file a third smaller and a build of 2,800 of them 40 s longer.
    .jpeg({ quality: 90 })
    .toBuffer();
