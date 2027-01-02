import type { Image, Paragraph, Root } from "mdast";
import { assert, describe, expect, it } from "vite-plus/test";
import { remarkUnwrapImages } from "#/lib/remark-unwrap-images";

const makeImage = (url: string, alt = ""): Image => ({
  type: "image",
  url,
  alt,
});

const makeParagraph = (children: Paragraph["children"]): Paragraph => ({
  type: "paragraph",
  children,
});

const makeTree = (children: Root["children"]): Root => ({
  type: "root",
  children,
});

describe("remarkUnwrapImages", () => {
  it("unwraps an image that is the sole child of a paragraph", () => {
    const tree = makeTree([makeParagraph([makeImage("./photo.jpg")])]);

    remarkUnwrapImages()(tree);

    const [node] = tree.children;
    assert(node?.type === "image");

    expect(node.url).toBe("./photo.jpg");
  });

  it("skips paragraphs with multiple children", () => {
    const tree = makeTree([
      makeParagraph([makeImage("./photo.jpg"), { type: "text", value: " caption" }]),
    ]);

    remarkUnwrapImages()(tree);

    expect(tree.children[0]?.type).toBe("paragraph");
  });

  it("skips paragraphs with non-image children", () => {
    const tree = makeTree([makeParagraph([{ type: "text", value: "hello" }])]);

    remarkUnwrapImages()(tree);

    expect(tree.children[0]?.type).toBe("paragraph");
  });

  it("handles multiple images in separate paragraphs", () => {
    const tree = makeTree([
      makeParagraph([makeImage("./a.jpg")]),
      makeParagraph([makeImage("./b.jpg")]),
    ]);

    remarkUnwrapImages()(tree);

    expect(tree.children).toHaveLength(2);

    const [first, second] = tree.children;
    assert(first?.type === "image");

    expect(first.url).toBe("./a.jpg");

    assert(second?.type === "image");

    expect(second.url).toBe("./b.jpg");
  });

  it("preserves non-paragraph siblings", () => {
    const tree = makeTree([
      { type: "heading", depth: 1, children: [] },
      makeParagraph([makeImage("./photo.jpg")]),
      makeParagraph([{ type: "text", value: "text" }]),
    ]);

    remarkUnwrapImages()(tree);

    expect(tree.children).toHaveLength(3);

    const [first, second, third] = tree.children;

    expect(first?.type).toBe("heading");
    expect(second?.type).toBe("image");
    expect(third?.type).toBe("paragraph");
  });
});
