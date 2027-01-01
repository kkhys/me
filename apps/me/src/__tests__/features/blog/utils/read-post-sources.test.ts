import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { readPostSources } from "#/features/blog/utils/read-post-sources";

const directories: string[] = [];

const blog = (files: Record<string, string>): string => {
  const root = mkdtempSync(join(tmpdir(), "post-sources-"));
  directories.push(root);
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(join(root, file, ".."), { recursive: true });
    writeFileSync(join(root, file), content);
  }
  return root;
};

afterEach(() => {
  for (const directoryName of directories.splice(0))
    rmSync(directoryName, { recursive: true, force: true });
});

describe("readPostSources", () => {
  it("reads each post with its translation, in the order of the directories", () => {
    const root = blog({
      "2026-02-01/index.mdx": "second",
      "2026-01-01/index.mdx": "first",
      "2026-01-01/index.en.mdx": "first in English",
    });

    expect(readPostSources(root)).toEqual([
      { directoryName: "2026-01-01", post: "first", translation: "first in English" },
      { directoryName: "2026-02-01", post: "second", translation: undefined },
    ]);
  });

  it("passes over a directoryName without a post and a file beside the directories", () => {
    const root = blog({ "images/cover.png": "", "README.md": "", "2026-01-01/index.mdx": "post" });

    expect(readPostSources(root).map(({ directoryName }) => directoryName)).toEqual(["2026-01-01"]);
  });
});
