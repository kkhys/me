import { describe, expect, it } from "vite-plus/test";
import { noteImageAlt } from "#/features/notes/utils/image-alt";

describe("noteImageAlt", () => {
  const alts = [
    { file: "01.jpg", alt: "干し芋の袋" },
    { file: "02.png", alt: "" },
  ];

  it("returns the alt recorded for the file", () => {
    expect(noteImageAlt("01.jpg", 0, alts)).toBe("干し芋の袋");
  });

  it("keeps an explicitly empty alt", () => {
    expect(noteImageAlt("02.png", 1, alts)).toBe("");
  });

  it("falls back to a numbered label for a file without an entry", () => {
    expect(noteImageAlt("03.jpg", 2, alts)).toBe("Image 3");
  });

  it("falls back when the note has no images frontmatter", () => {
    expect(noteImageAlt("01.jpg", 0, undefined)).toBe("Image 1");
  });
});
