import type { AstroIntegration } from "astro";
import { countFiles, verifyPagefindIndex as verifyIndex } from "@kkhys/search/verify-index";

const isPostPage = (name: string): boolean => name.endsWith(".html");

/* Every blog post page and every note page carries `data-pagefind-body` and
   nothing else does, so the index must cover exactly those; more means the
   attribute vanished and Pagefind fell back to indexing every document. */
export const countIndexablePages = async (dir: URL): Promise<number> => {
  const counts = await Promise.all(
    ["./blog/posts/", "./notes/posts/"].map((path) => countFiles(new URL(path, dir), isPostPage)),
  );
  return counts.reduce((sum, count) => sum + count, 0);
};

export const verifyPagefindIndex = (): AstroIntegration =>
  verifyIndex({ noun: "post and note pages", countPages: countIndexablePages });
