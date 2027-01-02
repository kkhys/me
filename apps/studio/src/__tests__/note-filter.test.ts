import { describe, expect, it } from "vite-plus/test";
import { filterNotes } from "../note-filter";

const notes = [
  { body: "右フックのコンビネーション", createdAt: "2026-06-29 19:55:00", tag: "boxing" },
  { body: "Howも良いけど、Whyの記事を多く書きたい。", createdAt: "2026-06-24 20:35:56" },
  { body: "Astro のビルドを速くしたい", createdAt: "2026-05-01 10:00:00", tag: "dev" },
];

describe("filterNotes", () => {
  it("returns all notes for an empty or whitespace query", () => {
    expect(filterNotes(notes, "")).toStrictEqual(notes);
    expect(filterNotes(notes, "   ")).toStrictEqual(notes);
  });

  it("matches body text case-insensitively", () => {
    expect(filterNotes(notes, "astro")).toStrictEqual([notes[2]]);
    expect(filterNotes(notes, "フック")).toStrictEqual([notes[0]]);
  });

  it("matches by tag", () => {
    expect(filterNotes(notes, "boxing")).toStrictEqual([notes[0]]);
  });

  it("matches by createdAt substring", () => {
    expect(filterNotes(notes, "2026-06")).toStrictEqual([notes[0], notes[1]]);
  });

  it("joins whitespace-separated terms with AND", () => {
    expect(filterNotes(notes, "2026-06 boxing")).toStrictEqual([notes[0]]);
    expect(filterNotes(notes, "astro boxing")).toStrictEqual([]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(filterNotes(notes, "nonexistent")).toStrictEqual([]);
  });
});
