import { describe, expect, it } from "vite-plus/test";
import { isLaterBlogIndexPage } from "#/features/blog/utils/routes";

describe("isLaterBlogIndexPage", () => {
  it.each(["/blog/2", "/en/blog/2", "/blog/12", "/en/blog/3/"])("takes %s for one", (pathname) => {
    expect(isLaterBlogIndexPage(pathname)).toBe(true);
  });

  it.each([
    "/blog",
    "/en/blog",
    "/blog/posts/b103rzx",
    "/en/blog/posts/b103rzx",
    "/blog/categories/tech",
    "/blog/categories/tech/2",
    "/notes/2",
  ])("leaves %s alone", (pathname) => {
    expect(isLaterBlogIndexPage(pathname)).toBe(false);
  });
});
