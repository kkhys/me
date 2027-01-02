import type { Root } from "hast";
import { visit } from "unist-util-visit";
import { t } from "../config/i18n";

const translatedPost = /\.en\.mdx$/u;
const englishPage = /\/pages\/en\/[^/]+\.mdx$/u;

export const isEnglishFile = (path: string | undefined): boolean =>
  path !== undefined && (translatedPost.test(path) || englishPage.test(path));

// remark-rehype takes one back-link label for every file it converts, so an
// English file gets its own afterwards.
const rehypeEnglishFootnotes = () => (tree: Root, file: { path?: string | undefined }) => {
  if (!isEnglishFile(file.path)) {
    return;
  }

  visit(tree, "element", (node) => {
    if (node.properties["dataFootnoteBackref"] !== undefined) {
      node.properties["ariaLabel"] = t("en").footnoteBack;
    }
  });
};

export default rehypeEnglishFootnotes;
