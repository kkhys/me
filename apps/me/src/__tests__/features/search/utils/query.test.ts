import { describe, expect, it } from "vite-plus/test";
import { buildSearchOptions } from "#/features/search/utils/query";

describe("buildSearchOptions", () => {
  it("keeps to posts of any category when none is selected", () => {
    const all = { filters: { category: { any: ["Tech", "Life", "Object", "DIY"] } } };
    expect(buildSearchOptions(undefined)).toEqual(all);
    expect(buildSearchOptions("")).toEqual(all);
  });

  it("filters by the selected category", () => {
    expect(buildSearchOptions("Tech")).toEqual({ filters: { category: "Tech" } });
  });
});
