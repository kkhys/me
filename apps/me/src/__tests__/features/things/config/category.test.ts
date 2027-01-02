import { describe, expect, it } from "vite-plus/test";
import { thingCategories, thingCategorySlugs } from "#/features/things/config/category";

describe("thingCategories", () => {
  it("has a unique slug and label for every category", () => {
    const slugs = thingCategories.map(({ slug }) => slug);
    const labels = thingCategories.map(({ label }) => label);

    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(labels).size).toBe(labels.length);
  });

  // The empty string is the "all" filter on the things page.
  it("never uses an empty slug", () => {
    expect.hasAssertions();

    for (const { slug } of thingCategories) {
      expect(slug).not.toBe("");
    }
  });
});

describe("thingCategorySlugs", () => {
  it("lists the slugs in display order for the content schema", () => {
    expect(thingCategorySlugs).toStrictEqual(thingCategories.map(({ slug }) => slug));
  });
});
