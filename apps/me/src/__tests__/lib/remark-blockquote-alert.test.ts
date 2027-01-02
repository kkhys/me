import type { Blockquote, Root } from "mdast";
import { assert, describe, expect, it } from "vite-plus/test";
import remarkBlockQuoteAlert from "#/lib/remark-blockquote-alert";

const makeAlertBlockquote = (alertText: string, bodyText?: string): Blockquote => {
  const textValue =
    bodyText === undefined || bodyText === "" ? alertText : `${alertText}\n${bodyText}`;
  return {
    type: "blockquote",
    children: [
      {
        type: "paragraph",
        children: [{ type: "text", value: textValue }],
      },
    ],
  };
};

const makeTree = (children: Root["children"]): Root => ({
  type: "root",
  children,
});

describe("remarkBlockQuoteAlert", () => {
  it("converts [!NOTE] to alert with type note", () => {
    const tree = makeTree([makeAlertBlockquote("[!NOTE]", "Note content")]);

    remarkBlockQuoteAlert()(tree);

    const data = tree.children[0]?.data;

    expect(data?.hName).toBe("div");
    expect(data?.hProperties?.dataAlertType).toBe("note");
  });

  it("converts [!TIP] to alert with type tip", () => {
    const tree = makeTree([makeAlertBlockquote("[!TIP]", "Tip content")]);

    remarkBlockQuoteAlert()(tree);

    expect(tree.children[0]?.data?.hProperties?.dataAlertType).toBe("tip");
  });

  it("converts [!IMPORTANT] to alert with type important", () => {
    const tree = makeTree([makeAlertBlockquote("[!IMPORTANT]", "Important content")]);

    remarkBlockQuoteAlert()(tree);

    expect(tree.children[0]?.data?.hProperties?.dataAlertType).toBe("important");
  });

  it("converts [!WARNING] to alert with type warning", () => {
    const tree = makeTree([makeAlertBlockquote("[!WARNING]", "Warning content")]);

    remarkBlockQuoteAlert()(tree);

    expect(tree.children[0]?.data?.hProperties?.dataAlertType).toBe("warning");
  });

  it("converts [!CAUTION] to alert with type caution", () => {
    const tree = makeTree([makeAlertBlockquote("[!CAUTION]", "Caution content")]);

    remarkBlockQuoteAlert()(tree);

    expect(tree.children[0]?.data?.hProperties?.dataAlertType).toBe("caution");
  });

  it("handles case-insensitive alert types", () => {
    const tree = makeTree([makeAlertBlockquote("[!note]", "Content")]);

    remarkBlockQuoteAlert()(tree);

    expect(tree.children[0]?.data?.hProperties?.dataAlertType).toBe("note");
  });

  it("handles alert text with newline content", () => {
    const tree = makeTree([makeAlertBlockquote("[!NOTE]\nThis is the body")]);

    remarkBlockQuoteAlert()(tree);

    const node = tree.children[0];
    assert(node?.type === "blockquote");

    expect(node.data?.hProperties?.dataAlertType).toBe("note");

    const paragraph = node.children[0];
    assert(paragraph?.type === "paragraph");
    const text = paragraph.children[0];
    assert(text?.type === "text");

    expect(text.value).toBe("This is the body");
  });

  it("handles alert with break element after type", () => {
    const blockquote: Blockquote = {
      type: "blockquote",
      children: [
        {
          type: "paragraph",
          children: [
            { type: "text", value: "[!NOTE]" },
            { type: "break" },
            { type: "text", value: "Content after break" },
          ],
        },
      ],
    };
    const tree = makeTree([blockquote]);

    remarkBlockQuoteAlert()(tree);

    expect(tree.children[0]?.data?.hProperties?.dataAlertType).toBe("note");
  });

  it("does not convert normal blockquotes", () => {
    const tree = makeTree([
      {
        type: "blockquote",
        children: [
          {
            type: "paragraph",
            children: [{ type: "text", value: "Just a regular quote" }],
          },
        ],
      },
    ]);

    remarkBlockQuoteAlert()(tree);

    const node = tree.children[0];
    assert(node?.type === "blockquote");

    expect(node.data).toBeUndefined();
  });

  it("does not convert when first child is not text", () => {
    const tree = makeTree([
      {
        type: "blockquote",
        children: [
          {
            type: "paragraph",
            children: [
              {
                type: "emphasis",
                children: [{ type: "text", value: "[!NOTE]" }],
              },
            ],
          },
        ],
      },
    ]);

    remarkBlockQuoteAlert()(tree);

    const node = tree.children[0];
    assert(node?.type === "blockquote");

    expect(node.data).toBeUndefined();
  });

  it("only processes the first paragraph in a blockquote", () => {
    const tree = makeTree([
      {
        type: "blockquote",
        children: [
          {
            type: "paragraph",
            children: [{ type: "text", value: "[!NOTE]\nFirst paragraph" }],
          },
          {
            type: "paragraph",
            children: [{ type: "text", value: "[!WARNING]\nSecond paragraph" }],
          },
        ],
      },
    ]);

    remarkBlockQuoteAlert()(tree);

    expect(tree.children[0]?.data?.hProperties?.dataAlertType).toBe("note");
  });
});
