import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { A11Y_GROUPS, GAPS } from "#/data/accessibility";
import { CONVENTION_GROUPS } from "#/data/conventions";
import type { Evidence } from "#/data/conventions";
import { splitSourceRefs } from "#/utils/source-refs";

const REPO_ROOT = resolve(import.meta.dirname, "../../../..");
const PAGES = resolve(import.meta.dirname, "../pages");

const items = [...CONVENTION_GROUPS, ...A11Y_GROUPS].flatMap((group) => group.items);
const deviations = items.map((item) => item.deviation ?? "");
const pageSources = readdirSync(PAGES)
  .filter((name) => name.endsWith(".astro"))
  .map((name) => readFileSync(join(PAGES, name), "utf8"));
const cited: Evidence[] = [
  ...[...items, ...GAPS].flatMap((entry) => entry.evidence),
  ...[...deviations, ...pageSources]
    .flatMap((text) => splitSourceRefs(text))
    .filter((part) => part.kind === "ref"),
];

const lineOf = ({ path: file, line }: Evidence): string =>
  readFileSync(join(REPO_ROOT, file), "utf8").split("\n")[line - 1]?.trim() ?? "";

/* Keyed by file, without the line numbers: a citation moved to where its
   text went then passes as it is, with no snapshot update. */
const textsByFile = Object.fromEntries(
  [...new Set(cited.map((ref) => ref.path))].map((file) => [
    file,
    cited
      .filter((ref) => ref.path === file)
      .map((ref) => lineOf(ref))
      .toSorted((a, b) => Number(a > b) - Number(a < b)),
  ]),
);

describe("cited source lines", () => {
  it("point at a line that has code on it", () => {
    const empty = cited.filter((ref) => lineOf(ref) === "").map((ref) => `${ref.path}:${ref.line}`);

    expect(empty).toStrictEqual([]);
  });

  it("still say what they said when they were cited", () => {
    expect(
      textsByFile,
      "a cited line changed: move its line number to where the text went, and update the snapshot only for a line whose text was meant to change",
    ).toMatchSnapshot();
  });
});
