import { describe, expect, it } from "vite-plus/test";
import { englishStatus } from "#/features/search/utils/status";

const { formatStatus, errorStatus } = englishStatus;

describe("englishStatus", () => {
  it("says so when nothing matches", () => {
    expect(formatStatus({ query: "astro", total: 0, shown: 0, failed: 0 })).toBe(
      "No posts match “astro”",
    );
  });

  it("counts the results, one or many", () => {
    expect(formatStatus({ query: "q", total: 1, shown: 1, failed: 0 })).toBe("1 result");
    expect(formatStatus({ query: "q", total: 7, shown: 7, failed: 0 })).toBe("7 results");
  });

  it("says how many are on screen while more remain", () => {
    expect(formatStatus({ query: "q", total: 25, shown: 10, failed: 0 })).toBe(
      "Showing 10 of 25 results",
    );
  });

  it("adds the results that could not be loaded", () => {
    expect(formatStatus({ query: "q", total: 25, shown: 9, failed: 1 })).toBe(
      "Showing 9 of 25 results (1 could not be loaded)",
    );
  });

  it("advises a reload for a failed load and not for a failed render", () => {
    expect(errorStatus.reload).toMatch(/Reload the page/u);
    expect(errorStatus.render).not.toMatch(/Reload/u);
  });
});
