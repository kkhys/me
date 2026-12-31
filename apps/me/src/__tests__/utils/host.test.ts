import { describe, expect, it } from "vite-plus/test";
import { hostOf } from "#/utils/host";

describe("hostOf", () => {
  it("drops the scheme and the path", () => {
    expect(hostOf("https://trends.kkhys.me")).toBe("trends.kkhys.me");
    expect(hostOf("https://zenn.dev/kkhys")).toBe("zenn.dev");
  });
});
