/**
 * Returns a new array with its elements shuffled using the Fisher-Yates
 * algorithm. The input array is not mutated.
 */
export const shuffleArray = <T>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    // Swap through one-element slices: an indexed read is `T | undefined`,
    // while `slice` and `splice` keep the element type.
    const picked = shuffled.slice(j, j + 1);
    shuffled.splice(j, 1, ...shuffled.splice(i, 1, ...picked));
  }
  return shuffled;
};
