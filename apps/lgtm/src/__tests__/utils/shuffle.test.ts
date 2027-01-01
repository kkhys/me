import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { shuffleArray } from "#/utils/shuffle";

const stubRandom = (...values: number[]) => {
  const random = vi.spyOn(Math, "random");
  for (const value of values) random.mockReturnValueOnce(value);
  return random;
};

describe("shuffleArray", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("swaps each position, from the last down, with the one Math.random picks", () => {
    // i=4 picks 0, i=3 picks itself, i=2 picks 1, i=1 picks 0.
    const random = stubRandom(0.1, 0.9, 0.5, 0.3);

    expect(shuffleArray(["a", "b", "c", "d", "e"])).toEqual(["c", "e", "b", "d", "a"]);
    expect(random).toHaveBeenCalledTimes(4);
  });

  it("does not mutate the input", () => {
    stubRandom(0, 0);
    const input = ["a", "b", "c"];

    expect(shuffleArray(input)).toEqual(["b", "c", "a"]);
    expect(input).toEqual(["a", "b", "c"]);
  });

  it("moves undefined elements like any other value", () => {
    stubRandom(0, 0);

    expect(shuffleArray([undefined, "b", "c"])).toEqual(["b", "c", undefined]);
  });

  it("returns short arrays as they are without drawing a random number", () => {
    const random = vi.spyOn(Math, "random");

    expect(shuffleArray([])).toEqual([]);
    expect(shuffleArray(["a"])).toEqual(["a"]);
    expect(random).not.toHaveBeenCalled();
  });
});
