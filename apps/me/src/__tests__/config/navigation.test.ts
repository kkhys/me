import { describe, expect, it } from "vitest";
import { locales } from "#/config/i18n";
import { getNavItems, homePaths, navItems } from "#/config/navigation";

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
    for (const { href } of navItems) {
      expect(href.startsWith("/")).toBe(true);
      expect(href.startsWith("//")).toBe(false);
    }
  });
});

describe("getNavItems", () => {
  it("returns the full list in Japanese", () => {
    expect(getNavItems("ja")).toBe(navItems);
  });

  it("keeps English visitors under /en", () => {
    const items = getNavItems("en");
    expect(items.length).toBeGreaterThan(0);
    expect(items.every(({ href }) => href.startsWith("/en/"))).toBe(true);
  });
});

describe("homePaths", () => {
  it("leads to an in-site path in every language", () => {
    for (const locale of locales) {
      expect(homePaths[locale].startsWith("/")).toBe(true);
    }
    expect(homePaths.en.startsWith("/en/")).toBe(true);
  });
});
