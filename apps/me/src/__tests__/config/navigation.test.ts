import { describe, expect, it } from "vite-plus/test";
import { locales } from "#/config/i18n";
import { navItems, navItemsByLocale, siteNameHrefs } from "#/config/navigation";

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

  it("keeps English visitors under /en", () => {
    const items = navItemsByLocale.en;

    expect(items.length).toBeGreaterThan(0);
    expect(items.every(({ href }) => href.startsWith("/en/"))).toBe(true);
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
