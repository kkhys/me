import { existsSync } from "node:fs";
import type { AstroIntegration } from "astro";
import { countFiles, verifyPagefindIndex as verifyIndex } from "@kkhys/search/verify-index";

const isPostPage = (name: string): boolean => name.endsWith(".html");

/* Every blog post page, in either language, and every note page carries
   `data-pagefind-body` and nothing else does, so the index must cover exactly
   those; more means the attribute vanished and Pagefind fell back to indexing
   every document. */
export const countIndexablePages = async (dir: URL): Promise<number> => {
  const countPostPages = async (path: string): Promise<number> =>
    countFiles(new URL(path, dir), isPostPage);
  const englishPosts = "./en/blog/posts/";
  const counts = await Promise.all([
    countPostPages("./blog/posts/"),
    countPostPages("./notes/posts/"),
    existsSync(new URL(englishPosts, dir)) ? countPostPages(englishPosts) : 0,
  ]);
  return counts.reduce((sum, count) => sum + count, 0);
};

export const verifyPagefindIndex = (): AstroIntegration =>
  verifyIndex({ noun: "post and note pages", countPages: countIndexablePages });
