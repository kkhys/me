import { describe, expect, it } from "vite-plus/test";
import { noteMarkdownProcessor } from "#/features/notes/lib/markdown";

const render = async (content: string): Promise<string> => {
  const renderer = await noteMarkdownProcessor.createRenderer({ syntaxHighlight: false });
  const { code } = await renderer.render(content);
  return code;
};

describe("noteMarkdownProcessor", () => {
  it("opens an external link in a new tab", async () => {
    const html = await render("https://example.com/foo");

    expect(html).toContain('target="_blank"');
    expect(html).toContain('class="external-link"');
  });

  it("keeps a link to this site in the same tab", async () => {
    const html = await render("https://kkhys.me/blog/posts/abc123");

    expect(html).toContain('href="https://kkhys.me/blog/posts/abc123"');
    expect(html).not.toContain("_blank");
    expect(html).not.toContain("新しいタブ");
  });
});
