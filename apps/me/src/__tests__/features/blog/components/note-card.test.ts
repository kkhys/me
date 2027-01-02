import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vite-plus/test";

const read = (file: string): string =>
  readFileSync(resolve(import.meta.dirname, "../../../../features", file), "utf8");

const noteCard = read("blog/components/ui/blocks/note-card.astro");
const threadPost = read("notes/components/thread-post.astro");
const postHeader = read("notes/components/post-header.astro");

// Every class a :global() selector names, :is() lists included, but for the
// card's own, which the prose resets carry inside :where().
const globalClasses = [...noteCard.matchAll(/:global\((?<selectors>[^{]+)\{/gu)]
  .flatMap((rule) =>
    [...(rule.groups?.selectors ?? "").matchAll(/\.(?<name>[\w-]+)/gu)].map(
      (match) => match.groups?.name,
    ),
  )
  .filter((className) => className !== "note-card");
const emittedClasses = new Set(
  [threadPost, postHeader].flatMap((source) =>
    [...source.matchAll(/class(?::list)?=(?:"(?<plain>[^"]*)"|\{\[\s*"(?<list>[^"]*)")/gu)].flatMap(
      (attribute) =>
        (attribute.groups?.plain ?? attribute.groups?.list ?? "").split(/\s+/u).filter(Boolean),
    ),
  ),
);

describe("note-card", () => {
  // The card restyles the feed's post through :global() selectors, which die
  // silently when thread-post.astro or post-header.astro renames a class.
  it("reaches into ThreadPost", () => {
    expect(globalClasses.length).toBeGreaterThan(0);
  });

  it.each([...new Set(globalClasses)])("targets a class ThreadPost emits: .%s", (className) => {
    expect(emittedClasses).toContain(className);
  });

  // A card that is a link as a whole takes the reader away on a stray tap, and
  // would nest the post's own links and zoom buttons inside an anchor.
  it("does not wrap the post in a link", () => {
    expect(noteCard).toMatch(
      /<div class="note-card">\s*<ThreadPost note=\{note\} showTime \/>\s*<\/div>/u,
    );
  });

  // The feed prints a date alone; an embed carries the full timestamp, and
  // the flag has to reach the header through ThreadPost to print it.
  it("prints the time of day next to the date", () => {
    expect(threadPost).toContain("showTime={showTime}");
    expect(postHeader).toMatch(
      /showTime\s*\?\s*`\$\{createdAtString\} \$\{formatTime\(createdAt\)\}`/u,
    );
    expect(postHeader).toMatch(/>\s*\{linkedDateString\}\s*<\/time/u);
  });
});
