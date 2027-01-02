import { describe, expect, it } from "vite-plus/test";
import { toolCategories, toolCategorySlugs } from "#/features/tools/config/category";

describe("toolCategories", () => {
  it("has a unique slug and label for every category", () => {
    const slugs = toolCategories.map(({ slug }) => slug);
    const labels = toolCategories.map(({ label }) => label);

    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("uses slugs that are valid in an id", () => {
    expect.hasAssertions();

    for (const { slug } of toolCategories) {
      expect(slug).toMatch(/^[a-z][a-z0-9-]*$/u);
    }
  });
});

describe("toolCategorySlugs", () => {
  it("lists the slugs in display order for the content schema", () => {
    expect(toolCategorySlugs).toStrictEqual(toolCategories.map(({ slug }) => slug));
  });
});
