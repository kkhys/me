import type { Element, ElementContent, Root } from "hast";
import { describe, expect, it } from "vite-plus/test";
import { PRIORITY_TEXT_LIMIT, rehypePriorityImage } from "#/lib/rehype-priority-image";

const image = (properties: Element["properties"] = {}): Element => ({
  type: "element",
  tagName: "img",
  properties: { src: "./01.jpg", ...properties },
  children: [],
});

const paragraph = (...children: ElementContent[]): Element => ({
  type: "element",
  tagName: "p",
  properties: {},
  children,
});

const text = (length: number): ElementContent => ({ type: "text", value: "あ".repeat(length) });

const run = (...children: Element[]): Root => {
  const tree: Root = { type: "root", children };
  rehypePriorityImage()(tree);
  return tree;
};

describe("rehypePriorityImage", () => {
  it("makes an image at the top eager and high-priority", () => {
    const first = image();
    run(first);

    expect(first.properties).toMatchObject({ loading: "eager", fetchpriority: "high" });
  });

  it("still counts an image as near the top at the text limit", () => {
    const first = image();
    run(paragraph(text(PRIORITY_TEXT_LIMIT)), first);

    expect(first.properties.loading).toBe("eager");
  });

  it("leaves the first image lazy when more text than the limit comes before it", () => {
    const first = image();
    run(paragraph(text(PRIORITY_TEXT_LIMIT)), paragraph(text(1)), first);

    expect(first.properties).toStrictEqual({ src: "./01.jpg" });
  });

  it("does not count whitespace as text", () => {
    const first = image();
    run(paragraph(text(PRIORITY_TEXT_LIMIT), { type: "text", value: " \n\t　".repeat(50) }), first);

    expect(first.properties.loading).toBe("eager");
  });

  it("counts text nested in other elements", () => {
    const first = image();
    run(paragraph(paragraph(text(PRIORITY_TEXT_LIMIT + 1))), first);

    expect(first.properties.loading).toBeUndefined();
  });

  it("finds an image nested in a paragraph", () => {
    const first = image();
    run(paragraph(text(10), first));

    expect(first.properties.fetchpriority).toBe("high");
  });

  it("only touches the first image", () => {
    const second = image();
    run(image(), second);

    expect(second.properties).toStrictEqual({ src: "./01.jpg" });
  });

  it("does not move on to a later image when the first is too far down", () => {
    const second = image();
    run(paragraph(text(PRIORITY_TEXT_LIMIT + 1)), image(), second);

    expect(second.properties.loading).toBeUndefined();
  });

  it("keeps a loading attribute the image already has", () => {
    const first = image({ loading: "lazy" });
    run(first);

    expect(first.properties).toStrictEqual({ src: "./01.jpg", loading: "lazy" });
  });
});
