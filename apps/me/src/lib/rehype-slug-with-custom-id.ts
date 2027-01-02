import type { Root } from "hast";
import { visit } from "unist-util-visit";
import { generateBech32m } from "../utils/hash";

export const rehypeSlugWithCustomId =
  () =>
  (tree: Root): void => {
    visit(tree, "element", (node) => {
      if (node.tagName && /^h[1-6]$/u.test(node.tagName)) {
        const originalText = node.children
          .filter((child) => child.type === "text")
          .map((child) => child.value)
          .join("");

        const customId = generateBech32m(originalText, "h");

        node.properties = { ...node.properties, id: customId };
      }
    });
  };
