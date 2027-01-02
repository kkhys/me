import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { countIndexablePages, verifyPagefindIndex } from "#/features/search/verify-index";

const dirs: string[] = [];

/** A dist-like tree holding the given files, as a directory URL. */
const dist = (files: string[]): URL => {
  const root = mkdtempSync(join(tmpdir(), "verify-index-"));
  dirs.push(root);
  for (const file of files) {
    const path = join(root, file);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, "");
  }
  return pathToFileURL(`${root}/`);
};

const removeDirs = (): void => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
};

describe("countIndexablePages", () => {
  afterEach(removeDirs);

  it("counts the English post pages once a build has them", async () => {
    const dir = dist([
      "blog/posts/b1dl3tp.html",
      "notes/posts/01abc.html",
      "en/blog/posts/b1dl3tp.html",
      "en/about.html",
    ]);

    await expect(countIndexablePages(dir)).resolves.toBe(3);
  });

  it("fails on a build that has lost its post pages or its note pages", async () => {
    await expect(countIndexablePages(dist(["notes/posts/01abc.html"]))).rejects.toThrow("ENOENT");
    await expect(countIndexablePages(dist(["blog/posts/b1dl3tp.html"]))).rejects.toThrow("ENOENT");
  });

  it("counts the blog post pages and the note pages together", async () => {
    const dir = dist([
      "blog/posts/b1dl3tp.html",
      "blog/posts/b12jxrn.html",
      "notes/posts/01kamfkgq06rsnxh0aqart3bp1.html",
    ]);

    await expect(countIndexablePages(dir)).resolves.toBe(3);
  });

  it("leaves out the feeds, the tag pages and anything that is not a page", async () => {
    const dir = dist([
      "blog.html",
      "blog/posts/b1dl3tp.html",
      "blog/posts/b1dl3tp.png",
      "notes.html",
      "notes/2.html",
      "notes/tags/tech.html",
      "notes/posts/01kamfkgq06rsnxh0aqart3bp1.html",
    ]);

    await expect(countIndexablePages(dir)).resolves.toBe(2);
  });
});

describe("verifyPagefindIndex", () => {
  it("is the shared check, registered as an integration", () => {
    expect(verifyPagefindIndex().name).toBe("verify-pagefind-index");
  });
});
