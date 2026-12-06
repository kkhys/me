import { describe, expect, test } from "vitest";
import { resolveMemoContentBase } from "#/features/memo/config/content-path";

describe("resolveMemoContentBase", () => {
  test("uses the fixture tree when fixtures are requested", () => {
    expect(resolveMemoContentBase(true)).toBe("./src/__fixtures__/memo/content");
  });

  test("uses the memo-content submodule otherwise", () => {
    expect(resolveMemoContentBase(false)).toBe("./memo-content");
  });
});
