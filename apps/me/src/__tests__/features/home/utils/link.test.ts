import { describe, expect, it } from "vitest";
import { externalRel } from "#/features/home/utils/link";

describe("externalRel", () => {
  it("keeps the referrer for the sister sites", () => {
    expect(externalRel("https://trends.kkhys.me")).toBe("noopener");
    expect(externalRel("https://design.kkhys.me/tokens")).toBe("noopener");
  });

  it("drops it for every other site", () => {
    expect(externalRel("https://github.com/kkhys")).toBe("noreferrer");
    expect(externalRel("https://notkkhys.me")).toBe("noreferrer");
    expect(externalRel("mailto:hi@kkhys.me")).toBe("noreferrer");
  });
});
