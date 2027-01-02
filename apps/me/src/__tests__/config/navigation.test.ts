import { describe, expect, it } from "vite-plus/test";
import { locales } from "#/config/i18n";
import { languageHref, navItems, navItemsByLocale, siteNameHrefs } from "#/config/navigation";
import type { NavItem } from "#/config/navigation";

describe("navItems", () => {
  it("has a unique label and href for every item", () => {
    const labels = navItems.map((item) => item.label);
    const hrefs = navItems.map((item) => item.href);

    expect(new Set(labels).size).toBe(labels.length);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  // The nav components render every item as a same-tab link with an active
  // state; an off-site href would ship without target/rel.
  it("lists only in-site paths", () => {
    expect.hasAssertions();

    for (const { href } of navItems) {
      expect(href.startsWith("/")).toBe(true);
      expect(href.startsWith("//")).toBe(false);
    }
  });
});

describe("navItemsByLocale", () => {
  it("holds the full list in Japanese", () => {
    expect(navItemsByLocale.ja).toBe(navItems);
  });

  it("lists the same pages in English, each under /en", () => {
    expect(navItemsByLocale.en.map(({ label }) => label)).toStrictEqual(
      navItems.map(({ label }) => label),
    );
    expect(navItemsByLocale.en.find(({ label }) => label === "Blog")?.href).toBe("/en/blog");
  });

  // A page without an English version is named as Japanese, so the link says
  // what language it leads to.
  it("keeps English visitors under /en, or says the page is in another language", () => {
    const items: readonly NavItem[] = navItemsByLocale.en;
    const elsewhere = items.filter(({ href }) => !href.startsWith("/en/"));

    expect(elsewhere.map(({ hreflang }) => hreflang)).toStrictEqual(elsewhere.map(() => "ja"));
  });
});

describe("siteNameHrefs", () => {
  it("leads to an in-site path in every language", () => {
    expect.hasAssertions();

    for (const locale of locales) {
      expect(siteNameHrefs[locale].startsWith("/")).toBe(true);
    }

    expect(siteNameHrefs.en.startsWith("/en/")).toBe(true);
  });
});

describe("languageHref", () => {
  it("leads to the same page in the other language when it is translated", () => {
    expect(languageHref("/about", "en", true)).toBe("/en/about");
    expect(languageHref("/en/blog/posts/b19rznx", "ja", true)).toBe("/blog/posts/b19rznx");
  });

  it("leads to the other language's front page when the page is not translated", () => {
    expect(languageHref("/notes", "en", false)).toBe(siteNameHrefs.en);
    expect(languageHref("/en/404", "ja", false)).toBe(siteNameHrefs.ja);
  });

  it("stays on the page for its own language, translated or not", () => {
    expect(languageHref("/notes", "ja", false)).toBe("/notes");
    expect(languageHref("/en/about", "en", true)).toBe("/en/about");
  });
});
