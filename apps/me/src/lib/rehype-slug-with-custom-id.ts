import type { Root } from "hast";
import { visit } from "unist-util-visit";
import { generateBech32m } from "../utils/hash";

type TextNode = { type: "text"; value: string };

export const headingId = (children: readonly ({ type: string } | TextNode)[]): string =>
  generateBech32m(
    children
      .filter((child): child is TextNode => child.type === "text")
      .map((child) => child.value)
      .join(""),
    "h",
  );

export const isHeadingId = (fragment: string): boolean => /^h1[a-z0-9]+$/u.test(fragment);

const rehypeSlugWithCustomId = () => (tree: Root) => {
  visit(tree, "element", (node) => {
    if (node.tagName && /^h[1-6]$/u.test(node.tagName)) {
      node.properties = node.properties || {};
      node.properties.id = headingId(node.children);
    }
  });
};

export default rehypeSlugWithCustomId;
