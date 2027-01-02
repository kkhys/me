import type { Root } from "hast";
import { EXIT, visit } from "unist-util-visit";

/**
 * How much text (characters, whitespace aside) may come before a post's first
 * image for it to count as part of the first viewport: about ten lines of the
 * 42rem column. 50 of the 76 posts with images open that way (2026-12).
 */
export const PRIORITY_TEXT_LIMIT = 400;

/**
 * Marks a post's first image as eager and high-priority when it sits near the
 * top, where it is likely the largest element of the first viewport. Astro's
 * default (`loading="lazy"`) hides such an image from the preload scanner: the
 * browser only asks for it after layout, and at low priority.
 *
 * Only the first image, and only near the top: an eager image further down
 * would be downloaded by every reader, including those who never scroll to it.
 * An image that already sets `loading` is left alone.
 */
export const rehypePriorityImage =
  () =>
  (tree: Root): void => {
    let textLength = 0;
    visit(tree, (node) => {
      if (node.type === "text") {
        textLength += node.value.replaceAll(/\s/gu, "").length;
        return undefined;
      }
      if (node.type !== "element" || node.tagName !== "img") {
        return undefined;
      }
      if (textLength <= PRIORITY_TEXT_LIMIT && node.properties.loading === undefined) {
        node.properties.loading = "eager";
        node.properties.fetchpriority = "high";
      }
      return EXIT;
    });
  };
