import { describe, expect, it } from "vitest";
import { rankPosts } from "#/features/home/utils/popular";

const posts = [{ id: "a" }, { id: "b" }, { id: "c" }];
const page = (path: string, visitors: number) => ({ path, visitors });

describe("rankPosts", () => {
  it("keeps the posts, most visited first", () => {
    const pages = [
      page("/", 900),
      page("/blog/posts/b", 50),
      page("/notes/posts/b", 40),
      page("/blog/posts/a", 30),
      page("/blog/posts/c", 70),
    ];
    expect(rankPosts(pages, posts, 2)).toEqual([{ id: "c" }, { id: "b" }]);
  });

  it("counts a post once whether or not its address ends in a slash", () => {
    const pages = [
      page("/blog/posts/a/", 30),
      page("/blog/posts/b", 50),
      page("/blog/posts/a", 30),
    ];
    expect(rankPosts(pages, posts, 3)).toEqual([{ id: "a" }, { id: "b" }]);
  });

  it("drops posts that no longer exist and deeper paths", () => {
    const pages = [page("/blog/posts/gone", 99), page("/blog/posts/a/extra", 99)];
    expect(rankPosts(pages, posts, 3)).toEqual([]);
  });
});
