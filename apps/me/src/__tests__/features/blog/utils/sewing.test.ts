import { describe, expect, it } from "vitest";
import { sewingSections } from "#/features/blog/config/sewing";
import { groupSewingEntries } from "#/features/blog/utils/sewing";

const sections = [
  { title: "First", ids: ["b", "a"] },
  { title: "Second", ids: ["c"] },
];
const entriesOf = (...ids: string[]) => ids.map((id) => ({ id }));

describe("groupSewingEntries", () => {
  it("follows the configured order, not the order of the entries", () => {
    expect(groupSewingEntries(entriesOf("a", "b", "c"), sections)).toEqual([
      { title: "First", entries: entriesOf("b", "a") },
      { title: "Second", entries: entriesOf("c") },
    ]);
  });

  it("collects entries no section lists in a last section", () => {
    expect(groupSewingEntries(entriesOf("x", "a", "y"), sections)).toEqual([
      { title: "First", entries: entriesOf("a") },
      { title: "そのほか", entries: entriesOf("x", "y") },
    ]);
  });

  it("skips ids without an entry and sections left empty", () => {
    expect(groupSewingEntries(entriesOf("c"), sections)).toEqual([
      { title: "Second", entries: entriesOf("c") },
    ]);
    expect(groupSewingEntries([], sections)).toEqual([]);
  });
});

describe("sewingSections", () => {
  it("lists every post once", () => {
    const ids = sewingSections.flatMap<string>((section) => section.ids);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
