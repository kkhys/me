import { createHash } from "node:crypto";
import { normalizePathname } from "@kkhys/seo/pathname";
import sharp from "sharp";
import { faviconStops } from "../config/favicon";
import { defaultLocale, localizePath } from "../config/i18n";

const WIDTH = 1200;
const HEIGHT = 630;
const HOME = "home";
const NAME_BYTES = 7;
const GAMUT_TOLERANCE = 0.0005;
export const GRADIENT_DIRECTORY = "/api/gradient/";
const REFERENCE = new RegExp(
  String.raw`${GRADIENT_DIRECTORY}(${HOME}|[\da-f]{${NAME_BYTES * 2}})\.jpg`,
  "gu",
);

interface Stop {
  offset: number;
  color: string;
}

export const gradientName = (pathname: string): string => {
  const key = localizePath(normalizePathname(pathname), defaultLocale);

  return key === "/"
    ? HOME
    : createHash("sha256")
        .update(key)
        .digest("hex")
        .slice(0, NAME_BYTES * 2);
};

export const gradientPath = (name: string): string => `${GRADIENT_DIRECTORY}${name}.jpg`;

export const ogImagePath = (pathname: string): string => gradientPath(gradientName(pathname));

export const findGradientNames = (text: string): string[] =>
  [...text.matchAll(REFERENCE)].map(([reference]) =>
    reference.slice(GRADIENT_DIRECTORY.length, -".jpg".length),
  );

const toLinearSrgb = (lightness: number, chroma: number, hue: number): number[] => {
  const radians = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(radians);
  const b = chroma * Math.sin(radians);

  const long = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
};

const linearToGamma = (channel: number): number =>
  channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055;

const toHexByte = (channel: number): string => {
  const clamped = Math.min(1, Math.max(0, channel));

  return Math.round(linearToGamma(clamped) * 255)
    .toString(16)
    .padStart(2, "0");
};

export const oklchToHex = (lightness: number, chroma: number, hue: number): string => {
  const channels = toLinearSrgb(lightness, chroma, hue);
  if (channels.some((channel) => channel < -GAMUT_TOLERANCE || channel > 1 + GAMUT_TOLERANCE)) {
    throw new RangeError(`oklch(${lightness} ${chroma} ${hue}) is outside sRGB`);
  }

  return `#${channels.map((channel) => toHexByte(channel)).join("")}`;
};

const mix = (from: number, to: number, t: number): number => from + (to - from) * t;
const between = (byte: number, from: number, to: number): number => mix(from, to, byte / 255);

const STEPS = 16;
const HORIZON = { lightness: 0.97, chroma: 0.006 };
const BELT = { centre: 0.45, width: 0.32, lift: 0.012, tint: 0.014 };

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** How much of the belt there is at `t`: all of it at its centre, none from its edges on. */
const beltAt = (t: number): number =>
  Math.cos((Math.min(1, Math.abs(t - BELT.centre) / BELT.width) * Math.PI) / 2) ** 2;

const pageStops = (name: string): Stop[] => {
  const bytes = Buffer.from(name, "hex");
  const hue = (bytes.readUInt16BE(0) / 0x1_00_00) * 360;
  const turn = between(bytes.readUInt8(2), 20, 60);
  const height = {
    lightness: between(bytes.readUInt8(3), 0.48, 0.58),
    chroma: between(bytes.readUInt8(4), 0.03, 0.048),
  };
  const reach = between(bytes.readUInt8(5), 0, 0.25);
  const swing = between(bytes.readUInt8(6), 50, 90);

  return Array.from({ length: STEPS + 1 }, (_, index) => {
    const t = index / STEPS;
    const depth = smooth(t) ** 1.25;
    const belt = beltAt(t);

    return {
      offset: mix(reach, 1, t),
      color: oklchToHex(
        mix(HORIZON.lightness, height.lightness, depth) + belt * BELT.lift,
        mix(HORIZON.chroma, height.chroma, depth) + belt * BELT.tint,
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

export const gradientImage = async (name: string): Promise<Buffer> =>
  sharp(Buffer.from(gradientSvg(name)))
    // Not mozjpeg: it makes a file a third smaller and a build of 2,800 of them 40 s longer.
    .jpeg({ quality: 90 })
    .toBuffer();
