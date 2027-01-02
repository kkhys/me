import { describe, expect, it } from "vite-plus/test";
import { resolveNoteContentBase } from "#/features/notes/config/content-path";

describe("resolveNoteContentBase", () => {
  it("uses the fixture tree when fixtures are requested", () => {
    expect(resolveNoteContentBase(true)).toBe("./src/__fixtures__/notes/content");
  });

  it("uses the notes-content submodule otherwise", () => {
    expect(resolveNoteContentBase(false)).toBe("./notes-content");
  });
});
