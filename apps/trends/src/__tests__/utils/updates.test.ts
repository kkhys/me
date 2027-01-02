import { describe, expect, it } from "vite-plus/test";

import { splitProducts } from "#/utils/updates";

interface Product {
  label: string;
  status: "ok" | "error" | "skipped";
  items: { url: string }[];
}

const product = (label: string, status: Product["status"], items: number): Product => ({
  label,
  status,
  items: Array.from({ length: items }, (_, i) => ({ url: `https://${label}/${i}` })),
});

describe("splitProducts", () => {
  it("renders products with rows as cards", () => {
    const { active, quiet } = splitProducts([product("Claude", "ok", 2)]);

    expect(active.map((entry) => entry.label)).toStrictEqual(["Claude"]);
    expect(quiet).toStrictEqual([]);
  });

  it("collects quiet products by label, in order", () => {
    const { active, quiet } = splitProducts([
      product("Claude", "ok", 1),
      product("Devin", "ok", 0),
      product("Slack", "ok", 0),
    ]);

    expect(active.map((entry) => entry.label)).toStrictEqual(["Claude"]);
    expect(quiet).toStrictEqual(["Devin", "Slack"]);
  });

  it("keeps a failed product visible even without rows", () => {
    const { active, quiet } = splitProducts([product("Orca", "error", 0)]);

    expect(active.map((entry) => entry.label)).toStrictEqual(["Orca"]);
    expect(quiet).toStrictEqual([]);
  });

  it("handles an empty list", () => {
    expect(splitProducts([])).toStrictEqual({ active: [], quiet: [] });
  });
});
