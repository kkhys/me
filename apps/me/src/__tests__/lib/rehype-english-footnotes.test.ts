import { fromHtml } from "hast-util-from-html";
import { toHtml } from "hast-util-to-html";
import { describe, expect, it } from "vite-plus/test";
import { isEnglishFile, rehypeEnglishFootnotes } from "#/lib/rehype-english-footnotes";

const backref = '<a href="#fnref-1" data-footnote-backref aria-label="戻る">↩</a>';

const process = (path: string | undefined): string => {
  const tree = fromHtml(`<p>Text ${backref}</p><a href="/" aria-label="戻る">other</a>`, {
    fragment: true,
  });
  rehypeEnglishFootnotes()(tree, { path });
  return toHtml(tree);
};

describe("isEnglishFile", () => {
  it("knows a translation and a page under an en directory", () => {
    expect(isEnglishFile("/repo/me-content/blog/2020-05-18/index.en.mdx")).toBe(true);
    expect(isEnglishFile("/repo/src/content/pages/en/about.mdx")).toBe(true);
  });

  it("leaves every other file Japanese", () => {
    expect(isEnglishFile("/repo/me-content/blog/2020-05-18/index.mdx")).toBe(false);
    expect(isEnglishFile("/repo/src/content/pages/about.mdx")).toBe(false);
    expect(isEnglishFile("/repo/en/blog/2020-05-18/index.mdx")).toBe(false);
    expect(isEnglishFile(undefined)).toBe(false);
  });
});

describe("rehypeEnglishFootnotes", () => {
  it("labels the back link of an English file in English", () => {
    const html = process("/repo/me-content/blog/2020-05-18/index.en.mdx");

    expect(html).toContain('data-footnote-backref="" aria-label="Back to the text"');
  });

  it("touches nothing but the back link", () => {
    const html = process("/repo/me-content/blog/2020-05-18/index.en.mdx");

    expect(html).toContain('<a href="/" aria-label="戻る">other</a>');
  });

  it("leaves a Japanese file as it is", () => {
    expect(process("/repo/me-content/blog/2020-05-18/index.mdx")).toContain(backref.slice(0, 20));
    expect(process("/repo/me-content/blog/2020-05-18/index.mdx")).toContain('aria-label="戻る">↩');
  });
});
