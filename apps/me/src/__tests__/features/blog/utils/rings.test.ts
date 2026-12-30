import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RingMark, RingPost } from "#/features/blog/utils/rings";

const loadModule = () => {
  vi.doMock("astro:content", () => ({ getCollection: vi.fn<() => Promise<never[]>>() }));
  vi.doMock("astro:env/client", () => ({ NODE_ENV: "production" }));
  return import("#/features/blog/utils/rings");
};

const post = (id: string, publishedAt: string, links: string[] = []): RingPost => ({
  id,
  title: `title of ${id}`,
  publishedAt: new Date(publishedAt),
  category: "Tech",
  links,
});

const day = (date: number) => String(date).padStart(2, "0");

const burst = Array.from({ length: 10 }, (_, index) =>
  post(`burst-${index}`, `2020-06-${day(index + 1)}`, ["burst-0", "burst-9"]),
);

const posts: RingPost[] = [
  ...burst,
  post("spring", "2021-03-10", ["recent"]),
  post("autumn", "2021-10-02"),
  post("lonely", "2022-07-07"),
  post("winter", "2023-01-20", ["spring"]),
  post("recent", "2023-08-15", ["winter", "spring", "burst-0"]),
  post("newest", "2023-12-28", ["recent"]),
];

const numbersIn = (svg: string, pattern: RegExp) =>
  [...svg.matchAll(pattern)].map((match) => match.slice(1).map(Number));

const pebblesOf = (svg: string) =>
  numbersIn(
    svg,
    /transform="translate\(([\d.]+) ([\d.]+)\)"><circle class="hit" r="[\d.]+"\/><circle class="pebble" r="([\d.]+)"\/>/gu,
  );

const pathPoints = (path: string) => {
  let x = 0;
  let y = 0;

  return [...path.matchAll(/([Ml])(-?[\d.]+) ?(-?[\d.]+)/gu)].map(([, command, dx, dy]) => {
    const origin = command === "M" ? [0, 0] : [x, y];
    x = origin[0]! + Number(dx);
    y = origin[1]! + Number(dy);

    return [x, y];
  });
};

const middle = (points: number[][]) => points[Math.floor(points.length / 2)]!;

const entry = (id: string, body?: string) => ({
  id,
  body,
  data: { title: `title of ${id}`, publishedAt: new Date("2025-01-01"), category: "Life" },
});

const CENTER = 346;
const TAU = 2 * Math.PI;

const linesOf = (svg: string) =>
  [...svg.matchAll(/class="(?:ring|grain|ring bark)" d="([^"]+)"/gu)].map((match) =>
    pathPoints(match[1]!),
  );

const reachOf = ([x, y]: number[]) => Math.hypot(x! - CENTER, y! - CENTER);

// A line's points are evenly spaced by angle, starting at angle 0.
const reachAtAngle = (line: number[][], angle: number) => {
  const position = (angle / TAU) * line.length;
  const before = line[Math.floor(position) % line.length]!;
  const after = line[Math.ceil(position) % line.length]!;

  return reachOf(before) + (reachOf(after) - reachOf(before)) * (position % 1);
};

const read = (file: string) =>
  readFileSync(new URL(`../../../../../../../packages/styles/${file}`, import.meta.url), "utf8");

const paletteValue = (palette: string, name: string) => {
  const raw = new RegExp(`--uchu-${name}-raw: ([^;]+);`, "u").exec(palette);
  const direct = new RegExp(`--uchu-${name}: oklch\\(([^)]+)\\);`, "u").exec(palette);

  return `oklch(${(raw ?? direct)![1]})`;
};

const mark = (id: string, number: number, kind: RingMark["kind"]): RingMark => ({
  id,
  number,
  kind,
});

describe("rings-map", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  describe("base", () => {
    it("draws the same picture for the same posts, whatever their order", async () => {
      const { createRings } = await loadModule();

      expect(createRings(posts.toReversed()).base).toBe(createRings(posts).base);
    });

    it("puts one pebble per post, and no two closer than a stone's width", async () => {
      const { createRings } = await loadModule();
      const pebbles = pebblesOf(createRings(posts).base);

      expect(pebbles).toHaveLength(posts.length);
      for (const [index, [x, y]] of pebbles.entries()) {
        for (const [otherX, otherY] of pebbles.slice(index + 1)) {
          expect(Math.hypot(x! - otherX!, y! - otherY!)).toBeGreaterThanOrEqual(7.8);
        }
      }
    });

    it("draws a larger pebble for a post with more links", async () => {
      const { createRings } = await loadModule();
      const [hub, , , lone] = pebblesOf(
        createRings([
          post("hub", "2021-01-10", ["one", "two"]),
          post("one", "2021-04-10"),
          post("two", "2021-07-10"),
          post("lone", "2021-10-10"),
        ]).base,
      );

      expect(hub![2]).toBeGreaterThan(lone![2]!);
    });

    it("joins each linked pair with one faint line, whichever way the links run", async () => {
      const { createRings } = await loadModule();
      const { base } = createRings([
        post("a", "2021-01-10", ["b", "a", "missing"]),
        post("b", "2021-04-10", ["a"]),
        post("c", "2021-07-10", ["a"]),
      ]);

      expect(base.match(/class="web /gu)).toHaveLength(2);
      expect(base).toContain('class="web both" data-a="1" data-b="2"');
      expect(base).toContain('class="web ba" data-a="1" data-b="3"');
    });

    it("makes each post a link that carries its title and date, for the page to show", async () => {
      const { createRings } = await loadModule();
      const { base } = createRings([
        { ...post("plain", "2021-01-10", ["quoted"]), title: "Plain" },
        { ...post("quoted", "2021-04-10"), title: 'A & B <"c">' },
      ]);

      expect(base).toContain(
        '<a href="/blog/posts/plain" tabindex="-1" data-n="1" data-title="Plain" data-date="2021.01.10" ',
      );
      expect(base).toContain('data-title="A &amp; B &lt;&quot;c&quot;>"');
      expect(base).toContain('class="web ab" data-a="1" data-b="2"');
    });

    it("never lets two lines cross", async () => {
      const { createRings } = await loadModule();
      const lines = linesOf(createRings(posts).base);

      for (const [index, outer] of lines.slice(1).entries()) {
        for (const [step, point] of outer.entries()) {
          expect(reachOf(point)).toBeGreaterThan(
            reachAtAngle(lines[index]!, (step / outer.length) * TAU),
          );
        }
      }
    });

    it("runs no line over a stone, alone or in a burst", async () => {
      const { createRings } = await loadModule();
      const { base } = createRings(posts);
      const pebbles = pebblesOf(base);

      for (const [x, y] of linesOf(base).flat()) {
        for (const [stoneX, stoneY, size] of pebbles) {
          expect(Math.hypot(x! - stoneX!, y! - stoneY!)).toBeGreaterThan(size!);
        }
      }
    });

    it("keeps the rings and labels but no post in the ground a post page shows", async () => {
      const { createRings } = await loadModule();
      const { base, ground } = createRings(posts);

      expect(linesOf(ground)).toStrictEqual(linesOf(base));
      expect(ground.match(/class="(?:year|month)"/gu)).toHaveLength(16);
      expect(ground).not.toMatch(/class="(?:pebble|web |halo)/u);
    });

    it("draws nothing when there are no posts", async () => {
      const { createRings } = await loadModule();
      const map = createRings([]);

      expect(map.base).not.toContain("<path");
      expect(map.ground).toBe(map.base);
      expect(map.overlay("any", [])).toBe(map.base);
    });

    it("refuses more posts on one day than a ring has room for", async () => {
      const { createRings } = await loadModule();
      const crowd = Array.from({ length: 400 }, (_, index) => post(`crowd-${index}`, "2021-01-05"));

      expect(() => createRings(crowd)).toThrow("No room on the map");
    });

    it("labels every year from the first post to the last, and the twelve months", async () => {
      const { createRings } = await loadModule();
      const { base } = createRings(posts);

      expect(
        [...base.matchAll(/class="year"[^>]*>(\d+)</gu)].map((match) => match[1]),
      ).toStrictEqual(["2020", "2021", "2022", "2023"]);
      expect(
        [...base.matchAll(/class="month"[^>]*>([A-Z][a-z]{2})</gu)].map((match) => match[1]),
      ).toStrictEqual([
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ]);
    });

    it("keeps every line inside the picture", async () => {
      const { createRings, RINGS_SIZE } = await loadModule();
      const { base } = createRings(posts);
      const points = [...base.matchAll(/ d="([^"]+)"/gu)].flatMap((match) => pathPoints(match[1]!));

      expect(points.length).toBeGreaterThan(1000);
      for (const [x, y] of points) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(RINGS_SIZE);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(RINGS_SIZE);
      }
    });

    it("draws one ring per year plus the bark, with grain between them", async () => {
      const { createRings } = await loadModule();
      const { base } = createRings(posts);

      expect(base.match(/class="ring"/gu)).toHaveLength(4);
      expect(base.match(/class="ring bark"/gu)).toHaveLength(1);
      expect(base.match(/class="grain"/gu)!.length).toBeGreaterThan(20);
    });
  });

  describe("overlay", () => {
    it("rings the current post three times and marks each connected post on its stone", async () => {
      const { createRings } = await loadModule();
      const overlay = createRings(posts).overlay("recent", [
        mark("newest", 1, "citedBy"),
        mark("winter", 2, "cites"),
        mark("lonely", 3, "similar"),
      ]);

      expect(overlay.match(/class="ripple"/gu)).toHaveLength(3);
      expect(
        [...overlay.matchAll(/<a href="[^"]+" tabindex="-1" data-n="(\d+)"/gu)].map(
          (match) => match[1],
        ),
      ).toStrictEqual(["1", "2", "3"]);
    });

    it("draws a solid line to a post it cites and a dotted one from a post citing it", async () => {
      const { createRings } = await loadModule();
      const map = createRings(posts);

      expect(map.overlay("recent", [mark("winter", 1, "cites")])).toContain('<path class="edge" ');
      expect(map.overlay("recent", [mark("spring", 1, "mutual")])).toContain('<path class="edge" ');
      expect(map.overlay("recent", [mark("newest", 1, "citedBy")])).toContain(
        '<path class="edge in" ',
      );
    });

    it("tags the line and the number of a marked post so a page can light them together", async () => {
      const { createRings } = await loadModule();
      const overlay = createRings(posts).overlay("recent", [
        mark("newest", 1, "citedBy"),
        mark("winter", 2, "cites"),
      ]);

      expect(overlay).toContain('<path class="edge in" data-n="1" ');
      expect(overlay).toContain('<path class="flash" data-n="2" ');
      expect(overlay).toContain('<a href="/blog/posts/winter" tabindex="-1" data-n="2" ');
    });

    it("answers each line at the current post: a ring closes in as a citing post's light arrives, and opens as its own leaves", async () => {
      const { createRings } = await loadModule();
      const overlay = createRings(posts).overlay("recent", [
        mark("newest", 1, "citedBy"),
        mark("winter", 2, "cites"),
      ]);

      expect(overlay).toContain('<circle class="pulse in" data-n="1" ');
      expect(overlay).toContain('<circle class="pulse out" data-n="2" ');
      expect(overlay.match(/class="flare"/gu)).toHaveLength(2);
      expect(overlay).not.toContain('class="ping"');
    });

    it("keeps a slow ring going out from a post that has no line", async () => {
      const { createRings } = await loadModule();
      const overlay = createRings(posts).overlay("recent", [mark("lonely", 1, "similar")]);

      expect(overlay.match(/class="ping"/gu)).toHaveLength(2);
      expect(overlay).not.toContain('class="pulse');
    });

    it("marks the current post as number 0, so a page can show its card too", async () => {
      const { createRings, CURRENT_NUMBER } = await loadModule();
      const overlay = createRings(posts).overlay("recent", []);

      expect(CURRENT_NUMBER).toBe(0);
      expect(overlay).toMatch(
        /<g class="here" data-n="0" transform="translate\([\d.]+ [\d.]+\)">/u,
      );
    });

    it("draws no line to a post that is only similar, and a dashed mark", async () => {
      const { createRings } = await loadModule();
      const overlay = createRings(posts).overlay("recent", [mark("lonely", 1, "similar")]);

      expect(overlay).not.toContain('class="edge');
      expect(overlay).toContain('class="mark similar"');
    });

    it("starts and ends a line on the two stones it joins", async () => {
      const { createRings } = await loadModule();
      const map = createRings(posts);
      const pebbles = pebblesOf(map.base);
      const overlay = map.overlay("recent", [mark("winter", 1, "cites")]);
      const points = pathPoints(/class="edge" data-n="\d+" d="([^"]+)"/u.exec(overlay)![1]!);
      const ends = [points[0]!, points.at(-1)!];

      for (const [x, y] of ends) {
        expect(pebbles.some(([px, py]) => Math.hypot(px! - x!, py! - y!) < 0.2)).toBe(true);
      }
    });

    it("keeps the lines apart where several run along the same ring", async () => {
      const { createRings } = await loadModule();
      const overlay = createRings(posts).overlay("newest", [
        mark("recent", 1, "cites"),
        mark("winter", 2, "cites"),
      ]);
      const [first, second] = [...overlay.matchAll(/class="edge" data-n="\d+" d="([^"]+)"/gu)].map(
        (match) => pathPoints(match[1]!),
      );

      expect(
        Math.hypot(
          middle(first!)[0]! - middle(second!)[0]!,
          middle(first!)[1]! - middle(second!)[1]!,
        ),
      ).toBeGreaterThan(2);
    });

    it("refuses a post that is not on the map", async () => {
      const { createRings } = await loadModule();
      const map = createRings(posts);

      expect(() => map.overlay("missing", [])).toThrow('No stone for post "missing"');
      expect(() => map.overlay("recent", [mark("missing", 1, "cites")])).toThrow("missing");
    });
  });

  describe("toRingPosts", () => {
    it("carries the posts each post links to", async () => {
      const { toRingPosts } = await loadModule();
      const entries = [
        entry("a", "[b](/blog/posts/b) と [c](/blog/posts/c)"),
        entry("b"),
      ] as unknown as Parameters<typeof toRingPosts>[0];

      expect(
        toRingPosts(entries).map(({ id, title, category, links }) => [id, title, category, links]),
      ).toStrictEqual([
        ["a", "title of a", "Life", ["b", "c"]],
        ["b", "title of b", "Life", []],
      ]);
    });
  });

  describe("toRingMarks", () => {
    it("numbers every layer but the current one, in order", async () => {
      const { toRingMarks } = await loadModule();
      const layer = (id: string, kind: string) =>
        ({ id, kind }) as Parameters<typeof toRingMarks>[0][number];

      expect(
        toRingMarks([layer("new", "citedBy"), layer("here", "current"), layer("old", "similar")]),
      ).toStrictEqual([
        { id: "new", kind: "citedBy", number: 1 },
        { id: "old", kind: "similar", number: 2 },
      ]);
    });
  });

  describe("RINGS_TINTS", () => {
    it("tints each category with its own colour of the palette", async () => {
      const { RINGS_TINTS } = await loadModule();
      const { categoryTitles } = await import("#/features/blog/config/category");

      expect(Object.keys(RINGS_TINTS).toSorted()).toStrictEqual(categoryTitles.toSorted());
      expect(new Set(Object.values(RINGS_TINTS)).size).toBe(categoryTitles.length);
      for (const tint of Object.values(RINGS_TINTS)) {
        expect(read("uchu.css")).toContain(tint);
      }
    });

    it("glows each post in the muted colour of its category", async () => {
      const { createRings } = await loadModule();
      const map = createRings([
        post("tech", "2021-01-10"),
        Object.assign(post("diy", "2021-06-10"), { category: "DIY" as const }),
      ]);

      expect(map.base).toContain('fill="url(#halo-Tech)"');
      expect(map.base).toContain('fill="url(#halo-DIY)"');
      expect(map.base).toContain(".tint-DIY{stop-color:color-mix(in oklch,");
      expect(map.overlay("diy", [])).toContain('fill="url(#halo-DIY)"');
    });
  });

  describe("RINGS_COLORS", () => {
    it.each(["bg", "text", "sub"] as const)(
      "carries the light and dark values of --c-%s",
      async (name) => {
        const { RINGS_COLORS } = await loadModule();
        const token = new RegExp(
          `--c-${name}: light-dark\\(var\\(--uchu-([\\w-]+)\\), var\\(--uchu-([\\w-]+)\\)\\)`,
          "u",
        ).exec(read("tokens.css"))!;

        expect(RINGS_COLORS.light[name]).toBe(paletteValue(read("uchu.css"), token[1]!));
        expect(RINGS_COLORS.dark[name]).toBe(paletteValue(read("uchu.css"), token[2]!));
      },
    );
  });
});
