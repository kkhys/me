import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { Mock } from "vite-plus/test";
import { shuffleArray } from "#/utils/shuffle";

const stubPicks = (length: number, ...picks: number[]): Mock<() => number> => {
  const random = vi.spyOn(Math, "random");
  for (const [step, pick] of picks.entries()) {
    random.mockReturnValueOnce((pick + 0.5) / (length - step));
  }
  return random;
};

describe("shuffleArray", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("swaps each position, from the last down, with the one Math.random picks", () => {
    const random = stubPicks(5, 0, 3, 1, 0);

    expect(shuffleArray(["a", "b", "c", "d", "e"])).toStrictEqual(["c", "e", "b", "d", "a"]);
    expect(random).toHaveBeenCalledTimes(4);
  });

  it("does not mutate the input", () => {
    stubPicks(3, 0, 0);
    const input = ["a", "b", "c"];

    expect(shuffleArray(input)).toStrictEqual(["b", "c", "a"]);
    expect(input).toStrictEqual(["a", "b", "c"]);
  });

  it("moves undefined elements like any other value", () => {
    stubPicks(3, 0, 0);

    expect(shuffleArray([undefined, "b", "c"])).toStrictEqual(["b", "c", undefined]);
  });

  it("returns short arrays as they are without drawing a random number", () => {
    const random = vi.spyOn(Math, "random");

    expect(shuffleArray([])).toStrictEqual([]);
    expect(shuffleArray(["a"])).toStrictEqual(["a"]);
    expect(random).not.toHaveBeenCalled();
  });
});
