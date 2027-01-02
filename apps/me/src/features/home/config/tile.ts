/**
 * The sizes a home tile can take, as rows x columns of half cells: the grid
 * is 4 cells wide (2 below 640px), and a tile is 1 or 2 cells each way, or
 * the half-height bar `1x4`. `2x8` is a whole row, however many cells the
 * grid has, and `2x6` is that row less one cell where the grid has four: the
 * cell a square tile takes beside it.
 */
export type TileSize = "2x2" | "2x4" | "4x2" | "4x4" | "1x4" | "2x6" | "2x8";

/** Grounds a tile can take from the place it links to (`--c-tint-*`). */
export type TileTint = "red" | "orange" | "yellow" | "green" | "blue";

/**
 * The box of a tile that is all image, for `coverSources`: its shape, its
 * width in rem from 640px up, and its width below that. They follow from the
 * grid (bento-grid.astro): change its columns or gap and these with it.
 */
export const IMAGE_TILES = {
  "2x2": { ratio: 1, desktop: 10, mobile: "50vw" },
  "4x2": { ratio: 4 / 9, desktop: 10, mobile: "50vw" },
  "4x4": { ratio: 1, desktop: 21, mobile: "(100vw - 2rem)" },
} as const satisfies Partial<Record<TileSize, { ratio: number; desktop: number; mobile: string }>>;

/** One of the boxes of `IMAGE_TILES`. */
export type ImageTile = (typeof IMAGE_TILES)[keyof typeof IMAGE_TILES];

/** Which way a glass label turns: light glass with dark text, or the reverse. */
export type Tone = "light" | "dark";

/**
 * The box of a label (bento-label.astro) in px, for `labelRegion`: its inset
 * from the tile's lower left corner (`--space-2`), its height (one line of
 * `--fs-xs` and its padding), and a width about that of the longest word the
 * tiles carry. They follow from the label's CSS: change one and the other
 * with it.
 */
export const LABEL_BOX = { inset: 8, height: 26, width: 64 } as const;

/** The tone of a sheet's ground, `--c-paper`: paper is light under either colour scheme. */
export const PAPER_TONE = "light" satisfies Tone;

/** The box of a post's cover inside its tile, like `IMAGE_TILES`. */
export const POST_COVERS = {
  // Below 640px the wide tile is as tall as a cell, half the column less half
  // a gap, and its cover as tall as the inside of that: it grows with the screen.
  "2x4": { ratio: 1, desktop: 8, mobile: "(50vw - 3.5rem)" },
  "4x4": { ratio: 3 / 2, desktop: 19, mobile: "(100vw - 4rem)" },
} as const satisfies Partial<Record<TileSize, { ratio: number; desktop: number; mobile: string }>>;

/** How many photos the Photos tile turns over: its cross-fade is timed for exactly this many. */
export const SLIDE_COUNT = 5;
