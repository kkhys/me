import { describe, expect, test } from "vite-plus/test";
import { noteMarkdownProcessor } from "#/features/notes/lib/markdown";

const render = async (content: string) => {
  const renderer = await noteMarkdownProcessor.createRenderer({ syntaxHighlight: false });
  return (await renderer.render(content)).code;
};

describe("noteMarkdownProcessor", () => {
  test("opens an external link in a new tab", async () => {
    const html = await render("https://example.com/foo");
    expect(html).toContain('target="_blank"');
    expect(html).toContain('class="external-link"');
  });

  test("keeps a link to this site in the same tab", async () => {
    const html = await render("https://kkhys.me/blog/posts/abc123");
    expect(html).toContain('href="https://kkhys.me/blog/posts/abc123"');
    expect(html).not.toContain("_blank");
    expect(html).not.toContain("新しいタブ");
  });
});
