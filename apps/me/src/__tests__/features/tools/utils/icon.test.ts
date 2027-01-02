import { describe, expect, it } from "vite-plus/test";
import { byFileName, pickIcon } from "#/features/tools/utils/icon";

describe("byFileName", () => {
  it("keys each module by its file name without the extension", () => {
    const icons = byFileName({
      "../features/tools/icons/brand/git.svg": { default: "git" },
      "../features/tools/icons/app/google-chrome.png": { default: "chrome" },
    });

    expect([...icons]).toStrictEqual([
      ["git", "git"],
      ["google-chrome", "chrome"],
    ]);
  });
});

describe("pickIcon", () => {
  const icons = new Map([["git", "git mark"]]);
  const glyphs = new Map([["cli", "terminal glyph"]]);

  it("returns the tool's own mark when it names one", () => {
    expect(pickIcon({ name: "Git", icon: "git", category: "cli" }, icons, glyphs)).toBe("git mark");
  });

  it("falls back to the category's glyph for a tool without a mark", () => {
    expect(pickIcon({ name: "fzf", category: "cli" }, icons, glyphs)).toBe("terminal glyph");
  });

  it("throws for an icon name that matches no file, instead of falling back", () => {
    expect(() => pickIcon({ name: "Gti", icon: "gti", category: "cli" }, icons, glyphs)).toThrow(
      "icons/brand/gti.svg",
    );
  });

  it("throws for a category without a glyph", () => {
    expect(() => pickIcon({ name: "Orca", category: "agent" }, icons, glyphs)).toThrow(
      "icons/category/agent.svg",
    );
  });
});
