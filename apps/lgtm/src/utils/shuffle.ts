/**
 * Returns a new array with its elements shuffled using the Fisher-Yates
 * algorithm. The input array is not mutated.
 */
export const shuffleArray = <T>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    // Swap through one-element slices: an indexed read is `T | undefined`,
    // while `slice` and `splice` keep the element type.
    const atJ = shuffled.slice(j, j + 1);
    const atI = shuffled.splice(i, 1, ...atJ);
    shuffled.splice(j, 1, ...atI);
  }
  return shuffled;
};
