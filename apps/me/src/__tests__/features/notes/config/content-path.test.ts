import { describe, expect, test } from "vite-plus/test";
import { resolveNoteContentBase } from "#/features/notes/config/content-path";

describe("resolveNoteContentBase", () => {
  test("uses the fixture tree when fixtures are requested", () => {
    expect(resolveNoteContentBase(true)).toBe("./src/__fixtures__/notes/content");
  });

  test("uses the notes-content submodule otherwise", () => {
    expect(resolveNoteContentBase(false)).toBe("./notes-content");
  });
});
