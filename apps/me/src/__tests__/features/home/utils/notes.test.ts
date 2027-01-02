import { describe, expect, it } from "vite-plus/test";
import { excerpts, noteExcerpt, ownNotes } from "#/features/home/utils/notes";

const note = (
  body: string | undefined,
  isBot = false,
): { body: string | undefined; data: { isBot: boolean } } => ({ body, data: { isBot } });

describe("noteExcerpt", () => {
  it("joins the lines and drops addresses", () => {
    expect(noteExcerpt("一行目\n\n二行目 https://example.com/a?b=1\n三行目")).toBe(
      "一行目 二行目 三行目",
    );
  });

  it("is empty for a note that is only a link, or has no body", () => {
    expect(noteExcerpt("https://example.com")).toBe("");
    expect(noteExcerpt(undefined)).toBe("");
  });
});

describe("ownNotes", () => {
  it("drops the entries the loader adds", () => {
    const own = note("a");

    expect(ownNotes([note("bot", true), own])).toStrictEqual([own]);
  });
});

describe("excerpts", () => {
  it("keeps the order, skips notes with nothing to show, and stops at the count", () => {
    const notes = [note("https://example.com"), note("first"), note("second\nline"), note("third")];

    expect(excerpts(notes, 2).map(({ text }) => text)).toStrictEqual(["first", "second line"]);
    expect(excerpts(notes, 2)[0]?.note).toBe(notes[1]);
  });
});
