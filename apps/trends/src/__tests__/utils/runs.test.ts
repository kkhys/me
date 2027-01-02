import { describe, expect, it } from "vite-plus/test";

import { adjacentRuns, formatGeneratedAt, formatRunDate, sortRunsByDateDesc } from "#/utils/runs";

describe("sortRunsByDateDesc", () => {
  it("sorts newest first", () => {
    const runs = [{ id: "2026-08-08" }, { id: "2026-08-10" }, { id: "2026-08-09" }];

    expect(sortRunsByDateDesc(runs).map((run) => run.id)).toStrictEqual([
      "2026-08-10",
      "2026-08-09",
      "2026-08-08",
    ]);
  });

  it("does not mutate the input", () => {
    const runs = [{ id: "2026-08-08" }, { id: "2026-08-10" }];
    sortRunsByDateDesc(runs);

    expect(runs.map((run) => run.id)).toStrictEqual(["2026-08-08", "2026-08-10"]);
  });

  it("sorts across month and year boundaries", () => {
    const runs = [{ id: "2025-12-31" }, { id: "2026-01-01" }, { id: "2026-02-01" }];

    expect(sortRunsByDateDesc(runs).map((run) => run.id)).toStrictEqual([
      "2026-02-01",
      "2026-01-01",
      "2025-12-31",
    ]);
  });
});

describe("formatRunDate", () => {
  it("converts hyphens to the site-wide dot format", () => {
    expect(formatRunDate("2026-08-10")).toBe("2026.08.10");
  });
});

describe("formatGeneratedAt", () => {
  it("keeps date and minutes, drops seconds and offset", () => {
    expect(formatGeneratedAt("2026-08-10T07:30:46+09:00")).toBe("2026.08.10 07:30");
  });
});

describe("adjacentRuns", () => {
  const ids = ["2026-08-10", "2026-08-09", "2026-08-08"];

  it("returns prev only for the newest run", () => {
    expect(adjacentRuns(ids, "2026-08-10")).toStrictEqual({
      prev: "2026-08-09",
      next: undefined,
    });
  });

  it("returns both neighbors for a middle run", () => {
    expect(adjacentRuns(ids, "2026-08-09")).toStrictEqual({
      prev: "2026-08-08",
      next: "2026-08-10",
    });
  });

  it("returns next only for the oldest run", () => {
    expect(adjacentRuns(ids, "2026-08-08")).toStrictEqual({
      prev: undefined,
      next: "2026-08-09",
    });
  });

  it("returns no neighbors for an unknown id", () => {
    expect(adjacentRuns(ids, "2026-01-01")).toStrictEqual({
      prev: undefined,
      next: undefined,
    });
  });
});
