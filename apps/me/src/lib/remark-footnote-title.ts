import type { InlineCode, Root, Text } from "mdast";
import type { Node } from "unist";
import { visit } from "unist-util-visit";
import { isFootnoteDefinition, isFootnoteReference } from "./mdast-util-node-is";

const isTextOrInlineCode = (node: Node): node is Text | InlineCode =>
  node.type === "text" || node.type === "inlineCode";

const remarkFootnoteTitle = () => (tree: Root) => {
  const footnotes = {} as Record<string, string>;

  visit(tree, isFootnoteDefinition, (n) => {
    let content = "";
    visit(n, isTextOrInlineCode, (t: Text | InlineCode) => {
      content += t.value;
    });
    footnotes[n.identifier] = content;
  });

  visit(tree, isFootnoteReference, (n) => {
    const title = footnotes[n.identifier];
    if (title === undefined || title === "") {
      return;
    }

    n.data = {
      ...n.data,
      hProperties: { title },
    };
  });
};

export default remarkFootnoteTitle;
