/**
 * The items named by `keys`, in the order of the keys. A key that names
 * nothing is an authoring mistake, and throws with the name it looked for.
 */
export const pickByKey = <T>(
  items: readonly T[],
  keys: readonly string[],
  keyOf: (item: T) => string,
  kind: string,
): T[] =>
  keys.map((key) => {
    const item = items.find((candidate) => keyOf(candidate) === key);
    if (item === undefined) {
      throw new Error(
        `The home page features the ${kind} "${key}", but there is none by that name.`,
      );
    }
    return item;
  });
