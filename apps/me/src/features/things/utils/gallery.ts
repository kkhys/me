/* Pure helpers behind the things page: build-time counts and the index
   arithmetic of the viewer carousel. The DOM wiring lives in
   pages/things.astro. */

export const countByCategory = <T extends { category: string }>(items: readonly T[]) => {
  const counts = new Map<string, number>();
  for (const { category } of items) {
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  return counts;
};

export const assertSquarePhotos = (
  items: readonly { id: string; image: { width: number; height: number } }[],
) => {
  const ids = items.filter(({ image }) => image.width !== image.height).map(({ id }) => id);
  if (ids.length > 0) {
    throw new Error(`Thing images must be square (1:1): ${ids.join(", ")}`);
  }
};

/** Position as the viewer counter prints it: 1 → "01". */
export const formatIndex = (position: number) => String(position).padStart(2, "0");

export const clampIndex = (index: number, length: number) =>
  Math.max(0, Math.min(index, length - 1));

/** Index of the slide whose start offset is closest to the scroll position; -1 when there are none. */
export const nearestIndex = (offsets: readonly number[], position: number) => {
  let nearest = -1;
  let distance = Number.POSITIVE_INFINITY;
  for (const [index, offset] of offsets.entries()) {
    const current = Math.abs(offset - position);
    if (current < distance) {
      nearest = index;
      distance = current;
    }
  }
  return nearest;
};

/** The thing a URL fragment points at, or undefined when it names none of them. */
export const thingIdFromHash = (hash: string, ids: ReadonlySet<string>) => {
  let id: string;
  try {
    id = decodeURIComponent(hash.replace(/^#/u, ""));
  } catch {
    return undefined;
  }
  return ids.has(id) ? id : undefined;
};
