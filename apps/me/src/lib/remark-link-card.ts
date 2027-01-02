// Augments mdast `Data` with `hProperties`; no longer reachable transitively since @astrojs/mdx v8.
/// <reference types="mdast-util-to-hast" />
import type { Root } from "mdast";
import { SKIP, visit } from "unist-util-visit";
import { isBareExternalLink } from "./mdast-util-node-is";

export const remarkLinkCard =
  () =>
  (tree: Root): void => {
    visit(tree, "paragraph", (node, index, parent) => {
      if (
        !parent ||
        typeof index !== "number" ||
        node.children.length !== 1 ||
        !isBareExternalLink(node.children[0])
      ) {
        return undefined;
      }

      node.children[0].data = {
        ...node.children[0].data,
        hProperties: {
          ...node.children[0].data?.hProperties,
          dataLinkCard: true,
        },
      };

      parent.children.splice(index, 1, node.children[0]);
      return [SKIP, index];
    });
  };
