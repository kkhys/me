import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vite-plus/test";

const read = (file: string): string =>
  readFileSync(resolve(import.meta.dirname, "../../../../features/blog/components", file), "utf8");

const sources = {
  tag: read("ui/tag-cloud.astro"),
  inline: read("link-handler.astro"),
  card: read("ui/blocks/link-card.astro"),
};

// Either spelling: an attribute on the element, or a key of a spread object.
const attribute = (name: string, value: string): RegExp =>
  new RegExp(`${name}(?:=|": )${value.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`)}`, "u");

describe("content-link event", () => {
  it.each([
    ["tag", "{slug}"],
    ["inline", "href"],
    ["card", "ownPostId"],
  ] as const)("marks %s links with their kind and target", (kind, target) => {
    const source = sources[kind];

    expect(source).toMatch(attribute("data-umami-event", '"content-link"'));
    expect(source).toMatch(attribute("data-umami-event-kind", `"${kind}"`));
    expect(source).toMatch(attribute("data-umami-event-target", target));
  });

  // The tracker holds a marked same-tab link until the event is sent, so a
  // marked fragment link (footnotes) would scroll late, and a mailto: is no
  // page of this site.
  it("marks an inline link only when it is a site path", () => {
    expect(sources.inline).toMatch(
      /\{\.\.\.\(href\.startsWith\("\/"\) && \{[^}]*"data-umami-event": "content-link"/u,
    );
    expect(sources.inline.match(/content-link/gu)).toHaveLength(1);
  });

  it("marks a card only when it points at one of this site's posts", () => {
    expect(sources.card).toMatch(
      /\{\.\.\.\(ownPostId && \{[^}]*"data-umami-event": "content-link"/u,
    );
    expect(sources.card.match(/content-link/gu)).toHaveLength(1);
  });
});
