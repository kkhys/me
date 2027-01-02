import { describe, expect, it, vi } from "vite-plus/test";

import { getLanguageModel } from "#/features/ask/language-model";

describe("getLanguageModel", () => {
  it("returns the Prompt API when the scope defines it", () => {
    const LanguageModel = { availability: () => "available", create: () => ({}) };

    expect(getLanguageModel({ LanguageModel })).toBe(LanguageModel);
  });

  it("accepts the constructor the browser ships", () => {
    const LanguageModel = Object.assign(vi.fn(), {
      availability: () => Promise.resolve("available" as const),
      create: () => Promise.resolve({}),
    });

    expect(getLanguageModel({ LanguageModel })).toBe(LanguageModel);
  });

  it("returns undefined when the global is missing or incomplete", () => {
    expect(getLanguageModel({})).toBeUndefined();
    expect(
      getLanguageModel({ LanguageModel: { availability: () => "available" } }),
    ).toBeUndefined();
    expect(getLanguageModel({ LanguageModel: "LanguageModel" })).toBeUndefined();
  });
});
