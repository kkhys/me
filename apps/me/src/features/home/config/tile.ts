/**
 * The five sizes a home tile can take, as rows x columns of half cells: the
 * grid is 4 cells wide (2 below 640px), and a tile is 1 or 2 cells each way,
 * or the half-height bar `1x4`. `2x8` is a whole row, however many cells
 * the grid has.
 */
export type TileSize = "2x2" | "2x4" | "4x2" | "4x4" | "1x4" | "2x8";

/** Grounds a tile can take from the place it links to (`--c-tint-*`). */
export type TileTint = "red" | "orange" | "yellow" | "green" | "blue";
