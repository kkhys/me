import type { Element, Root } from "hast";
import { assert, describe, expect, it, vi } from "vite-plus/test";

const lightSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect fill="#fff" width="200" height="100"/></svg>';
const darkSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect fill="#000" width="200" height="100"/></svg>';

const elementAt = (parent: Element | Root, index: number): Element => {
  const child = parent.children[index];
  assert(child?.type === "element", `child ${index} is not an element`);
  return child;
};

const makeMermaidTree = (source: string): Root => ({
  type: "root",
  children: [
    {
      type: "element",
      tagName: "pre",
      properties: {},
      children: [
        {
          type: "element",
          tagName: "code",
          properties: { className: ["language-mermaid"] },
          children: [{ type: "text", value: source }],
        },
      ],
    },
  ],
});

vi.mock("node:fs", () => ({
  readFileSync: vi.fn<(filePath: string) => string>((filePath: string) => {
    if (filePath.endsWith("-light.svg")) {
      return lightSvg;
    }
    if (filePath.endsWith("-dark.svg")) {
      return darkSvg;
    }
    throw new Error(`File not found: ${filePath}`);
  }),
}));

describe("rehypeMermaidCached", () => {
  it("converts language-mermaid code block to <picture> element", async () => {
    const rehypeMermaidCached = (await import("#/lib/rehype-mermaid-cached")).default;
    const source = "graph TD; A-->B;";
    const tree = makeMermaidTree(source);

    rehypeMermaidCached()(tree);

    const picture = elementAt(tree, 0);
    expect(picture.tagName).toBe("picture");
  });

  it("creates <source> with dark media query and <img> with light src", async () => {
    const rehypeMermaidCached = (await import("#/lib/rehype-mermaid-cached")).default;
    const source = "graph TD; A-->B;";
    const tree = makeMermaidTree(source);

    rehypeMermaidCached()(tree);

    const picture = elementAt(tree, 0);
    const sourceEl = elementAt(picture, 0);
    const imgEl = elementAt(picture, 1);

    expect(sourceEl.tagName).toBe("source");
    expect(sourceEl.properties.media).toBe("(prefers-color-scheme: dark)");
    expect(imgEl.tagName).toBe("img");
  });

  it("extracts width and height from SVG", async () => {
    const rehypeMermaidCached = (await import("#/lib/rehype-mermaid-cached")).default;
    const source = "graph TD; A-->B;";
    const tree = makeMermaidTree(source);

    rehypeMermaidCached()(tree);

    const picture = elementAt(tree, 0);
    const imgEl = elementAt(picture, 1);

    expect(imgEl.properties.width).toBe("200");
    expect(imgEl.properties.height).toBe("100");
  });

  it("throws error when cache files are not found", async () => {
    const { readFileSync } = await import("node:fs");
    const mockedReadFileSync = vi.mocked(readFileSync);
    mockedReadFileSync.mockImplementationOnce(() => {
      throw new Error("ENOENT");
    });

    const rehypeMermaidCached = (await import("#/lib/rehype-mermaid-cached")).default;
    const source = "graph TD; X-->Y;";
    const tree = makeMermaidTree(source);

    expect(() => {
      rehypeMermaidCached()(tree);
    }).toThrow("Mermaid cache not found");
  });

  it("skips non-mermaid code blocks", async () => {
    const rehypeMermaidCached = (await import("#/lib/rehype-mermaid-cached")).default;
    const tree: Root = {
      type: "root",
      children: [
        {
          type: "element",
          tagName: "pre",
          properties: {},
          children: [
            {
              type: "element",
              tagName: "code",
              properties: { className: ["language-javascript"] },
              children: [{ type: "text", value: "console.log('hi')" }],
            },
          ],
        },
      ],
    };

    rehypeMermaidCached()(tree);

    const pre = elementAt(tree, 0);
    expect(pre.tagName).toBe("pre");
  });

  it("skips empty source", async () => {
    const rehypeMermaidCached = (await import("#/lib/rehype-mermaid-cached")).default;
    const tree = makeMermaidTree("   ");

    rehypeMermaidCached()(tree);

    const pre = elementAt(tree, 0);
    expect(pre.tagName).toBe("pre");
  });

  it("handles SVGs without width/height attributes", async () => {
    const { readFileSync } = await import("node:fs");
    const mockedReadFileSync = vi.mocked(readFileSync);
    mockedReadFileSync.mockImplementation(
      () =>
        // Return SVG without width/height
        '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>',
    );

    vi.resetModules();
    const rehypeMermaidCached = (await import("#/lib/rehype-mermaid-cached")).default;
    const source = "graph TD; NoDims;";
    const tree = makeMermaidTree(source);

    rehypeMermaidCached()(tree);

    const picture = elementAt(tree, 0);
    const imgEl = elementAt(picture, 1);
    expect(imgEl.properties.width).toBeUndefined();
    expect(imgEl.properties.height).toBeUndefined();
  });

  it("skips <pre> without <code> child", async () => {
    const rehypeMermaidCached = (await import("#/lib/rehype-mermaid-cached")).default;
    const tree: Root = {
      type: "root",
      children: [
        {
          type: "element",
          tagName: "pre",
          properties: {},
          children: [{ type: "text", value: "just text" }],
        },
      ],
    };

    rehypeMermaidCached()(tree);

    const pre = elementAt(tree, 0);
    expect(pre.tagName).toBe("pre");
  });
});
