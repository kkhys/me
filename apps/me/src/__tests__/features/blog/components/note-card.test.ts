import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) =>
  readFileSync(path.resolve(__dirname, "../../../../features", file), "utf8");

const noteCard = read("blog/components/ui/blocks/note-card.astro");
const threadPost = read("notes/components/thread-post.astro");

const globalClasses = [...noteCard.matchAll(/:global\(\.([\w-]+)/gu)].map((m) => m[1]);
const emittedClasses = new Set(
  [...threadPost.matchAll(/class(?::list)?=(?:"([^"]*)"|\{\[\s*"([^"]*)")/gu)].flatMap((m) =>
    (m[1] ?? m[2] ?? "").split(/\s+/u).filter(Boolean),
  ),
);

describe("note-card", () => {
  // The card restyles the feed's post through :global() selectors, which die
  // silently when thread-post.astro renames a class.
  it("reaches into ThreadPost", () => {
    expect(globalClasses.length).toBeGreaterThan(0);
  });

  it.each([...new Set(globalClasses)])("targets a class ThreadPost emits: .%s", (className) => {
    expect(emittedClasses).toContain(className);
  });

  // A card that is a link as a whole takes the reader away on a stray tap, and
  // would nest the post's own links and zoom buttons inside an anchor.
  it("does not wrap the post in a link", () => {
    expect(noteCard).toMatch(/<div class="note-card">\s*<ThreadPost note=\{note\} \/>\s*<\/div>/u);
  });
});
