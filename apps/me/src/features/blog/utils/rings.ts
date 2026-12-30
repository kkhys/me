import type { CollectionEntry } from "astro:content";
import type { CategoryTitle } from "#/features/blog/config/category";
import { getLinkedPostIds } from "#/features/blog/utils/own-post";
import type { Connection, ConnectionKind } from "#/features/blog/utils/connections";
import { convertDateToString } from "#/utils/date";

export type RingPost = {
  id: string;
  title: string;
  publishedAt: Date;
  category: CategoryTitle;
  links: readonly string[];
};

export type RingMark = { id: string; number: number; kind: Exclude<ConnectionKind, "current"> };

export type Rings = {
  base: string;
  ground: string;
  overlay: (currentId: string, marks: readonly RingMark[]) => string;
};

type Point = readonly [x: number, y: number];

type Stone = {
  id: string;
  number: number;
  title: string;
  date: string;
  category: CategoryTitle;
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
  shoulder: number;
};

export const RINGS_SIZE = 692;

// The two files are drawn as <img>, which cannot read the page's custom
// properties, so they carry the values of the tokens they stand for
// (tokens.css: --c-bg, --c-text, --c-sub).
export const RINGS_COLORS = {
  light: {
    bg: "oklch(99.4% 0 0)",
    text: "oklch(14.38% 0.007 256.88)",
    sub: "oklch(52.79% 0.005 271.32)",
  },
  dark: {
    bg: "oklch(14.38% 0.007 256.88)",
    text: "oklch(95.57% 0.003 286.35)",
    sub: "oklch(69.17% 0.004 247.88)",
  },
} as const;

export const RINGS_TINTS: Record<CategoryTitle, string> = {
  Tech: "oklch(70.94% 0.136 258.06)",
  Life: "oklch(68.5% 0.136 303.78)",
  Object: "oklch(62.29% 0.097 91.9)",
  DIY: "oklch(62.73% 0.209 12.37)",
};

export const RINGS_TINT_SHARE = "50%";

const CENTER = RINGS_SIZE / 2;
const PITH_RADIUS = 80;
const BARK_RADIUS = 280;
const BARK_INSET = 2.5;
const TAU = 2 * Math.PI;

const SEED = 20_200_518;
const POP_EVERY = 4;
const PING_RADIUS = 20;
const PING_STARTS = [0, 2.5];
const FLASH_STAGGER = 0.9;
const FLOW_SECONDS = 6;
const FLARE_RADIUS = 26;
const MONTH_NAMES = [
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
];
const HALO_FROM_SIZE = 1.7;
const WAVE_AMPLITUDES = [0.05, 0.034, 0.02, 0.011, 0.006];

const RING_WIDTH_MIN = 12;
const RING_WIDTH_SPAN = 26;
const GRAIN_GAP = 4;
const YEAR_END_BIAS = 0.72;

const STONE_GAP = 8;
const STONE_OFFSETS = [0, 8.5, -8.5, 17, -17];
const STONE_ANGLE_STEP = 0.03;
const ISLAND_LINK = 10.5;
const ISLAND_MIN_STONES = 8;

const ROUTE_STEP = 5;
const ROUTE_MIN_STEPS = 6;
const LANE_GAP = 2.8;
const LANE_BUDGET = 18;
const LANE_FULL_STEPS = 14;
const LANE_SWELL_SHAPE = 0.6;

const RIPPLE_RADII = [9, 13.5, 18];
export const CURRENT_NUMBER = 0;
const HERE_RADIUS = 7;
const PEBBLE_HIT_RADIUS = 6;
const MARK_RADIUS = 4.2;
const MARK_HIT_RADIUS = 9;
const FOCUS_RING_GAP = 2.5;
const NARROW_WIDTH = 600;
const NARROW_MARK_SCALE = 1.5;

const escapeAttribute = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

const round = (value: number) => String(Math.round(value * 10) / 10);

const tenths = (value: number) => Math.round(value * 10);

const toRelativePath = (points: readonly Point[]) =>
  points
    .map(([x, y], index) => {
      const [fromX, fromY] = points[index - 1] ?? [0, 0];
      const dx = (tenths(x) - tenths(fromX)) / 10;
      const dy = (tenths(y) - tenths(fromY)) / 10;

      return `${index ? "l" : "M"}${dx}${dy < 0 ? "" : " "}${dy}`;
    })
    .join("");

const smoothstep = (progress: number) => progress * progress * (3 - 2 * progress);

const towardYearEnd = (fraction: number) => fraction ** YEAR_END_BIAS;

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

const sortKey = (post: RingPost) => `${post.publishedAt.toISOString()}${post.id}`;

const THEME_VARS = Object.entries(RINGS_COLORS.light)
  .map(
    ([name, light]) =>
      `--${name}:light-dark(${light},${RINGS_COLORS.dark[name as keyof typeof RINGS_COLORS.dark]})`,
  )
  .join(";");

const TINT_RULES = Object.entries(RINGS_TINTS)
  .map(
    ([category, tint]) =>
      `.tint-${category}{stop-color:color-mix(in oklab,${tint} ${RINGS_TINT_SHARE},var(--sub))}`,
  )
  .join("");

const style = (rules: string) =>
  `<style>svg{color-scheme:light dark;${THEME_VARS}}text{font:10px ui-monospace,monospace;text-anchor:middle;dominant-baseline:central}${TINT_RULES}${rules}@media(prefers-reduced-motion:reduce){*{animation:none!important}.ping,.flash,.pulse,.flare{display:none}}</style>`;

const label = (className: string, [x, y]: Point, text: string) =>
  `<text class="${className}" x="${round(x)}" y="${round(y)}">${text}</text>`;

const svg = (content: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${RINGS_SIZE} ${RINGS_SIZE}">${content}</svg>`;

const BASE_STYLE = style(
  `.ring,.grain{fill:none;stroke:var(--sub)}.ring{stroke-width:.6;stroke-opacity:.34}.grain{stroke-width:.4;stroke-opacity:.12}.bark{stroke-width:.8;stroke-opacity:.5}.web{fill:none;stroke:var(--sub);stroke-width:.4;stroke-opacity:.3;transition:stroke-opacity .2s}a{cursor:pointer}a,a *{outline:none}.hit{fill:transparent}a .pebble{transition:stroke .2s}.dim .web{stroke-opacity:.1}.dim .web.on{stroke:var(--text);stroke-opacity:.9;stroke-width:.8;stroke-linecap:round;stroke-dasharray:2.5 3.5;animation:march 1.2s linear infinite}.dim .web.on.ba{animation-direction:reverse}.dim .web.on.both{stroke-dasharray:none;animation:none}@keyframes march{to{stroke-dashoffset:-6}}a.on .pebble{stroke:var(--text);stroke-width:1}.pebble{fill:var(--bg);stroke:var(--sub);stroke-width:.6}.halo{transform-box:fill-box;transform-origin:center;animation:twinkle var(--time) ease-in-out var(--from) infinite}.halo.pop{animation-name:pop}@keyframes twinkle{50%{opacity:.5}}@keyframes pop{0%,78%{opacity:.5;transform:scale(1)}88%{opacity:1;transform:scale(1.3)}100%{opacity:.5;transform:scale(1)}}text{fill:var(--sub);fill-opacity:.8}.year{font-size:9px;stroke:var(--bg);stroke-width:4px;paint-order:stroke}@media(max-width:${NARROW_WIDTH}px){text{font-size:14px}.year{font-size:13px}}`,
);

const OVERLAY_STYLE = style(
  `.ripple,.ping,.pulse,.edge,.flash{fill:none;stroke:var(--text)}.ripple{stroke-width:.5;stroke-opacity:.45}.ping{stroke-width:.5;transform-box:fill-box;transform-origin:center;animation:ping 5s ease-out var(--from) infinite}@keyframes ping{0%{opacity:.55;transform:scale(.2)}100%{opacity:0;transform:scale(1.7)}}.edge{stroke-width:1;stroke-opacity:.9;stroke-linecap:round}.edge.in{stroke-width:1.4;stroke-dasharray:.01 3.6}.flash{stroke-width:1.1;stroke-opacity:.85;stroke-linecap:round;stroke-dasharray:1.6 98.4;animation:flow ${FLOW_SECONDS}s ease-in-out var(--from) infinite}.pulse,.flare{transform-box:fill-box;transform-origin:center;opacity:0;animation:var(--name) ${FLOW_SECONDS}s ease-out var(--from) infinite}.pulse{stroke-width:.6}.pulse.in{--name:absorb}.pulse.out{--name:emit}.flare{--name:flare}@keyframes absorb{0%,78%{opacity:0;transform:scale(1.5)}90%{opacity:.75}100%{opacity:0;transform:scale(.1)}}@keyframes emit{0%{opacity:.75;transform:scale(.1)}16%,100%{opacity:0;transform:scale(1.5)}}@keyframes flare{0%,100%{opacity:1;transform:scale(1.15)}9%,91%{opacity:0;transform:scale(.6)}}@keyframes flow{0%{stroke-dashoffset:100;opacity:0}12%{opacity:1}88%{opacity:1}100%{stroke-dashoffset:0;opacity:0}}.here{fill:transparent;cursor:default}[data-n]{transition:opacity .2s}.dim [data-n]{opacity:.22}.dim .on{opacity:1}.dim .edge.on{stroke-opacity:1}.dim .flash{display:none}.dim .flash.on{display:inline;stroke-width:1.6;stroke-dasharray:3 97;animation-duration:1.8s;animation-delay:0s}.dim .pulse,.dim .flare{display:none}.dim .pulse.on,.dim .flare.on{display:inline;animation-duration:1.8s;animation-delay:0s}a{cursor:pointer}a,a:focus,a:focus-visible,a *{outline:none}.current{fill:var(--text)}.mark circle{fill:var(--bg);stroke:var(--text);stroke-width:1}.mark.similar circle{stroke:var(--sub);stroke-dasharray:1.5 1.5}.mark circle.hit{fill:transparent;stroke:none}.mark circle.ring{fill:none;stroke:var(--text);stroke-width:.5;stroke-dasharray:none;opacity:0;transition:opacity .2s}a:focus .ring,a.on .ring{opacity:1}@media(max-width:${NARROW_WIDTH}px){.mark{transform:scale(${NARROW_MARK_SCALE})}}`,
);

const haloGradient = (category: string) =>
  `<radialGradient id="halo-${category}"><stop class="tint-${category}" offset="0" stop-opacity=".36"/><stop class="tint-${category}" offset="1" stop-opacity="0"/></radialGradient>`;

const HALO_GRADIENTS = `<defs>${Object.keys(RINGS_TINTS)
  .map((category) => haloGradient(category))
  .join("")}</defs>`;

const groupNeighbours = (stones: readonly Stone[]) =>
  stones.reduce<Stone[][]>((groups, stone) => {
    const touches = (group: Stone[]) =>
      group.some((other) => distance(other, stone.x, stone.y) < ISLAND_LINK);

    return [
      ...groups.filter((group) => !touches(group)),
      [stone, ...groups.filter((group) => touches(group)).flat()],
    ];
  }, []);

const nudgeOf = ({ x, y, angle, reach, size }: Stone): Island => {
  const push = size + 1.2;

  return { x, y, angle, reach, push, fade: push * 2.6, spread: push * 4.2, shoulder: 2 };
};

const islandOf = (group: readonly Stone[]): Island => {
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

  return {
    x,
    y,
    angle,
    reach: Math.hypot(x - CENTER, y - CENTER),
    push,
    fade: push * 2.4,
    spread: (Math.max(...along) + 8) * 1.15,
    shoulder: 4,
  };
};

export const toRingPosts = (entries: readonly CollectionEntry<"blog">[]): RingPost[] =>
  entries.map(({ id, body, data }) => ({
    id,
    title: data.title,
    publishedAt: data.publishedAt,
    category: data.category,
    links: getLinkedPostIds(body ?? ""),
  }));

export const toRingMarks = (layers: readonly Connection[]): RingMark[] =>
  layers
    .flatMap(({ id, kind }) => (kind === "current" ? [] : [{ id, kind }]))
    .map(({ id, kind }, index) => ({ id, kind, number: index + 1 }));

export const createRings = (posts: readonly RingPost[]): Rings => {
  if (posts.length === 0) {
    const empty = svg("");

    return { base: empty, ground: empty, overlay: () => empty };
  }

  const ordered = posts.toSorted((a, b) => sortKey(a).localeCompare(sortKey(b)));
  const ids = new Set(posts.map(({ id }) => id));
  const found = new Map<string, { from: string; to: string; ways: Set<string> }>();
  for (const { id, links } of ordered) {
    for (const link of links) {
      if (!ids.has(link) || link === id) continue;

      const [from, to, way] = id < link ? [id, link, "ab"] : [link, id, "ba"];
      const pair = found.get(`${from} ${to}`) ?? { from, to, ways: new Set<string>() };
      pair.ways.add(way);
      found.set(`${from} ${to}`, pair);
    }
  }
  const pairs = [...found.values()];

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
  const settle = (post: RingPost): Stone => {
    const time = post.publishedAt.getFullYear() - firstYear + yearProgress(post.publishedAt);

    for (let shift = 0; shift < TAU; shift += STONE_ANGLE_STEP) {
      for (const offset of STONE_OFFSETS) {
        const angle = (time % 1) * TAU - Math.PI / 2 + shift;
        const reach = reachAt(angle, time) + offset;
        const [x, y] = pointAt(angle, reach);

        if (stones.every((stone) => distance(stone, x, y) >= STONE_GAP)) {
          const degree = pairs.filter(({ from, to }) => from === post.id || to === post.id).length;
          const size = 1.3 + Math.min(1.2, Math.sqrt(degree) * 0.3);

          return {
            id: post.id,
            number: stones.length + 1,
            title: post.title,
            date: convertDateToString(post.publishedAt),
            category: post.category,
            angle,
            time,
            offset,
            reach,
            x,
            y,
            size,
          };
        }
      }
    }

    throw new Error(`No room on the map for post "${post.id}"`);
  };
  for (const post of ordered) {
    stones.push(settle(post));
  }

  const stoneOf = (id: string) => {
    const stone = stones.find((candidate) => candidate.id === id);
    if (!stone) {
      throw new Error(`No stone for post "${id}"`);
    }

    return stone;
  };

  const islands = groupNeighbours(stones).flatMap((group) =>
    group.length < ISLAND_MIN_STONES ? group.map((stone) => nudgeOf(stone)) : [islandOf(group)],
  );

  const ringPath = (time: number) => {
    const near = islands
      .map((island) => ({ island, gap: reachAt(island.angle, time) - island.reach }))
      .filter(({ island, gap }) => Math.abs(gap) < island.fade * 6)
      .map(({ island, gap }) => ({ island, side: Math.sign(gap) }));
    const steps = Math.round(110 + baseReach(time));

    return `${toRelativePath(
      Array.from({ length: steps }, (_, index) => {
        const angle = (index / steps) * TAU;
        const [x, y] = pointAt(angle, reachAt(angle, time));
        const parted = near.reduce(
          (reach, { island, side }) => {
            const dx = x - island.x;
            const dy = y - island.y;
            const across = Math.abs(dx * Math.cos(angle) + dy * Math.sin(angle));
            const along = Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle));

            return (
              reach +
              island.push *
                side *
                Math.exp(-across / island.fade) *
                Math.exp(-((along / island.spread) ** island.shoulder))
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
    const steps = Math.max(ROUTE_MIN_STEPS, Math.ceil(length / ROUTE_STEP));
    const swell = lane * Math.min(1, steps / LANE_FULL_STEPS);

    return Array.from({ length: steps + 1 }, (_, index) => {
      const progress = index / steps;
      const across = smoothstep(progress);
      const angle = from.angle + turn * progress;
      const reach =
        reachAt(angle, from.time + (to.time - from.time) * across) +
        from.offset * (1 - across) +
        to.offset * across;
      const underBark = Math.max(reach, reachAt(angle, yearCount) - BARK_INSET);

      return pointAt(
        angle,
        Math.min(reach + swell * Math.sin(Math.PI * progress) ** LANE_SWELL_SHAPE, underBark),
      );
    });
  };

  const web = pairs
    .map(({ from, to, ways }) => {
      const way = ways.size > 1 ? "both" : [...ways].join("");

      return `<path class="web ${way}" data-a="${stoneOf(from).number}" data-b="${stoneOf(to).number}" d="${toRelativePath(route(stoneOf(from), stoneOf(to), 0))}"/>`;
    })
    .join("");

  const grain = widths
    .flatMap((width, year) => {
      const lines = Math.max(1, Math.round(width / GRAIN_GAP));

      return Array.from({ length: lines }, (__, line) =>
        line === 0
          ? `<path class="ring" d="${ringPath(year)}"/>`
          : `<path class="grain" d="${ringPath(year + towardYearEnd(line / lines))}"/>`,
      );
    })
    .join("");
  const bark = ringPath(yearCount);
  const pebbles = stones
    .map(
      ({ id, number, title, date, x, y, size }) =>
        `<a href="/blog/posts/${id}" tabindex="-1" data-n="${number}" data-title="${escapeAttribute(title)}" data-date="${date}" transform="translate(${round(x)} ${round(y)})"><circle class="hit" r="${PEBBLE_HIT_RADIUS}"/><circle class="pebble" r="${round(size)}"/></a>`,
    )
    .join("");
  const months = MONTH_NAMES.map((name, month) => {
    const angle = (month / MONTH_NAMES.length) * TAU - Math.PI / 2;

    return label("month", pointAt(angle, reachAt(angle, yearCount) + 19), name);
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

  const flicker = mulberry32(SEED + 1);
  const halos = stones
    .map(({ x, y, size, category }, index) => {
      const at = `fill="url(#halo-${category})" cx="${round(x)}" cy="${round(y)}" r="${round(size * 4.5)}"`;

      return size > HALO_FROM_SIZE
        ? `<circle class="halo${index % POP_EVERY ? "" : " pop"}" style="--time:${round(7 + flicker() * 7)}s;--from:-${round(flicker() * 14)}s" ${at}/>`
        : `<circle ${at}/>`;
    })
    .join("");
  const rings = `${grain}<path class="ring bark" d="${bark}"/>`;
  const labels = `${months}${yearLabels}`;
  const ground = svg(`${BASE_STYLE}${rings}${labels}`);
  const base = svg(`${BASE_STYLE}${HALO_GRADIENTS}${rings}${web}${halos}${pebbles}${labels}`);

  const overlay = (currentId: string, marks: readonly RingMark[]) => {
    const current = stoneOf(currentId);
    const marked = marks.map(({ id, number, kind }) => ({ number, kind, stone: stoneOf(id) }));
    const linked = marked
      .filter(({ kind }) => kind !== "similar")
      .toSorted((a, b) => a.stone.reach - b.stone.reach);
    const laneGap = Math.min(LANE_GAP, LANE_BUDGET / Math.max(1, linked.length));
    const at = `cx="${round(current.x)}" cy="${round(current.y)}"`;
    const edges = linked
      .map(({ kind, number, stone }, index) => {
        const lane = (index - (linked.length - 1) / 2) * laneGap;

        const path =
          kind === "citedBy"
            ? toRelativePath(route(stone, current, lane))
            : toRelativePath(route(current, stone, lane));

        return `<path class="edge${kind === "citedBy" ? " in" : ""}" data-n="${number}" d="${path}"/><path class="flash" data-n="${number}" pathLength="100" style="--from:-${round(index * FLASH_STAGGER)}s" d="${path}"/><circle class="pulse ${kind === "citedBy" ? "in" : "out"}" data-n="${number}" style="--from:-${round(index * FLASH_STAGGER)}s" ${at} r="${PING_RADIUS}"/><circle class="flare" data-n="${number}" fill="url(#halo-${current.category})" style="--from:-${round(index * FLASH_STAGGER)}s" ${at} r="${FLARE_RADIUS}"/>`;
      })
      .join("");

    const stonesMarked = marked
      .map(
        ({ kind, number, stone }) =>
          `<a href="/blog/posts/${stone.id}" tabindex="-1" data-n="${number}" transform="translate(${round(stone.x)} ${round(stone.y)})"><g class="mark${kind === "similar" ? " similar" : ""}"><circle class="hit" r="${MARK_HIT_RADIUS}"/><circle class="ring" r="${MARK_RADIUS + FOCUS_RING_GAP}"/><circle r="${MARK_RADIUS}"/></g></a>`,
      )
      .join("");
    const ripples = RIPPLE_RADII.map((radius) => `<circle class="ripple" ${at} r="${radius}"/>`);

    return svg(
      [
        OVERLAY_STYLE,
        `<defs>${haloGradient(current.category)}</defs><circle fill="url(#halo-${current.category})" ${at} r="32"/>`,
        ...(linked.length > 0 ? [] : PING_STARTS).map(
          (from) => `<circle class="ping" style="--from:-${from}s" ${at} r="${PING_RADIUS}"/>`,
        ),
        ...ripples,
        edges,
        stonesMarked,
        `<circle class="current" ${at} r="3.4"/><g class="here" data-n="${CURRENT_NUMBER}" transform="translate(${round(current.x)} ${round(current.y)})"><circle r="${HERE_RADIUS}"/></g>`,
      ].join(""),
    );
  };

  return { base, ground, overlay };
};
