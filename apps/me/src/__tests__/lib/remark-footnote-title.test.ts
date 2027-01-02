import type { Paragraph, Root } from "mdast";
import { assert, describe, expect, it } from "vite-plus/test";
import { remarkFootnoteTitle } from "#/lib/remark-footnote-title";

const makeTree = (children: Root["children"]): Root => ({
  type: "root",
  children,
});

const paragraphAt = (tree: Root, index: number): Paragraph => {
  const node = tree.children[index];
  assert(node?.type === "paragraph", `child ${index} is not a paragraph`);
  return node;
};

describe("remarkFootnoteTitle", () => {
  it("sets footnote definition text as title on footnote reference", () => {
    const tree = makeTree([
      {
        type: "footnoteDefinition",
        identifier: "1",
        children: [
          {
            type: "paragraph",
            children: [{ type: "text", value: "Footnote content" }],
          },
        ],
      },
      {
        type: "paragraph",
        children: [{ type: "footnoteReference", identifier: "1" }],
      },
    ]);

    remarkFootnoteTitle()(tree);

    const [ref] = paragraphAt(tree, 1).children;

    expect(ref?.data?.hProperties?.title).toBe("Footnote content");
  });

  it("handles multiple footnotes correctly", () => {
    const tree = makeTree([
      {
        type: "footnoteDefinition",
        identifier: "1",
        children: [
          {
            type: "paragraph",
            children: [{ type: "text", value: "First footnote" }],
          },
        ],
      },
      {
        type: "footnoteDefinition",
        identifier: "2",
        children: [
          {
            type: "paragraph",
            children: [{ type: "text", value: "Second footnote" }],
          },
        ],
      },
      {
        type: "paragraph",
        children: [
          { type: "footnoteReference", identifier: "1" },
          { type: "footnoteReference", identifier: "2" },
        ],
      },
    ]);

    remarkFootnoteTitle()(tree);

    const [ref1, ref2] = paragraphAt(tree, 2).children;

    expect(ref1?.data?.hProperties?.title).toBe("First footnote");
    expect(ref2?.data?.hProperties?.title).toBe("Second footnote");
  });

  it("concatenates text from inlineCode nodes", () => {
    const tree = makeTree([
      {
        type: "footnoteDefinition",
        identifier: "1",
        children: [
          {
            type: "paragraph",
            children: [
              { type: "text", value: "Using " },
              { type: "inlineCode", value: "console.log" },
              { type: "text", value: " for debugging" },
            ],
          },
        ],
      },
      {
        type: "paragraph",
        children: [{ type: "footnoteReference", identifier: "1" }],
      },
    ]);

    remarkFootnoteTitle()(tree);

    const [ref] = paragraphAt(tree, 1).children;

    expect(ref?.data?.hProperties?.title).toBe("Using console.log for debugging");
  });

  it("does not set title for references with no matching definition", () => {
    const tree = makeTree([
      {
        type: "paragraph",
        children: [{ type: "footnoteReference", identifier: "999" }],
      },
    ]);

    remarkFootnoteTitle()(tree);

    const [ref] = paragraphAt(tree, 0).children;
    assert(ref?.type === "footnoteReference");

    expect(ref.data).toBeUndefined();
  });
});
