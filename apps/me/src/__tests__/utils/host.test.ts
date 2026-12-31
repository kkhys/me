import { describe, expect, it } from "vitest";
import { hostOf } from "#/utils/host";

describe("hostOf", () => {
  it("drops the scheme and the path", () => {
    expect(hostOf("https://trends.kkhys.me")).toBe("trends.kkhys.me");
    expect(hostOf("https://zenn.dev/kkhys")).toBe("zenn.dev");
  });
});
