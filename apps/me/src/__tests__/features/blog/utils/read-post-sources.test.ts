import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { readContentPostSources, readPostSources } from "#/features/blog/utils/read-post-sources";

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

const cleanUp = (): void => {
  vi.unstubAllEnvs();
  for (const directoryName of directories.splice(0)) {
    rmSync(directoryName, { recursive: true, force: true });
  }
};

describe("readPostSources", () => {
  afterEach(cleanUp);

  it("reads each post with its translation, in the order of the directories", () => {
    const root = blog({
      "2026-02-01/index.mdx": "second",
      "2026-01-01/index.mdx": "first",
      "2026-01-01/index.en.mdx": "first in English",
    });

    expect(readPostSources(root)).toStrictEqual([
      { directoryName: "2026-01-01", post: "first", translation: "first in English" },
      { directoryName: "2026-02-01", post: "second", translation: undefined },
    ]);
  });

  it("passes over a directoryName without a post and a file beside the directories", () => {
    const root = blog({ "images/cover.png": "", "README.md": "", "2026-01-01/index.mdx": "post" });

    expect(readPostSources(root).map(({ directoryName }) => directoryName)).toStrictEqual([
      "2026-01-01",
    ]);
  });
});

describe("readContentPostSources", () => {
  afterEach(cleanUp);

  it("reads the fixture posts under USE_FIXTURE_DATA", () => {
    vi.stubEnv("USE_FIXTURE_DATA", "true");

    expect(readContentPostSources().map(({ directoryName }) => directoryName)).toContain(
      "sample-post",
    );
  });

  it("reads nothing where the content is not checked out", () => {
    vi.stubEnv("USE_FIXTURE_DATA", "");

    expect(readContentPostSources(blog({}))).toStrictEqual([]);
  });
});
