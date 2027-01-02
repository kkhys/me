import type { Root } from "mdast";
import { visit } from "unist-util-visit";

interface VFile {
  data: {
    astro?: {
      frontmatter?: Record<string, unknown>;
    };
  };
}

const remarkExtractLink = () => (tree: Root, file: VFile) => {
  let firstExternalLink: string | null = null;

  visit(tree, "link", (node) => {
    if (firstExternalLink !== null) {
      return;
    }

    const url = node.url;

    if (/^https?:\/\//iu.test(url)) {
      firstExternalLink = url;
    }
  });

  file.data.astro ??= {};
  file.data.astro.frontmatter ??= {};

  file.data.astro.frontmatter.firstExternalLink = firstExternalLink;
};

export default remarkExtractLink;
