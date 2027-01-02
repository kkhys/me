import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Element, Root } from "hast";
import svgToMiniDataURI from "mini-svg-data-uri";
import { visit } from "unist-util-visit";

// Resolve relative to this file so cached SVGs are found regardless of the
// working directory Astro runs the build from (cache lives at apps/me/.cache).
const CACHE_DIR = join(import.meta.dirname, "..", "..", ".cache", "mermaid");

const HASH_LENGTH = 16;

export const getMermaidHash = (source: string): string =>
  createHash("sha256").update(source).digest("hex").slice(0, HASH_LENGTH);

const extractDimensions = (svg: string): { width: string; height: string } | undefined => {
  const width = /width="(?<width>[^"]+)"/u.exec(svg)?.groups?.width;
  const height = /height="(?<height>[^"]+)"/u.exec(svg)?.groups?.height;
  if (width === undefined || height === undefined) {
    return undefined;
  }
  return { width, height };
};

const readCachedSvgs = (hash: string): { lightSvg: string; darkSvg: string } => {
  try {
    return {
      lightSvg: readFileSync(`${CACHE_DIR}/${hash}-light.svg`, "utf8"),
      darkSvg: readFileSync(`${CACHE_DIR}/${hash}-dark.svg`, "utf8"),
    };
  } catch {
    throw new Error(
      `Mermaid cache not found for hash ${hash}. Run "pnpm render:mermaid" to generate cached SVGs.`,
    );
  }
};

export const rehypeMermaidCached =
  () =>
  (tree: Root): void => {
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "pre" || index === undefined || !parent || !("children" in parent)) {
        return;
      }

      const codeEl = node.children.find(
        (child): child is Element => child.type === "element" && child.tagName === "code",
      );

      if (!codeEl) {
        return;
      }

      const classNames = codeEl.properties.className;
      if (!Array.isArray(classNames) || !classNames.includes("language-mermaid")) {
        return;
      }

      const source = codeEl.children
        .filter((child): child is { type: "text"; value: string } => child.type === "text")
        .map((child) => child.value)
        .join("");

      const trimmedSource = source.trim();
      if (!trimmedSource) {
        return;
      }

      const { lightSvg, darkSvg } = readCachedSvgs(getMermaidHash(trimmedSource));

      const lightDims = extractDimensions(lightSvg);
      const darkDims = extractDimensions(darkSvg);

      const lightDataUri = svgToMiniDataURI(lightSvg);
      const darkSrcset = svgToMiniDataURI.toSrcset(darkSvg);

      const sourceEl: Element = {
        type: "element",
        tagName: "source",
        properties: {
          media: "(prefers-color-scheme: dark)",
          srcSet: darkSrcset,
          ...(darkDims && {
            width: darkDims.width,
            height: darkDims.height,
          }),
        },
        children: [],
      };

      const imgEl: Element = {
        type: "element",
        tagName: "img",
        properties: {
          alt: "",
          src: lightDataUri,
          ...(lightDims && {
            width: lightDims.width,
            height: lightDims.height,
          }),
        },
        children: [],
      };

      const pictureEl: Element = {
        type: "element",
        tagName: "picture",
        properties: {},
        children: [sourceEl, imgEl],
      };

      parent.children[index] = pictureEl;
    });
  };
