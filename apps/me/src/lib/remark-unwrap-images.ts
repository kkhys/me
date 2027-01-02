import type { Root } from "mdast";
import { SKIP, visit } from "unist-util-visit";

// Unwrap images that are the sole child of a paragraph node.
// Prevents invalid <p><figure>...</figure></p> HTML when Astro
// transforms images with titles into <figure> elements.
export const remarkUnwrapImages =
  () =>
  (tree: Root): void => {
    visit(tree, "paragraph", (node, index, parent) => {
      const [child] = node.children;
      if (
        !parent ||
        typeof index !== "number" ||
        node.children.length !== 1 ||
        child?.type !== "image"
      ) {
        return undefined;
      }

      parent.children.splice(index, 1, child);
      return [SKIP, index];
    });
  };
