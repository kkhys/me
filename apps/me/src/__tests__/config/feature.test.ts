import { describe, expect, it } from "vite-plus/test";
import { getFeatures } from "#/config/feature";

describe("getFeatures", () => {
  it("turns unreleased features on in development", () => {
    expect(getFeatures(true).things).toBe(true);
    expect(getFeatures(true).english).toBe(true);
  });

  it("keeps unreleased features out of a build", () => {
    expect(getFeatures(false).things).toBe(false);
    expect(getFeatures(false).english).toBe(false);
  });
});
