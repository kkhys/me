import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vite-plus/test";

// note-images.astro sizes the gallery through :global() selectors that reach
// into BlurImage's markup. Those rules die silently when the package renames a
// class (it once shipped .blur-load-wrapper), so pin every reached class to
// one BlurImage actually emits.
const noteImages = readFileSync(
  resolve(import.meta.dirname, "../../../../features/notes/components/note-images.astro"),
  "utf8",
);
const blurImage = readFileSync(
  resolve(import.meta.dirname, "../../../../../node_modules/@kkhys/ui/src/blur-image.astro"),
  "utf8",
);

const globalClasses = [...noteImages.matchAll(/:global\(\.(?<name>[\w-]+)/gu)].map(
  (match) => match.groups?.name,
);
const emittedClasses = new Set(
  [
    ...blurImage.matchAll(/class(?::list)?=(?:"(?<plain>[^"]*)"|\{\[\s*"(?<list>[^"]*)")/gu),
  ].flatMap((attribute) =>
    (attribute.groups?.plain ?? attribute.groups?.list ?? "").split(/\s+/u).filter(Boolean),
  ),
);

describe("note-images gallery selectors", () => {
  it("reaches into BlurImage", () => {
    expect(globalClasses.length).toBeGreaterThan(0);
  });

  it.each([...new Set(globalClasses)])("targets a class BlurImage emits: .%s", (className) => {
    expect(emittedClasses).toContain(className);
  });
});
