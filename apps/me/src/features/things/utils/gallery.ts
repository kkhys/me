/* Pure helpers behind the things page: build-time counts and the index
   arithmetic of the viewer carousel. The DOM wiring lives in
   pages/things.astro. */

export const countByCategory = (items: readonly { category: string }[]): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const { category } of items) {
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  return counts;
};

/**
 * Pairs each thing with the photo named after its id (`<id>.jpg`), from an
 * eager `import.meta.glob` of the photo directory. Throws for a thing without
 * a photo and for a photo that is not 1:1, the shape the grid tile and the
 * viewer are laid out for.
 */
export const pairWithPhotos = <
  T extends { id: string },
  P extends { width: number; height: number },
>(
  things: readonly T[],
  modules: Readonly<Record<string, { default: P }>>,
): { thing: T; photo: P }[] => {
  const photos = new Map(
    Object.entries(modules).map(([path, module]) => [
      path.slice(path.lastIndexOf("/") + 1, -".jpg".length),
      module.default,
    ]),
  );

  const pairs = things.flatMap((thing) => {
    const photo = photos.get(thing.id);
    return photo === undefined ? [] : [{ thing, photo }];
  });
  if (pairs.length < things.length) {
    const missing = things.filter(({ id }) => !photos.has(id)).map(({ id }) => id);
    throw new Error(`Things without a photo (<id>.jpg): ${missing.join(", ")}`);
  }

  const lopsided = pairs
    .filter(({ photo }) => photo.width !== photo.height)
    .map(({ thing }) => thing.id);
  if (lopsided.length > 0) {
    throw new Error(`Thing photos must be square (1:1): ${lopsided.join(", ")}`);
  }

  return pairs;
};

/** Position as the viewer counter prints it: 1 → "01". */
export const formatIndex = (position: number): string => String(position).padStart(2, "0");

export const clampIndex = (index: number, length: number): number =>
  Math.max(0, Math.min(index, length - 1));

/** Index of the slide whose start offset is closest to the scroll position; -1 when there are none. */
export const nearestIndex = (offsets: readonly number[], position: number): number => {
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
export const thingIdFromHash = (hash: string, ids: ReadonlySet<string>): string | undefined => {
  try {
    const id = decodeURIComponent(hash.replace(/^#/u, ""));
    return ids.has(id) ? id : undefined;
  } catch {
    return undefined;
  }
};
