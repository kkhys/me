/**
 * The sizes a home tile can take, as rows x columns of half cells: the grid
 * is 4 cells wide (2 below 640px), and a tile is 1 or 2 cells each way, or
 * the half-height bar `1x4`. `2x8` is a whole row, however many cells the
 * grid has.
 */
export type TileSize = "2x2" | "2x4" | "4x2" | "4x4" | "1x4" | "2x8";

/** Grounds a tile can take from the place it links to (`--c-tint-*`). */
export type TileTint = "red" | "orange" | "yellow" | "green" | "blue";

/**
 * The box of a tile that is all image, for `coverSources`: its shape, its
 * width in rem from 640px up, and its width below that. They follow from the
 * grid (bento-grid.astro): change its columns or gap and these with it.
 */
export const IMAGE_TILES = {
  "2x2": { ratio: 1, desktop: 10, mobile: "50vw" },
  // cell x (2 cells + gap) has no fixed shape: a little taller than any tile
  // gets, and the tile clips the rest.
  "4x2": { ratio: 4 / 9, desktop: 10, mobile: "50vw" },
  "4x4": { ratio: 1, desktop: 21, mobile: "(100vw - 2rem)" },
} as const satisfies Partial<Record<TileSize, { ratio: number; desktop: number; mobile: string }>>;
