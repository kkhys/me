import type { Element, Root } from "hast";
import { assert, describe, expect, it } from "vite-plus/test";
import { rehypeSlugWithCustomId } from "#/lib/rehype-slug-with-custom-id";
import { generateBech32m } from "#/utils/hash";

const makeHeading = (level: number, text: string): Element => ({
  type: "element",
  tagName: `h${level}`,
  properties: {},
  children: [{ type: "text", value: text }],
});

const makeTree = (children: Element[]): Root => ({
  type: "root",
  children,
});

const firstElement = (tree: Root): Element => {
  const [child] = tree.children;
  assert(child?.type === "element", "the first child is not an element");
  return child;
};

describe("rehypeSlugWithCustomId", () => {
  it.each([1, 2, 3, 4, 5, 6])("adds ID to h%i heading", (level) => {
    const text = `Heading level ${level}`;
    const tree = makeTree([makeHeading(level, text)]);

    rehypeSlugWithCustomId()(tree);

    const heading = firstElement(tree);

    expect(heading.properties.id).toBe(generateBech32m(text, "h"));
  });

  it("generates ID matching generateBech32m output", () => {
    const text = "Test Heading";
    const tree = makeTree([makeHeading(2, text)]);

    rehypeSlugWithCustomId()(tree);

    const heading = firstElement(tree);

    expect(heading.properties.id).toBe(generateBech32m(text, "h"));
  });

  it("concatenates only text nodes (ignores non-text children)", () => {
    const tree = makeTree([
      {
        type: "element",
        tagName: "h2",
        properties: {},
        children: [
          { type: "text", value: "Hello " },
          {
            type: "element",
            tagName: "code",
            properties: {},
            children: [{ type: "text", value: "world" }],
          },
          { type: "text", value: " end" },
        ],
      },
    ]);

    rehypeSlugWithCustomId()(tree);

    const heading = firstElement(tree);

    // Only direct text children are concatenated: "Hello " + " end"
    expect(heading.properties.id).toBe(generateBech32m("Hello  end", "h"));
  });

  it("preserves existing properties", () => {
    const tree = makeTree([
      {
        type: "element",
        tagName: "h2",
        properties: { className: ["title"] },
        children: [{ type: "text", value: "Test" }],
      },
    ]);

    rehypeSlugWithCustomId()(tree);

    const heading = firstElement(tree);

    expect(heading.properties.className).toStrictEqual(["title"]);
    expect(heading.properties.id).toBeDefined();
  });

  it("handles heading without properties (falsy properties)", () => {
    const tree = makeTree([
      {
        type: "element",
        tagName: "h2",
        // @ts-expect-error -- testing falsy properties
        properties: undefined,
        children: [{ type: "text", value: "No Props" }],
      },
    ]);

    rehypeSlugWithCustomId()(tree);

    const heading = firstElement(tree);

    expect(heading.properties.id).toBe(generateBech32m("No Props", "h"));
  });
});
