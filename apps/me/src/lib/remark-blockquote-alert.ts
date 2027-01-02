import type { Paragraph, PhrasingContent, Root } from "mdast";
import { visit } from "unist-util-visit";

const alertRegex = /^\[!(?<type>NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/iu;

const processAlertParagraph = (item: Paragraph, text: string): PhrasingContent[] => {
  if (text.includes("\n")) {
    item.children[0] = {
      type: "text",
      value: text.replace(alertRegex, "").replace(/^\n+/u, ""),
    };
    return item.children;
  }

  return item.children.slice(1).filter((child, idx) => !(idx === 0 && child.type === "break"));
};

export const remarkBlockQuoteAlert =
  () =>
  (tree: Root): void => {
    visit(tree, "blockquote", (node) => {
      let alertType = "";
      let processed = false;

      node.children = node.children.map((item) => {
        if (processed || item.type !== "paragraph") {
          return item;
        }

        const [firstNode] = item.children;
        if (firstNode?.type !== "text") {
          return item;
        }

        const type = alertRegex.exec(firstNode.value)?.groups?.type;
        if (type === undefined) {
          return item;
        }

        processed = true;
        alertType = type.toLowerCase();
        item.children = processAlertParagraph(item, firstNode.value);

        return item;
      });

      if (alertType) {
        node.data = {
          hName: "div",
          hProperties: {
            dataAlertType: alertType,
          },
        };
      }
    });
  };
