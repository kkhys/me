import { describe, expect, it } from "vite-plus/test";
import { pick } from "#/features/home/utils/featured";

const works = [{ slug: "a" }, { slug: "b" }];
const slugOf = ({ slug }: { slug: string }): string => slug;

describe("pick", () => {
  it("returns the named item", () => {
    expect(pick(works, "b", slugOf, "work")).toStrictEqual({ slug: "b" });
  });

  it("throws for a name that matches nothing, and says which", () => {
    expect(() => pick(works, "gone", slugOf, "work")).toThrow(
      'The home page features the work "gone", but there is none by that name.',
    );
  });
});
