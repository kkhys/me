import { parseHTML } from "linkedom";
import { describe, expect, it } from "vite-plus/test";
import { budouxProcess, getBudouxParser, restoreAutospace } from "../budoux";

describe("getBudouxParser", () => {
  it("returns a parser instance", () => {
    const parser = getBudouxParser();

    expect(parser).toHaveProperty("translateHTMLString", expect.any(Function));
  });

  it("returns the same instance on subsequent calls (cached)", () => {
    const parser1 = getBudouxParser();
    const parser2 = getBudouxParser();

    expect(parser1).toBe(parser2);
  });
});

describe("budouxProcess", () => {
  it("inserts <wbr> into Japanese text", () => {
    const result = budouxProcess("今日はいい天気ですね");

    expect(result).toContain("<wbr>");
  });

  it("preserves HTML tags", () => {
    const result = budouxProcess("<p>テスト文章</p>");

    expect(result).toContain("<p>");
    expect(result).toContain("</p>");
  });
});

const restore = (html: string): string => {
  const { document } = parseHTML(`<!doctype html><html><body>${html}</body></html>`);
  restoreAutospace(document.body);
  return document.body.innerHTML;
};

const gap = (char: string): string => `<span class="budoux-autospace">${char}</span>`;

describe("restoreAutospace", () => {
  it("marks the character before a break between Japanese and Latin text", () => {
    expect(restore("あれば<wbr>hi")).toBe(`あれ${gap("ば")}<wbr>hi`);
    expect(restore("me<wbr>まで")).toBe(`m${gap("e")}<wbr>まで`);
    expect(restore("サーバー<wbr>API")).toBe(`サーバ${gap("ー")}<wbr>API`);
  });

  it("treats digits like letters", () => {
    expect(restore("全<wbr>8個")).toBe(`${gap("全")}<wbr>8個`);
    expect(restore("2026<wbr>年")).toBe(`202${gap("6")}<wbr>年`);
  });

  it("looks across inline element boundaries", () => {
    expect(restore('<a href="/x">me</a><wbr>まで')).toBe(`<a href="/x">m${gap("e")}</a><wbr>まで`);
    expect(restore("あれば<wbr><code>hi</code>")).toBe(`あれ${gap("ば")}<wbr><code>hi</code>`);
  });

  it("leaves breaks that get no autospace untouched", () => {
    expect.assertions(7);

    for (const html of [
      "今日は<wbr>いい天気",
      "GitHub<wbr>Actions",
      "あれば <wbr>hi",
      "です。<wbr>API",
      "全<wbr>８個",
      "あれば<wbr><wbr>hi",
      "<wbr>hi",
    ]) {
      expect(restore(html)).toBe(html);
    }
  });

  it("keeps a supplementary-plane ideograph whole", () => {
    expect(restore("𠮷<wbr>A")).toBe(`${gap("𠮷")}<wbr>A`);
  });

  it("does not mark the same break twice", () => {
    const once = restore("あれば<wbr>hi");

    expect(restore(once)).toBe(once);
  });
});

describe("budouxProcess autospace", () => {
  it("restores the gap at a phrase boundary next to Latin text", () => {
    const result = budouxProcess("<p>何かあればhi@kkhys.meまでご連絡ください。</p>");

    expect(result).toContain('<span class="budoux-autospace">ば</span><wbr>hi@kkhys.me');

    const { document } = parseHTML(`<!doctype html><html><body>${result}</body></html>`);

    expect(document.body.textContent).toBe("何かあればhi@kkhys.meまでご連絡ください。");
  });

  it("returns pure Japanese output without the extra pass changing it", () => {
    const result = budouxProcess("<p>今日はいい天気ですね</p>");

    expect(result).not.toContain("budoux-autospace");
    expect(result).toBe(getBudouxParser().translateHTMLString("<p>今日はいい天気ですね</p>"));
  });
});
