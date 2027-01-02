import type { InlineCode, Root, Text } from "mdast";
import type { Node } from "unist";
import { visit } from "unist-util-visit";
import { isFootnoteDefinition, isFootnoteReference } from "./mdast-util-node-is";

const isTextOrInlineCode = (node: Node): node is Text | InlineCode =>
  node.type === "text" || node.type === "inlineCode";

export const remarkFootnoteTitle =
  () =>
  (tree: Root): void => {
    const footnotes = {} as Record<string, string>;

    visit(tree, isFootnoteDefinition, (definition) => {
      let content = "";
      visit(definition, isTextOrInlineCode, (child: Text | InlineCode) => {
        content += child.value;
      });
      footnotes[definition.identifier] = content;
    });

    visit(tree, isFootnoteReference, (reference) => {
      const title = footnotes[reference.identifier];
      if (title === undefined || title === "") {
        return;
      }

      reference.data = {
        ...reference.data,
        hProperties: { title },
      };
    });
  };
