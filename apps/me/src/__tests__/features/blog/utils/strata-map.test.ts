import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MapMark, MapPost } from "#/features/blog/utils/strata-map";

const loadModule = () => {
  vi.doMock("astro:content", () => ({ getCollection: vi.fn<() => Promise<never[]>>() }));
  vi.doMock("astro:env/client", () => ({ NODE_ENV: "production" }));
  return import("#/features/blog/utils/strata-map");
};

const post = (id: string, publishedAt: string, degree = 0): MapPost => ({
  id,
  publishedAt: new Date(publishedAt),
  degree,
});

const day = (date: number) => String(date).padStart(2, "0");

const burst = Array.from({ length: 10 }, (_, index) =>
  post(`burst-${index}`, `2020-06-${day(index + 1)}`, 9),
);

const posts: MapPost[] = [
  ...burst,
  post("spring", "2021-03-10", 1),
  post("autumn", "2021-10-02"),
  post("lonely", "2022-07-07"),
  post("winter", "2023-01-20", 2),
  post("recent", "2023-08-15", 3),
  post("newest", "2023-12-28", 1),
];

const numbersIn = (svg: string, pattern: RegExp) =>
  [...svg.matchAll(pattern)].map((match) => match.slice(1).map(Number));

const pebblesOf = (svg: string) =>
  numbersIn(svg, /<circle class="pebble" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"\/>/gu);

const pathPoints = (path: string) => {
  let x = 0;
  let y = 0;

  return numbersIn(path, /[Ml](-?[\d.]+) ?(-?[\d.]+)/gu).map(([dx, dy]) => {
    x += dx!;
    y += dy!;

    return [x, y];
  });
};

const middle = (points: number[][]) => points[Math.floor(points.length / 2)]!;

const entry = (id: string, body?: string) => ({
  id,
  body,
  data: { publishedAt: new Date("2025-01-01") },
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

const mark = (id: string, number: number, kind: MapMark["kind"]): MapMark => ({ id, number, kind });

describe("strata-map", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  describe("base", () => {
    it("draws the same picture for the same posts, whatever their order", async () => {
      const { createStrataMap } = await loadModule();

      expect(createStrataMap(posts.toReversed()).base).toBe(createStrataMap(posts).base);
    });

    it("puts one pebble per post, and no two closer than a stone's width", async () => {
      const { createStrataMap } = await loadModule();
      const pebbles = pebblesOf(createStrataMap(posts).base);

      expect(pebbles).toHaveLength(posts.length);
      for (const [index, [x, y]] of pebbles.entries()) {
        for (const [otherX, otherY] of pebbles.slice(index + 1)) {
          expect(Math.hypot(x! - otherX!, y! - otherY!)).toBeGreaterThanOrEqual(7.8);
        }
      }
    });

    it("draws a larger pebble for a post with more links", async () => {
      const { createStrataMap } = await loadModule();
      const [linked, unlinked] = pebblesOf(
        createStrataMap([post("linked", "2021-03-10", 9), post("unlinked", "2021-09-10")]).base,
      );

      expect(linked![2]).toBeGreaterThan(unlinked![2]!);
    });

    it("never lets two lines cross", async () => {
      const { createStrataMap } = await loadModule();
      const lines = linesOf(createStrataMap(posts).base);

      for (const [index, outer] of lines.slice(1).entries()) {
        for (const [step, point] of outer.entries()) {
          expect(reachOf(point)).toBeGreaterThan(
            reachAtAngle(lines[index]!, (step / outer.length) * TAU),
          );
        }
      }
    });

    it("runs no line over a stone, alone or in a burst", async () => {
      const { createStrataMap } = await loadModule();
      const { base } = createStrataMap(posts);
      const pebbles = pebblesOf(base);

      for (const [x, y] of linesOf(base).flat()) {
        for (const [stoneX, stoneY, size] of pebbles) {
          expect(Math.hypot(x! - stoneX!, y! - stoneY!)).toBeGreaterThan(size!);
        }
      }
    });

    it("draws nothing when there are no posts", async () => {
      const { createStrataMap } = await loadModule();
      const map = createStrataMap([]);

      expect(map.base).not.toContain("<path");
      expect(map.overlay("any", [])).toBe(map.base);
    });

    it("refuses more posts on one day than a ring has room for", async () => {
      const { createStrataMap } = await loadModule();
      const crowd = Array.from({ length: 400 }, (_, index) => post(`crowd-${index}`, "2021-01-05"));

      expect(() => createStrataMap(crowd)).toThrow("No room on the map");
    });

    it("labels every year from the first post to the last, and the twelve months", async () => {
      const { createStrataMap } = await loadModule();
      const { base } = createStrataMap(posts);

      expect(
        [...base.matchAll(/class="year"[^>]*>(\d+)</gu)].map((match) => match[1]),
      ).toStrictEqual(["2020", "2021", "2022", "2023"]);
      expect([...base.matchAll(/class="month"[^>]*>(\d+)月</gu)]).toHaveLength(12);
    });

    it("keeps every line inside the picture", async () => {
      const { createStrataMap, STRATA_MAP_SIZE } = await loadModule();
      const { base } = createStrataMap(posts);
      const points = [...base.matchAll(/ d="([^"]+)"/gu)].flatMap((match) => pathPoints(match[1]!));

      expect(points.length).toBeGreaterThan(1000);
      for (const [x, y] of points) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(STRATA_MAP_SIZE);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(STRATA_MAP_SIZE);
      }
    });

    it("draws one ring per year plus the bark, with grain between them", async () => {
      const { createStrataMap } = await loadModule();
      const { base } = createStrataMap(posts);

      expect(base.match(/class="ring"/gu)).toHaveLength(4);
      expect(base.match(/class="ring bark"/gu)).toHaveLength(1);
      expect(base.match(/class="grain"/gu)!.length).toBeGreaterThan(20);
    });
  });

  describe("overlay", () => {
    it("rings the current post three times and numbers each marked post", async () => {
      const { createStrataMap } = await loadModule();
      const overlay = createStrataMap(posts).overlay("recent", [
        mark("newest", 1, "citedBy"),
        mark("winter", 2, "cites"),
        mark("lonely", 3, "similar"),
      ]);

      expect(overlay.match(/class="ripple"/gu)).toHaveLength(3);
      expect([...overlay.matchAll(/<text>(\d+)<\/text>/gu)].map((match) => match[1])).toStrictEqual(
        ["1", "2", "3"],
      );
    });

    it("draws a solid line to a post it cites and a dotted one from a post citing it", async () => {
      const { createStrataMap } = await loadModule();
      const map = createStrataMap(posts);

      expect(map.overlay("recent", [mark("winter", 1, "cites")])).toContain('<path class="edge" ');
      expect(map.overlay("recent", [mark("spring", 1, "mutual")])).toContain('<path class="edge" ');
      expect(map.overlay("recent", [mark("newest", 1, "citedBy")])).toContain(
        '<path class="edge in" ',
      );
    });

    it("draws no line to a post that is only similar, and a hollow badge", async () => {
      const { createStrataMap } = await loadModule();
      const overlay = createStrataMap(posts).overlay("recent", [mark("lonely", 1, "similar")]);

      expect(overlay).not.toContain('class="edge');
      expect(overlay).toContain('class="badge similar"');
    });

    it("starts and ends a line on the two stones it joins", async () => {
      const { createStrataMap } = await loadModule();
      const map = createStrataMap(posts);
      const pebbles = pebblesOf(map.base);
      const overlay = map.overlay("recent", [mark("winter", 1, "cites")]);
      const points = pathPoints(/class="edge" d="([^"]+)"/u.exec(overlay)![1]!);
      const ends = [points[0]!, points.at(-1)!];

      for (const [x, y] of ends) {
        expect(pebbles.some(([px, py]) => Math.hypot(px! - x!, py! - y!) < 0.2)).toBe(true);
      }
    });

    it("keeps the lines apart where several run along the same ring", async () => {
      const { createStrataMap } = await loadModule();
      const overlay = createStrataMap(posts).overlay("newest", [
        mark("recent", 1, "cites"),
        mark("winter", 2, "cites"),
      ]);
      const [first, second] = [...overlay.matchAll(/class="edge" d="([^"]+)"/gu)].map((match) =>
        pathPoints(match[1]!),
      );

      expect(
        Math.hypot(
          middle(first!)[0]! - middle(second!)[0]!,
          middle(first!)[1]! - middle(second!)[1]!,
        ),
      ).toBeGreaterThan(2);
    });

    it("moves a badge off its stone when it would cover a neighbour, and ties it back with a line", async () => {
      const { createStrataMap } = await loadModule();
      const marks = burst.slice(1).map(({ id }, index) => mark(id, index + 1, "mutual"));
      const overlay = createStrataMap(posts).overlay("burst-0", marks);
      const badges = numbersIn(overlay, /<g transform="translate\(([\d.]+) ([\d.]+)\)">/gu);

      expect(badges).toHaveLength(marks.length);
      expect(overlay.match(/class="lead"/gu)!.length).toBeGreaterThan(0);
      for (const [index, [x, y]] of badges.entries()) {
        for (const [otherX, otherY] of badges.slice(index + 1)) {
          expect(Math.hypot(x! - otherX!, y! - otherY!)).toBeGreaterThanOrEqual(27);
        }
      }
    });

    it("keeps every badge inside the picture, even on the outermost ring", async () => {
      const { createStrataMap, STRATA_MAP_SIZE } = await loadModule();
      const late = Array.from({ length: 12 }, (_, index) => post(`late-${index}`, "2023-12-30"));
      const overlay = createStrataMap([...posts, ...late]).overlay(
        "late-0",
        late.slice(1).map(({ id }, index) => mark(id, index + 1, "cites")),
      );

      for (const [x, y] of numbersIn(overlay, /<g transform="translate\(([\d.]+) ([\d.]+)\)">/gu)) {
        expect(Math.min(x!, y!)).toBeGreaterThanOrEqual(14);
        expect(Math.max(x!, y!)).toBeLessThanOrEqual(STRATA_MAP_SIZE - 14);
      }
    });

    it("leaves a badge on its stone when nothing is near", async () => {
      const { createStrataMap } = await loadModule();
      const overlay = createStrataMap(posts).overlay("recent", [mark("lonely", 1, "cites")]);

      expect(overlay).not.toContain('class="lead"');
    });

    it("refuses a post that is not on the map", async () => {
      const { createStrataMap } = await loadModule();
      const map = createStrataMap(posts);

      expect(() => map.overlay("missing", [])).toThrow('No stone for post "missing"');
      expect(() => map.overlay("recent", [mark("missing", 1, "cites")])).toThrow("missing");
    });
  });

  describe("toMapPosts", () => {
    it("counts the links of a post in both directions, ignoring itself and unknown posts", async () => {
      const { toMapPosts } = await loadModule();
      const entries = [
        entry("a", "[b](/blog/posts/b) と [自分](/blog/posts/a) と [ない記事](/blog/posts/zzz)"),
        entry("b", "[a](/blog/posts/a)"),
        entry("c"),
      ] as unknown as Parameters<typeof toMapPosts>[0];

      expect(toMapPosts(entries).map(({ id, degree }) => [id, degree])).toStrictEqual([
        ["a", 2],
        ["b", 2],
        ["c", 0],
      ]);
    });
  });

  describe("toMapMarks", () => {
    it("numbers every layer but the current one, in order", async () => {
      const { toMapMarks } = await loadModule();
      const layer = (id: string, kind: string) =>
        ({ id, kind }) as Parameters<typeof toMapMarks>[0][number];

      expect(
        toMapMarks([layer("new", "citedBy"), layer("here", "current"), layer("old", "similar")]),
      ).toStrictEqual([
        { id: "new", kind: "citedBy", number: 1 },
        { id: "old", kind: "similar", number: 2 },
      ]);
    });
  });

  describe("STRATA_MAP_COLORS", () => {
    it.each(["bg", "text", "sub", "surface", "link"] as const)(
      "carries the light and dark values of --c-%s",
      async (name) => {
        const { STRATA_MAP_COLORS } = await loadModule();
        const token = new RegExp(
          `--c-${name}: light-dark\\(var\\(--uchu-([\\w-]+)\\), var\\(--uchu-([\\w-]+)\\)\\)`,
          "u",
        ).exec(read("tokens.css"))!;

        expect(STRATA_MAP_COLORS.light[name]).toBe(paletteValue(read("uchu.css"), token[1]!));
        expect(STRATA_MAP_COLORS.dark[name]).toBe(paletteValue(read("uchu.css"), token[2]!));
      },
    );
  });
});
