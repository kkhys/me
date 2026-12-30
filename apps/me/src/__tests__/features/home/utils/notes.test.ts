import { describe, expect, it } from "vitest";
import { noteExcerpt, ownNotes, pickNotes } from "#/features/home/utils/notes";

const note = (body: string | undefined, data: { isBot?: boolean; comment?: string } = {}) => ({
  body,
  data: { isBot: false, ...data },
});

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
  it("drops bot entries and replies", () => {
    const own = note("a");
    expect(
      ownNotes([note("bot", { isBot: true }), own, note("reply", { comment: "01x" })]),
    ).toEqual([own]);
  });
});

describe("pickNotes", () => {
  it("keeps the order and skips notes with nothing to show", () => {
    const notes = [
      note("https://example.com"),
      note("first"),
      note("bot", { isBot: true }),
      note("second"),
      note("third"),
    ];
    expect(pickNotes(notes, 2).map(({ body }) => body)).toEqual(["first", "second"]);
  });
});
