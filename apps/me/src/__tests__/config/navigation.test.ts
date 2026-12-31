import { describe, expect, it } from "vite-plus/test";
import { navItems } from "#/config/navigation";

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
