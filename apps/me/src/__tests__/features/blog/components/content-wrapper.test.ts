import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { MERMAID_BLOCK_TAG } from "#/lib/rehype-mermaid-cached";

const wrapper = readFileSync(
  resolve(import.meta.dirname, "../../../../features/blog/components/content-wrapper.astro"),
  "utf8",
);

describe("content-wrapper", () => {
  // An element without a mapping renders bare: the diagram would lose its frame.
  it("frames the element the Mermaid plugin emits", () => {
    expect(wrapper).toContain(`"${MERMAID_BLOCK_TAG}": MermaidBlock`);
  });
});
