import { describe, expect, it } from "vite-plus/test";
import { countNoteChars, isNoteSummary, jsonField, toCreatedAt } from "../note-format";
import type { NoteSummary } from "../note-format";

describe("countNoteChars", () => {
  it("counts plain text length", () => {
    expect(countNoteChars("こんにちは")).toBe(5);
  });

  it("excludes markdown syntax", () => {
    expect(countNoteChars("[abc](https://example.com)")).toBe(3);
    expect(countNoteChars("**bold** and _em_")).toBe(11);
  });
});

describe("toCreatedAt", () => {
  it("returns undefined for an empty value", () => {
    expect(toCreatedAt("")).toBeUndefined();
  });

  it("appends seconds to a minute-precision datetime-local value", () => {
    expect(toCreatedAt("2026-08-08T12:34")).toBe("2026-08-08 12:34:00");
  });

  it("keeps seconds when the value already has them", () => {
    expect(toCreatedAt("2026-08-08T12:34:56")).toBe("2026-08-08 12:34:56");
  });
});

describe("isNoteSummary", () => {
  const note: NoteSummary = {
    dirName: "20260704_123456",
    id: "01kw9kgfn8zsvt3dftz9kemfv9",
    createdAt: "2026-07-04 12:34:56",
    body: "Hello, world.",
    isDraft: false,
    images: ["01.jpg", "02.png"],
  };

  it("accepts a note without the optional fields", () => {
    expect(isNoteSummary(note)).toBe(true);
  });

  it("accepts a note with every optional field", () => {
    expect(
      isNoteSummary({
        ...note,
        tag: "boxing",
        comment: "01kw9kgfn8zsvt3dftz9kemfv8",
        quote: "01kw9kgfn8zsvt3dftz9kemfv7",
      }),
    ).toBe(true);
  });

  it("accepts an optional field set to undefined", () => {
    expect(isNoteSummary({ ...note, tag: undefined })).toBe(true);
  });

  it.each([undefined, null, "note", 1, true])("rejects %j, which is not an object", (value) => {
    expect(isNoteSummary(value)).toBe(false);
  });

  it("rejects an array", () => {
    expect(isNoteSummary([note])).toBe(false);
  });

  it.each(["dirName", "id", "createdAt", "body", "isDraft", "images"] as const)(
    "rejects a note without %s",
    (field) => {
      const { [field]: _omitted, ...rest } = note;

      expect(isNoteSummary(rest)).toBe(false);
    },
  );

  it.each([
    ["dirName", 20_260_704],
    ["id", null],
    ["createdAt", 0],
    ["body", ["Hello"]],
    ["tag", 1],
    ["tag", null],
    ["comment", false],
    ["quote", {}],
    ["isDraft", "false"],
    ["images", "01.jpg"],
    ["images", ["01.jpg", 2]],
  ])("rejects a note whose %s is %j", (field, value) => {
    expect(isNoteSummary({ ...note, [field]: value })).toBe(false);
  });
});

describe("jsonField", () => {
  it("reads a key of parsed JSON whatever its value is", () => {
    expect(jsonField({ deploy: true }, "deploy")).toBe(true);
    expect(jsonField({ error: "nope" }, "error")).toBe("nope");
    expect(jsonField({ notes: null }, "notes")).toBeNull();
  });

  it("is undefined for a key the data does not have", () => {
    expect(jsonField({}, "deploy")).toBeUndefined();
  });

  it.each([null, undefined, "deploy", 1, true])("is undefined when the data is %j", (data) => {
    expect(jsonField(data, "deploy")).toBeUndefined();
  });
});
