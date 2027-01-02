import { describe, expect, it } from "vite-plus/test";
import { buildSearchOptions } from "#/features/search/utils/query";

describe("buildSearchOptions", () => {
  it("keeps to posts of any category when none is selected", () => {
    const all = { filters: { category: { any: ["Tech", "Life", "Object", "DIY"] } } };

    expect(buildSearchOptions(undefined)).toStrictEqual(all);
    expect(buildSearchOptions("")).toStrictEqual(all);
  });

  it("asks an English page's search for English posts only", () => {
    expect(buildSearchOptions("Tech", { english: true })).toStrictEqual({
      filters: { category: "Tech", language: "en" },
    });
    expect(buildSearchOptions(undefined, { english: true }).filters).toMatchObject({
      language: "en",
    });
  });

  it("filters by the selected category", () => {
    expect(buildSearchOptions("Tech")).toStrictEqual({ filters: { category: "Tech" } });
  });
});
