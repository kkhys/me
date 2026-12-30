import { describe, expect, it } from "vitest";
import { pickByKey } from "#/features/home/utils/featured";

const works = [{ slug: "a" }, { slug: "b" }, { slug: "c" }];
const slugOf = ({ slug }: { slug: string }) => slug;

describe("pickByKey", () => {
  it("returns the named items in the order they were named", () => {
    expect(pickByKey(works, ["c", "a"], slugOf, "work")).toEqual([{ slug: "c" }, { slug: "a" }]);
  });

  it("returns nothing for no names", () => {
    expect(pickByKey(works, [], slugOf, "work")).toEqual([]);
  });

  it("throws for a name that matches nothing, and says which", () => {
    expect(() => pickByKey(works, ["a", "gone"], slugOf, "work")).toThrow(
      'The home page features the work "gone", but there is none by that name.',
    );
  });
});
