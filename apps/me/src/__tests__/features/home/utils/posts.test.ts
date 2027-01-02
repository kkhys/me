import { describe, expect, it } from "vite-plus/test";
import { coverPath, findByPath, layoutPosts } from "#/features/home/utils/posts";

describe("coverPath", () => {
  it("resolves the first embedded image next to the post file", () => {
    const body = 'Intro.\n\n![alt](./01.jpg "title")\n\n![second](./02.jpg)';

    expect(coverPath("me-content/blog/2026-12-25/index.mdx", body)).toBe(
      "me-content/blog/2026-12-25/01.jpg",
    );
  });

  it("takes the named image instead when one is given", () => {
    expect(coverPath("me-content/blog/a/index.mdx", "![x](./01.jpg)", "04.jpg")).toBe(
      "me-content/blog/a/04.jpg",
    );
    expect(coverPath("me-content/blog/a/index.mdx", "no image", "04.jpg")).toBe(
      "me-content/blog/a/04.jpg",
    );
  });

  it("ignores images that are not files of the post", () => {
    expect(
      coverPath("me-content/blog/a/index.mdx", "![x](https://example.com/a.jpg)"),
    ).toBeUndefined();
  });

  it("returns undefined without a body, an image or a file path", () => {
    expect(coverPath("me-content/blog/a/index.mdx", undefined)).toBeUndefined();
    expect(coverPath("me-content/blog/a/index.mdx", "text only")).toBeUndefined();
    expect(coverPath(undefined, "![x](./01.jpg)")).toBeUndefined();
  });
});

describe("findByPath", () => {
  const modules = { "../../me-content/blog/a/01.jpg": "a", "../../me-content/blog/b/01.jpg": "b" };

  it("matches a glob key by its project-relative tail", () => {
    expect(findByPath(modules, "me-content/blog/b/01.jpg")).toBe("b");
  });

  it("matches whole path segments only", () => {
    expect(findByPath(modules, "blog/b/01.jpg")).toBe("b");
    expect(findByPath(modules, "log/b/01.jpg")).toBeUndefined();
  });

  it("returns undefined for a missing path", () => {
    expect(findByPath(modules, undefined)).toBeUndefined();
    expect(findByPath(modules, "me-content/blog/c/01.jpg")).toBeUndefined();
  });
});

const post = (id: number, cover?: string): { id: number; cover: string | undefined } => ({
  id,
  cover,
});
const ids = (posts: { id: number }[]): number[] => posts.map(({ id }) => id);

describe("layoutPosts", () => {
  it("gives the large tile to the newest post with a cover", () => {
    const layout = layoutPosts([post(1), post(2, "b"), post(3, "c"), post(4), post(5), post(6)]);

    expect(layout.feature?.id).toBe(2);
    expect(ids(layout.wide)).toStrictEqual([1, 3]);
    expect(ids(layout.thin)).toStrictEqual([4, 5]);
  });

  it("takes one post fewer when none has a cover", () => {
    const layout = layoutPosts([1, 2, 3, 4, 5, 6, 7].map((id) => post(id)));

    expect(layout.feature).toBeUndefined();
    expect(ids(layout.wide)).toStrictEqual([1, 2]);
    expect(ids(layout.thin)).toStrictEqual([3, 4]);
  });

  it("does not look for a cover past the newest five", () => {
    const layout = layoutPosts([...[1, 2, 3, 4, 5].map((id) => post(id)), post(6, "f")]);

    expect(layout.feature).toBeUndefined();
  });

  it("copes with fewer posts than tiles", () => {
    expect(layoutPosts([])).toStrictEqual({ feature: undefined, wide: [], thin: [] });

    const layout = layoutPosts([post(1, "a"), post(2)]);

    expect(layout.feature?.id).toBe(1);
    expect(ids(layout.wide)).toStrictEqual([2]);
    expect(layout.thin).toStrictEqual([]);
  });
});
