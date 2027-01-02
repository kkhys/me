import { readFileSync } from "node:fs";
import type { CollectionEntry } from "astro:content";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { RingPost } from "#/features/blog/utils/rings";

const loadModule = (): Promise<typeof import("#/features/blog/utils/rings")> => {
  vi.doMock("astro:content", () => ({ getCollection: vi.fn<() => Promise<never[]>>() }));
  vi.doMock("astro:env/client", () => ({ NODE_ENV: "production" }));
  return import("#/features/blog/utils/rings");
};

const defined = <T>(value: T | null | undefined): T => {
  if (value === null || value === undefined) {
    throw new Error("expected a value");
  }

  return value;
};

const post = (id: string, publishedAt: string, links: string[] = []): RingPost => ({
  id,
  title: `title of ${id}`,
  publishedAt: new Date(publishedAt),
  category: "Tech",
  links,
});

const day = (date: number): string => String(date).padStart(2, "0");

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

type Point = [x: number, y: number];
type Pebble = [x: number, y: number, size: number];

const pebblesOf = (svg: string): Pebble[] =>
  [
    ...svg.matchAll(
      /transform="translate\((?<x>[\d.]+) (?<y>[\d.]+)\)"><circle class="hit" r="[\d.]+"\/><circle class="pebble" r="(?<size>[\d.]+)"\/>/gu,
    ),
  ].map(({ groups }) => [Number(groups?.x), Number(groups?.y), Number(groups?.size)]);

const pathPoints = (path: string): Point[] => {
  let x = 0;
  let y = 0;

  return [...path.matchAll(/(?<command>[Ml])(?<dx>-?[\d.]+) ?(?<dy>-?[\d.]+)/gu)].map(
    ({ groups }) => {
      if (groups?.command === "M") {
        x = 0;
        y = 0;
      }
      x += Number(groups?.dx);
      y += Number(groups?.dy);

      return [x, y];
    },
  );
};

const entry = (id: string, body?: string): CollectionEntry<"blog"> => ({
  id,
  collection: "blog",
  ...(body !== undefined && { body }),
  data: {
    title: `title of ${id}`,
    emoji: "📝",
    category: "Life",
    status: "published",
    publishedAt: new Date("2025-01-01"),
  },
});

const CENTER = 346;
const TAU = 2 * Math.PI;

const linesOf = (svg: string): Point[][] =>
  [...svg.matchAll(/class="(?:ring|grain|ring bark)" d="(?<path>[^"]+)"/gu)].map((match) =>
    pathPoints(defined(match.groups?.path)),
  );

const reachOf = ([x, y]: Point): number => Math.hypot(x - CENTER, y - CENTER);

// A line's points are evenly spaced by angle, starting at angle 0.
const reachAtAngle = (line: Point[], angle: number): number => {
  const position = (angle / TAU) * line.length;
  const before = defined(line[Math.floor(position) % line.length]);
  const after = defined(line[Math.ceil(position) % line.length]);

  return reachOf(before) + (reachOf(after) - reachOf(before)) * (position % 1);
};

const read = (file: string): string =>
  readFileSync(new URL(`../../../../../../../packages/styles/${file}`, import.meta.url), "utf8");

const paletteValue = (palette: string, name: string): string => {
  const raw = new RegExp(`--uchu-${name}-raw: ([^;]+);`, "u").exec(palette);
  const direct = new RegExp(`--uchu-${name}: oklch\\(([^)]+)\\);`, "u").exec(palette);

  return `oklch(${defined(raw ?? direct)[1]})`;
};

describe("rings-map", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  describe("createRings", () => {
    it("draws the same picture for the same posts, whatever their order", async () => {
      const { createRings } = await loadModule();

      expect(createRings(posts.toReversed())).toBe(createRings(posts));
    });

    it("puts one pebble per post, and no two closer than a stone's width", async () => {
      expect.hasAssertions();

      const { createRings } = await loadModule();
      const pebbles = pebblesOf(createRings(posts));

      expect(pebbles).toHaveLength(posts.length);

      for (const [index, [x, y]] of pebbles.entries()) {
        for (const [otherX, otherY] of pebbles.slice(index + 1)) {
          expect(Math.hypot(x - otherX, y - otherY)).toBeGreaterThanOrEqual(7.8);
        }
      }
    });

    it("draws a larger pebble for a post with more links", async () => {
      const { createRings } = await loadModule();
      const pebbles = pebblesOf(
        createRings([
          post("hub", "2021-01-10", ["one", "two"]),
          post("one", "2021-04-10"),
          post("two", "2021-07-10"),
          post("lone", "2021-10-10"),
        ]),
      );

      expect(defined(pebbles[0])[2]).toBeGreaterThan(defined(pebbles[3])[2]);
    });

    it("joins each linked pair with one faint line, whichever way the links run", async () => {
      const { createRings } = await loadModule();
      const base = createRings([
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
      const base = createRings([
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
      expect.hasAssertions();

      const { createRings } = await loadModule();
      const lines = linesOf(createRings(posts));

      for (const [index, outer] of lines.slice(1).entries()) {
        for (const [step, point] of outer.entries()) {
          expect(reachOf(point)).toBeGreaterThan(
            reachAtAngle(defined(lines[index]), (step / outer.length) * TAU),
          );
        }
      }
    });

    it("runs no line over a stone, alone or in a burst", async () => {
      expect.hasAssertions();

      const { createRings } = await loadModule();
      const base = createRings(posts);
      const pebbles = pebblesOf(base);

      for (const [x, y] of linesOf(base).flat()) {
        for (const [stoneX, stoneY, size] of pebbles) {
          expect(Math.hypot(x - stoneX, y - stoneY)).toBeGreaterThan(size);
        }
      }
    });

    it("draws nothing when there are no posts", async () => {
      const { createRings } = await loadModule();
      const map = createRings([]);

      expect(map).not.toContain("<path");
    });

    it("refuses more posts on one day than a ring has room for", async () => {
      const { createRings } = await loadModule();
      const crowd = Array.from({ length: 400 }, (_, index) => post(`crowd-${index}`, "2021-01-05"));

      expect(() => createRings(crowd)).toThrow("No room on the map");
    });

    it("labels every year from the first post to the last, and the twelve months", async () => {
      const { createRings } = await loadModule();
      const base = createRings(posts);

      expect(
        [...base.matchAll(/class="year"[^>]*>(?<year>\d+)</gu)].map((match) => match.groups?.year),
      ).toStrictEqual(["2020", "2021", "2022", "2023"]);
      expect(
        [...base.matchAll(/class="month"[^>]*>(?<month>[A-Z][a-z]{2})</gu)].map(
          (match) => match.groups?.month,
        ),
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
      expect.hasAssertions();

      const { createRings, RINGS_SIZE } = await loadModule();
      const base = createRings(posts);
      const points = [...base.matchAll(/ d="(?<path>[^"]+)"/gu)].flatMap((match) =>
        pathPoints(defined(match.groups?.path)),
      );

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
      const base = createRings(posts);

      expect(base.match(/class="ring"/gu)).toHaveLength(4);
      expect(base.match(/class="ring bark"/gu)).toHaveLength(1);
      expect(base.match(/class="grain"/gu)?.length).toBeGreaterThan(20);
    });
  });

  describe("toRingPosts", () => {
    it("carries the posts each post links to", async () => {
      const { toRingPosts } = await loadModule();
      const entries = [entry("a", "[b](/blog/posts/b) と [c](/blog/posts/c)"), entry("b")];

      expect(
        toRingPosts(entries).map(({ id, title, category, links }) => [id, title, category, links]),
      ).toStrictEqual([
        ["a", "title of a", "Life", ["b", "c"]],
        ["b", "title of b", "Life", []],
      ]);
    });
  });

  describe("tints (RINGS_TINTS)", () => {
    it("tints each category with its own colour of the palette", async () => {
      expect.hasAssertions();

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

      expect(map).toContain('fill="url(#halo-Tech)"');
      expect(map).toContain('fill="url(#halo-DIY)"');
      expect(map).toContain(".tint-DIY{stop-color:color-mix(in oklab,");
    });
  });

  describe("colors (RINGS_COLORS)", () => {
    it.each(["bg", "text", "sub"] as const)(
      "carries the light and dark values of --c-%s",
      async (name) => {
        const { RINGS_COLORS } = await loadModule();
        const token = defined(
          new RegExp(
            `--c-${name}: light-dark\\(var\\(--uchu-([\\w-]+)\\), var\\(--uchu-([\\w-]+)\\)\\)`,
            "u",
          ).exec(read("tokens.css")),
        );

        expect(RINGS_COLORS.light[name]).toBe(paletteValue(read("uchu.css"), defined(token[1])));
        expect(RINGS_COLORS.dark[name]).toBe(paletteValue(read("uchu.css"), defined(token[2])));
      },
    );
  });
});
