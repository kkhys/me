import type { CollectionEntry } from "astro:content";
import { getLinkedPostIds } from "#/features/blog/utils/own-post";
import type { Layer, LayerKind } from "#/features/blog/utils/strata";

export type MapPost = { id: string; publishedAt: Date; degree: number };

export type MapMark = { id: string; number: number; kind: Exclude<LayerKind, "current"> };

export type StrataMap = {
  base: string;
  overlay: (currentId: string, marks: readonly MapMark[]) => string;
};

type Point = readonly [x: number, y: number];

type Stone = {
  id: string;
  angle: number;
  time: number;
  offset: number;
  reach: number;
  x: number;
  y: number;
  size: number;
};

type Island = {
  x: number;
  y: number;
  angle: number;
  reach: number;
  push: number;
  fade: number;
  spread: number;
};

export const STRATA_MAP_SIZE = 692;

// The two files are drawn as <img>, which cannot read the page's custom
// properties, so they carry the values of the tokens they stand for
// (tokens.css: --c-bg, --c-text, --c-sub, --c-surface, --c-link).
export const STRATA_MAP_COLORS = {
  light: {
    bg: "oklch(99.4% 0 0)",
    text: "oklch(14.38% 0.007 256.88)",
    sub: "oklch(52.79% 0.005 271.32)",
    surface: "oklch(95.57% 0.003 286.35)",
    link: "oklch(54.87% 0.222 260.33)",
  },
  dark: {
    bg: "oklch(14.38% 0.007 256.88)",
    text: "oklch(95.57% 0.003 286.35)",
    sub: "oklch(69.17% 0.004 247.88)",
    surface: "oklch(25.11% 0.006 258.36)",
    link: "oklch(70.94% 0.136 258.06)",
  },
} as const;

const CENTER = STRATA_MAP_SIZE / 2;
const PITH_RADIUS = 84;
const BARK_RADIUS = 292;
const TAU = 2 * Math.PI;

// A fixed seed keeps the drawing identical from one build to the next.
const SEED = 20_200_518;
const WAVE_AMPLITUDES = [0.05, 0.034, 0.02, 0.011, 0.006];

const RING_WIDTH_MIN = 12;
const RING_WIDTH_SPAN = 26;
const GRAIN_GAP = 4;
// Above 1 the grain bunches toward the end of a year, as latewood does.
const GRAIN_BUNCHING = 0.72;

const STONE_GAP = 8;
const STONE_OFFSETS = [0, 8.5, -8.5, 17, -17];
const STONE_ANGLE_STEP = 0.03;
const ISLAND_LINK = 10.5;
const ISLAND_MIN_STONES = 8;

const RIPPLE_RADII = [9, 13.5, 18];
const RIPPLE_CLEARING = 20.5;
const BADGE_RADIUS = 8.5;
const BADGE_CLEARING = 10.5;
const BADGE_GAP = 17.5;
const BADGE_FROM_CURRENT = 27;
const BADGE_FROM_STONE = 12;
const BADGE_STEP = 7;
const BADGE_TURNS = [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI];
const LANE_GAP = 2.8;
const LANE_BUDGET = 18;

const round = (value: number) => String(Math.round(value * 10) / 10);

const tenths = (value: number) => Math.round(value * 10);

// Relative steps between rounded points: a third shorter than absolute
// coordinates, and the rounding never adds up along the line.
const toPath = (points: readonly Point[]) =>
  points
    .map(([x, y], index) => {
      const [fromX, fromY] = points[index - 1] ?? [0, 0];
      const dx = (tenths(x) - tenths(fromX)) / 10;
      const dy = (tenths(y) - tenths(fromY)) / 10;

      return `${index ? "l" : "M"}${dx}${dy < 0 ? "" : " "}${dy}`;
    })
    .join("");

const pointAt = (angle: number, reach: number): Point => [
  CENTER + reach * Math.cos(angle),
  CENTER + reach * Math.sin(angle),
];

const distance = (a: { x: number; y: number }, x: number, y: number) =>
  Math.hypot(a.x - x, a.y - y);

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const mulberry32 = (seed: number) => {
  let state = seed;

  return () => {
    state += 0x6d_2b_79_f5;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
};

const yearProgress = (date: Date) => {
  const start = new Date(date.getFullYear(), 0, 1).getTime();

  return (date.getTime() - start) / (new Date(date.getFullYear() + 1, 0, 1).getTime() - start);
};

const sortKey = (post: MapPost) => `${post.publishedAt.toISOString()}${post.id}`;

const vars = (colors: Record<string, string>) =>
  Object.entries(colors)
    .map(([name, value]) => `--${name}:${value}`)
    .join(";");

const style = (rules: string) =>
  `<style>svg{${vars(STRATA_MAP_COLORS.light)}}@media(prefers-color-scheme:dark){svg{${vars(STRATA_MAP_COLORS.dark)}}}text{font:10px ui-monospace,monospace;text-anchor:middle;dominant-baseline:central}${rules}</style>`;

const label = (className: string, [x, y]: Point, text: string) =>
  `<text class="${className}" x="${round(x)}" y="${round(y)}">${text}</text>`;

const svg = (content: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${STRATA_MAP_SIZE} ${STRATA_MAP_SIZE}">${content}</svg>`;

const BASE_STYLE = style(
  ".disc{fill:var(--surface);fill-opacity:.4}.ring,.grain{fill:none;stroke:var(--sub)}.ring{stroke-width:.8;stroke-opacity:.55}.grain{stroke-width:.45;stroke-opacity:.24}.bark{stroke-width:1.1;stroke-opacity:.8}.pebble{fill:var(--sub);stroke:var(--bg);paint-order:stroke}text{fill:var(--sub)}.year{font-size:9px;stroke:var(--bg);stroke-width:4px;paint-order:stroke}@media(max-width:480px){text{font-size:15px}.year{font-size:13px}}",
);

const OVERLAY_STYLE = style(
  ".clearing{fill:var(--bg)}.ripple,.edge,.lead{fill:none}.ripple{stroke:var(--sub);stroke-width:.7;stroke-opacity:.8}.edge{stroke:var(--text);stroke-width:1.15;stroke-linecap:round}.edge.in{stroke-width:1.5;stroke-dasharray:.01 4}.lead{stroke:var(--sub);stroke-width:.5}.stone{fill:var(--text)}.current{fill:var(--link)}.badge circle{fill:var(--text);stroke:var(--bg);stroke-width:1.5}.badge text{fill:var(--bg);font-weight:600}.badge.similar circle{fill:var(--bg);stroke:var(--sub);stroke-width:1}.badge.similar text{fill:var(--sub)}@media(max-width:480px){.badge{transform:scale(1.6)}}",
);

export const toMapPosts = (entries: readonly CollectionEntry<"blog">[]): MapPost[] => {
  const ids = new Set(entries.map(({ id }) => id));
  const links = entries.flatMap((entry) =>
    getLinkedPostIds(entry.body ?? "")
      .filter((id) => ids.has(id) && id !== entry.id)
      .map((id) => [entry.id, id]),
  );

  return entries.map(({ id, data }) => ({
    id,
    publishedAt: data.publishedAt,
    degree: links.filter((link) => link.includes(id)).length,
  }));
};

export const toMapMarks = (layers: readonly Layer[]): MapMark[] =>
  layers
    .flatMap(({ id, kind }) => (kind === "current" ? [] : [{ id, kind }]))
    .map(({ id, kind }, index) => ({ id, kind, number: index + 1 }));

export const createStrataMap = (posts: readonly MapPost[]): StrataMap => {
  const years = posts.map(({ publishedAt }) => publishedAt.getFullYear());
  const firstYear = Math.min(...years);
  const yearCount = Math.max(...years) - firstYear + 1;
  const counts = Array.from(
    { length: yearCount },
    (_, index) => years.filter((year) => year === firstYear + index).length,
  );
  const busiest = Math.max(...counts);
  const rawWidths = counts.map(
    (count) => RING_WIDTH_MIN + RING_WIDTH_SPAN * Math.sqrt(count / busiest),
  );
  const scale = (BARK_RADIUS - PITH_RADIUS) / rawWidths.reduce((sum, width) => sum + width, 0);
  const widths = rawWidths.map((width) => width * scale);

  const baseReach = (time: number) =>
    widths.reduce((reach, width, index) => reach + width * clamp01(time - index), PITH_RADIUS);

  const random = mulberry32(SEED);
  const waves = WAVE_AMPLITUDES.map((amplitude, index) => ({
    amplitude,
    frequency: index + 1,
    phase: random() * TAU,
    drift: (random() - 0.5) * 0.5,
    breath: random() * TAU,
  }));

  // Every ring bends with the same low waves, so the lines sway together and
  // never cross.
  const reachAt = (angle: number, time: number) =>
    baseReach(time) *
    (1 +
      waves.reduce(
        (sum, wave) =>
          sum +
          wave.amplitude *
            (0.65 + 0.35 * Math.sin(time * 0.8 + wave.breath)) *
            Math.sin(wave.frequency * angle + wave.phase + time * wave.drift),
        0,
      ));

  const stones: Stone[] = [];
  const settle = (post: MapPost): Stone => {
    const time = post.publishedAt.getFullYear() - firstYear + yearProgress(post.publishedAt);

    for (let shift = 0; ; shift += STONE_ANGLE_STEP) {
      for (const offset of STONE_OFFSETS) {
        const angle = (time % 1) * TAU - Math.PI / 2 + shift;
        const reach = reachAt(angle, time) + offset;
        const [x, y] = pointAt(angle, reach);

        if (stones.every((stone) => distance(stone, x, y) >= STONE_GAP)) {
          const size = 1.3 + Math.min(1.2, Math.sqrt(post.degree) * 0.3);

          return { id: post.id, angle, time, offset, reach, x, y, size };
        }
      }
    }
  };
  for (const post of posts.toSorted((a, b) => sortKey(a).localeCompare(sortKey(b)))) {
    stones.push(settle(post));
  }

  const stoneOf = (id: string) => {
    const stone = stones.find((candidate) => candidate.id === id);
    if (!stone) {
      throw new Error(`No stone for post "${id}"`);
    }

    return stone;
  };

  // A burst of posts reads as one island that the grain flows around; lone
  // stones only nudge the lines next to them.
  const groups = stones.reduce<Stone[][]>((found, stone) => {
    const touches = (group: Stone[]) =>
      group.some((other) => distance(other, stone.x, stone.y) < ISLAND_LINK);

    return [
      ...found.filter((group) => !touches(group)),
      [stone, ...found.filter((group) => touches(group)).flat()],
    ];
  }, []);
  const islands = groups.flatMap((group): Island[] => {
    if (group.length < ISLAND_MIN_STONES) {
      return group.map(({ x, y, angle, reach, size }) => {
        const push = size + 1.2;

        return { x, y, angle, reach, push, fade: push * 2.6, spread: push * 4.2 };
      });
    }

    const x = group.reduce((sum, stone) => sum + stone.x, 0) / group.length;
    const y = group.reduce((sum, stone) => sum + stone.y, 0) / group.length;
    const angle = Math.atan2(y - CENTER, x - CENTER);
    const across = group.map((stone) =>
      Math.abs((stone.x - x) * Math.cos(angle) + (stone.y - y) * Math.sin(angle)),
    );
    const along = group.map((stone) =>
      Math.abs((stone.y - y) * Math.cos(angle) - (stone.x - x) * Math.sin(angle)),
    );
    const push = Math.max(...across) + 5;

    return [
      {
        x,
        y,
        angle,
        reach: Math.hypot(x - CENTER, y - CENTER),
        push,
        fade: push * 2.4,
        spread: (Math.max(...along) + 5) * 1.15,
      },
    ];
  });

  const ringPath = (time: number) => {
    const near = islands
      .map((island) => ({ island, gap: reachAt(island.angle, time) - island.reach }))
      .filter(({ island, gap }) => Math.abs(gap) < island.fade * 6);
    const steps = Math.round(110 + baseReach(time));

    return `${toPath(
      Array.from({ length: steps }, (_, index) => {
        const angle = (index / steps) * TAU;
        const [x, y] = pointAt(angle, reachAt(angle, time));
        const parted = near.reduce(
          (reach, { island, gap }) => {
            const dx = x - island.x;
            const dy = y - island.y;
            const across = Math.abs(dx * Math.cos(angle) + dy * Math.sin(angle));
            const along = dy * Math.cos(angle) - dx * Math.sin(angle);

            // The side is fixed per line, so a line never jumps across a stone.
            return (
              reach +
              island.push *
                Math.sign(gap) *
                Math.exp(-across / island.fade) *
                Math.exp(-((along / island.spread) ** 2))
            );
          },
          reachAt(angle, time),
        );

        return pointAt(angle, parted);
      }),
    )}Z`;
  };

  const route = (from: Stone, to: Stone, lane: number): Point[] => {
    const turn = ((((to.angle - from.angle + 3 * Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    const length = (Math.abs(turn) * (from.reach + to.reach)) / 2 + Math.abs(to.reach - from.reach);
    const steps = Math.max(6, Math.ceil(length / 5));
    const swell = lane * Math.min(1, steps / 14);

    // The line follows the rings while it turns and crosses them gently, so a
    // link travels through the months between its two posts.
    return Array.from({ length: steps + 1 }, (_, index) => {
      const progress = index / steps;
      const ease = progress * progress * (3 - 2 * progress);
      const angle = from.angle + turn * progress;
      const reach =
        reachAt(angle, from.time + (to.time - from.time) * ease) +
        from.offset * (1 - ease) +
        to.offset * ease;
      const inside = Math.max(reach, reachAt(angle, yearCount) - 2.5);

      return pointAt(angle, Math.min(reach + swell * Math.sin(Math.PI * progress) ** 0.6, inside));
    });
  };

  const grain = widths
    .flatMap((width, year) => {
      const lines = Math.max(1, Math.round(width / GRAIN_GAP));

      return Array.from({ length: lines }, (__, line) =>
        line === 0
          ? `<path class="ring" d="${ringPath(year)}"/>`
          : `<path class="grain" d="${ringPath(year + (line / lines) ** GRAIN_BUNCHING)}"/>`,
      );
    })
    .join("");
  const bark = ringPath(yearCount);
  const pebbles = stones
    .map(
      ({ x, y, size }) =>
        `<circle class="pebble" cx="${round(x)}" cy="${round(y)}" r="${round(size)}"/>`,
    )
    .join("");
  const months = Array.from({ length: 12 }, (_, month) => {
    const angle = (month / 12) * TAU - Math.PI / 2;

    return label("month", pointAt(angle, reachAt(angle, yearCount) + 15), `${month + 1}月`);
  }).join("");
  const yearLabels = counts
    .map((_, year) =>
      label(
        "year",
        pointAt(-Math.PI / 2, reachAt(-Math.PI / 2, year + 0.5)),
        String(firstYear + year),
      ),
    )
    .join("");

  const base = svg(
    `${BASE_STYLE}<path class="disc" d="${bark}"/>${grain}<path class="ring bark" d="${bark}"/>${pebbles}${months}${yearLabels}`,
  );

  const overlay = (currentId: string, marks: readonly MapMark[]) => {
    const current = stoneOf(currentId);
    const marked = marks.map(({ id, number, kind }) => ({ number, kind, stone: stoneOf(id) }));
    const linked = marked
      .filter(({ kind }) => kind !== "similar")
      .toSorted((a, b) => a.stone.reach - b.stone.reach);
    const laneGap = Math.min(LANE_GAP, LANE_BUDGET / Math.max(1, linked.length));
    const edges = linked
      .map(({ kind, stone }, index) => {
        const lane = (index - (linked.length - 1) / 2) * laneGap;

        return kind === "citedBy"
          ? `<path class="edge in" d="${toPath(route(stone, current, lane))}"/>`
          : `<path class="edge" d="${toPath(route(current, stone, lane))}"/>`;
      })
      .join("");

    type Marked = (typeof marked)[number];
    const spots: { mark: Marked; x: number; y: number }[] = [];
    const isFree = (stone: Stone, x: number, y: number) =>
      spots.every((spot) => distance(spot, x, y) >= BADGE_GAP) &&
      distance(current, x, y) >= BADGE_FROM_CURRENT &&
      marked.every(
        (other) => other.stone === stone || distance(other.stone, x, y) >= BADGE_FROM_STONE,
      );
    // A badge sits on its stone; only one that would overlap another moves
    // out, to the nearest free place around the stone.
    const findSpot = (stone: Stone): Point => {
      const outward = Math.atan2(stone.y - CENTER, stone.x - CENTER);

      for (let reach = BADGE_GAP; ; reach += BADGE_STEP) {
        for (const turn of BADGE_TURNS) {
          const x = stone.x + reach * Math.cos(outward + turn);
          const y = stone.y + reach * Math.sin(outward + turn);

          if (isFree(stone, x, y)) {
            return [x, y];
          }
        }
      }
    };
    for (const mark of marked) {
      if (isFree(mark.stone, mark.stone.x, mark.stone.y)) {
        spots.push({ mark, x: mark.stone.x, y: mark.stone.y });
      }
    }
    for (const mark of marked.filter((candidate) =>
      spots.every((spot) => spot.mark !== candidate),
    )) {
      const [x, y] = findSpot(mark.stone);
      spots.push({ mark, x, y });
    }

    const badges = spots.map(({ mark: { kind, number, stone }, x, y }) => {
      const moved = distance(stone, x, y);
      const lead =
        moved > BADGE_RADIUS
          ? `<path class="lead" d="${toPath([
              [stone.x, stone.y],
              [
                x - ((x - stone.x) / moved) * BADGE_RADIUS,
                y - ((y - stone.y) / moved) * BADGE_RADIUS,
              ],
            ])}"/><circle class="stone" cx="${round(stone.x)}" cy="${round(stone.y)}" r="3.2"/>`
          : "";

      return {
        clearing: `<circle class="clearing" cx="${round(x)}" cy="${round(y)}" r="${BADGE_CLEARING}"/>`,
        lead,
        badge: `<g transform="translate(${round(x)} ${round(y)})"><g class="badge${kind === "similar" ? " similar" : ""}"><circle r="${BADGE_RADIUS}"/><text>${number}</text></g></g>`,
      };
    });
    const at = `cx="${round(current.x)}" cy="${round(current.y)}"`;
    const ripples = RIPPLE_RADII.map((radius) => `<circle class="ripple" ${at} r="${radius}"/>`);

    return svg(
      [
        OVERLAY_STYLE,
        `<circle class="clearing" ${at} r="${RIPPLE_CLEARING}"/>`,
        ...badges.map(({ clearing }) => clearing),
        ...ripples,
        edges,
        ...badges.map(({ lead }) => lead),
        `<circle class="current" ${at} r="4.6"/>`,
        ...badges.map(({ badge }) => badge),
      ].join(""),
    );
  };

  return { base, overlay };
};
