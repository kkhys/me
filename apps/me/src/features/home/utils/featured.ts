/**
 * The item `key` names. A key that names nothing is an authoring mistake,
 * and throws with the name it looked for.
 */
export const pick = <T>(
  items: readonly T[],
  key: string,
  keyOf: (item: T) => string,
  kind: string,
): T => {
  const item = items.find((candidate) => keyOf(candidate) === key);
  if (item === undefined) {
    throw new Error(`The home page features the ${kind} "${key}", but there is none by that name.`);
  }
  return item;
};
