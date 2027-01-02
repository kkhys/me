/**
 * Refraction for the `.glass` pieces (styles/global.css): an SVG displacement
 * filter per size, handed to CSS as `--lg-filter` for `backdrop-filter`. Only
 * Chromium draws an SVG filter there, so elsewhere a piece keeps its plain
 * blur.
 */

const REFRACTION = 36;
const BEZEL = 22;
const ABERRATION = 0.1;
const SVG = "http://www.w3.org/2000/svg";

// A panel is nearly opaque and as tall as what it holds: a bent rim would
// not show, and would be drawn again with every line it gains.
const GLASS = ".glass:not(.glass--panel)";
const SETTLE_MS = 150;
const REFRACTIVE_INDEX = 1.5;
const BASE_THICKNESS = 0.35;

/** How far a ray is bent `rimDepth` of the way in from the edge: 0 at the edge, 1 where the rim has gone flat. */
const bendAt = (rimDepth: number): number => {
  const toFlat = 1 - rimDepth;
  const height = (1 - toFlat ** 4) ** 0.25;
  const slope = toFlat ** 3 * (1 - toFlat ** 4) ** -0.75;
  const incidence = Math.atan(slope);
  const refraction = Math.asin(Math.sin(incidence) / REFRACTIVE_INDEX);
  return Math.tan(incidence - refraction) * (height + BASE_THICKNESS);
};

const PEAK = Math.max(...Array.from({ length: 256 }, (_, i) => bendAt((i + 0.5) / 256)));

/**
 * The displacement map of a rounded rectangle as RGBA bytes: red and green
 * carry how far a pixel looks inwards along x and y, 128 meaning not at all.
 */
export const displacement = (
  width: number,
  height: number,
  radius: number,
): Uint8ClampedArray<ArrayBuffer> => {
  const bezel = Math.max(1, Math.min(BEZEL, radius));
  const data = new Uint8ClampedArray(width * height * 4);
  const halfX = width / 2;
  const halfY = height / 2;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const px = x + 0.5 - halfX;
      const py = y + 0.5 - halfY;
      const qx = Math.abs(px) - (halfX - radius);
      const qy = Math.abs(py) - (halfY - radius);
      let distance: number;
      let normalX = 0;
      let normalY = 0;
      if (qx > 0 && qy > 0) {
        const length = Math.hypot(qx, qy);
        distance = length - radius;
        normalX = (qx / length) * Math.sign(px);
        normalY = (qy / length) * Math.sign(py);
      } else if (qx > qy) {
        distance = qx - radius;
        normalX = Math.sign(px);
      } else {
        distance = qy - radius;
        normalY = Math.sign(py);
      }
      const inside = -distance;
      const bend = inside >= 0 && inside < bezel ? bendAt(inside / bezel) / PEAK : 0;
      const i = (y * width + x) * 4;
      data[i] = 128 - normalX * bend * 127;
      data[i + 1] = 128 - normalY * bend * 127;
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }

  return data;
};

const drawsSvgBackdrop = (): boolean => {
  const { userAgentData } = navigator as Navigator & {
    userAgentData?: { brands?: { brand: string }[] };
  };
  // `@supports (backdrop-filter: url(#x))` also passes where nothing is drawn.
  return userAgentData?.brands?.some(({ brand }) => brand === "Chromium") ?? false;
};

const mapUrl = (width: number, height: number, radius: number): string => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas
    .getContext("2d")
    ?.putImageData(new ImageData(displacement(width, height, radius), width, height), 0, 0);
  return canvas.toDataURL();
};

const channel = (name: string, scale: number, matrix: string): string => `
  <feDisplacementMap in="src" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="d${name}"/>
  <feColorMatrix in="d${name}" type="matrix" values="${matrix}" result="${name}"/>`;

interface Filter {
  key: string;
  node: SVGFilterElement;
  users: number;
}

const filters = new Map<string, Filter>();
const held = new WeakMap<HTMLElement, Filter>();
const settling = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();
let made = 0;
let defs: SVGSVGElement | undefined;

const filterHost = (): SVGSVGElement => {
  if (!defs) {
    defs = document.createElementNS(SVG, "svg");
    defs.setAttribute("width", "0");
    defs.setAttribute("height", "0");
    defs.setAttribute("aria-hidden", "true");
    defs.style.position = "absolute";
    document.body.append(defs);
  }
  return defs;
};

// A percentage corner stays a percentage in the computed style, and is of
// the box's width.
const cornerPx = (corner: string, width: number): number => {
  const value = Number(corner.replace(/px|%/u, "")) || 0;
  return corner.endsWith("%") ? (value / 100) * width : value;
};

const refract = (element: HTMLElement): void => {
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  if (!width || !height) {
    return;
  }

  const style = getComputedStyle(element);
  const shortHalf = Math.min(width, height) / 2;
  const radius = Math.min(cornerPx(style.borderTopLeftRadius, width), shortHalf);
  const strength = Math.min(REFRACTION, shortHalf);
  const blur = Number(style.getPropertyValue("--glass-refraction-blur").replace("px", "")) || 0;
  const key = [width, height, radius, blur].join("|");
  const before = held.get(element);
  if (before?.key === key) {
    return;
  }

  let filter = filters.get(key);
  if (!filter) {
    const node = document.createElementNS(SVG, "filter");
    node.id = `liquid-glass-${made}`;
    made += 1;
    node.setAttribute("x", "0");
    node.setAttribute("y", "0");
    node.setAttribute("width", "100%");
    node.setAttribute("height", "100%");
    // The map's bytes are offsets, not colours to be linearised.
    node.setAttribute("color-interpolation-filters", "sRGB");
    node.innerHTML = `
      <feImage href="${mapUrl(width, height, radius)}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="none" result="map"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="src"/>
      ${channel("r", strength * 2 * (1 + ABERRATION), "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0")}
      ${channel("g", strength * 2, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0")}
      ${channel("b", strength * 2 * (1 - ABERRATION), "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0")}
      <feBlend in="r" in2="g" mode="screen" result="rg"/>
      <feBlend in="rg" in2="b" mode="screen" result="rgb"/>
      <feColorMatrix in="rgb" type="saturate" values="1.5"/>`;
    filterHost().append(node);
    filter = { key, node, users: 0 };
    filters.set(key, filter);
  }
  filter.users += 1;
  held.set(element, filter);
  element.style.setProperty("--lg-filter", `url(#${filter.node.id})`);
  element.dataset.refract = "";

  // The filter of the size the piece has left goes with its last user.
  if (!before) {
    return;
  }
  before.users -= 1;
  if (before.users > 0) {
    return;
  }
  before.node.remove();
  filters.delete(before.key);
};

/**
 * Gives every glass piece its refraction and keeps it as the piece resizes
 * or comes into being: a closed popover has no size, the zoom dialog is
 * built on first use, and the notes' feed appends its galleries.
 */
export const initLiquidGlass = (): void => {
  if (!drawsSvgBackdrop()) {
    return;
  }

  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      if (!(target instanceof HTMLElement)) {
        continue;
      }
      // A piece gets its first filter at once, and the next only when its
      // size has settled: a map per frame of a resize would stall the page.
      if (!held.has(target)) {
        refract(target);
        continue;
      }
      clearTimeout(settling.get(target));
      settling.set(
        target,
        setTimeout(() => {
          refract(target);
        }, SETTLE_MS),
      );
    }
  });
  const watch = (root: ParentNode): void => {
    for (const element of root.querySelectorAll<HTMLElement>(GLASS)) {
      sizes.observe(element);
    }
  };

  watch(document);
  new MutationObserver((records) => {
    for (const { addedNodes } of records) {
      for (const node of addedNodes) {
        if (!(node instanceof HTMLElement)) {
          continue;
        }
        if (node.matches(GLASS)) {
          sizes.observe(node);
        }
        watch(node);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
};
