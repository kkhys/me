import { describe, expect, it } from "vite-plus/test";
import { splitSourceRefs } from "#/utils/source-refs";

describe("splitSourceRefs", () => {
  it("returns plain text untouched", () => {
    expect(splitSourceRefs("逸脱なし。")).toStrictEqual([{ kind: "text", text: "逸脱なし。" }]);
  });

  it("splits path:line references out of prose", () => {
    expect(
      splitSourceRefs(
        "opacity に落とすもの: packages/ui/src/site-header.astro:68、apps/me/src/features/notes/components/avatar.astro:25",
      ),
    ).toStrictEqual([
      { kind: "text", text: "opacity に落とすもの: " },
      { kind: "ref", path: "packages/ui/src/site-header.astro", line: 68 },
      { kind: "text", text: "、" },
      { kind: "ref", path: "apps/me/src/features/notes/components/avatar.astro", line: 25 },
    ]);
  });

  it("handles dynamic route file names and trailing punctuation", () => {
    expect(splitSourceRefs("残る(apps/lgtm/src/pages/[...page].astro:149)。")).toStrictEqual([
      { kind: "text", text: "残る(" },
      { kind: "ref", path: "apps/lgtm/src/pages/[...page].astro", line: 149 },
      { kind: "text", text: ")。" },
    ]);
  });

  it("returns an empty list for an empty string", () => {
    expect(splitSourceRefs("")).toStrictEqual([]);
  });
});
