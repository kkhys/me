import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Metadata } from "@kkhys/ui/link-metadata";
import { afterEach, describe, expect, it } from "vite-plus/test";
import {
  LINK_METADATA_PATH,
  readLinkMetadata,
  writeLinkMetadata,
} from "#/features/notes/lib/link-metadata-cache";

describe("path of the cache (LINK_METADATA_PATH)", () => {
  // The build bundles the module into dist/, so the path must not hang off its
  // own location; it has to land on the submodule from the app root.
  it("should point at the submodule's cache from the app root", () => {
    expect(LINK_METADATA_PATH).toBe(
      fileURLToPath(
        new URL("../../../../../notes-content/data/link-metadata.json", import.meta.url),
      ),
    );
  });
});

const dirs: string[] = [];

const cacheFile = (contents?: string): string => {
  const dir = mkdtempSync(join(tmpdir(), "link-metadata-"));
  dirs.push(dir);
  const path = join(dir, "link-metadata.json");
  if (contents !== undefined) {
    writeFileSync(path, contents, "utf8");
  }
  return path;
};

const removeDirs = (): void => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
};

const IMAGE = "https://example.com/og.png";

describe("readLinkMetadata", () => {
  afterEach(removeDirs);

  it("should expand a stored entry into the fetcher's shape", () => {
    const path = cacheFile(
      JSON.stringify({
        "https://example.com": {
          title: "Example",
          description: "An example",
          icon: "https://example.com/favicon.ico",
          image: IMAGE,
        },
      }),
    );

    expect(readLinkMetadata(path)).toStrictEqual({
      "https://example.com": {
        title: "Example",
        description: "An example",
        icon: "https://example.com/favicon.ico",
        image: { src: IMAGE, width: undefined, height: undefined, alt: undefined },
      },
    });
  });

  it("should leave the optional fields undefined when they are absent", () => {
    const path = cacheFile(JSON.stringify({ "https://example.com": { title: "Example" } }));

    expect(readLinkMetadata(path)["https://example.com"]).toStrictEqual({
      title: "Example",
      description: undefined,
      icon: undefined,
      image: undefined,
    });
  });

  it("should skip an entry without a title so the build retries it", () => {
    const path = cacheFile(
      JSON.stringify({
        "https://empty.example": { description: "No title" },
        "https://ok.example": { title: "Ok" },
      }),
    );

    expect(Object.keys(readLinkMetadata(path))).toStrictEqual(["https://ok.example"]);
  });

  it("should return nothing when the file is missing", () => {
    expect(readLinkMetadata(join(tmpdir(), "no-such-link-metadata.json"))).toStrictEqual({});
  });

  it.each([
    ["broken JSON", "{"],
    ["a JSON array", "[]"],
    ["a JSON scalar", '"nope"'],
  ])("should return nothing for %s", (_label, contents) => {
    expect(readLinkMetadata(cacheFile(contents))).toStrictEqual({});
  });
});

const entry = (title: string | undefined, image?: string): Metadata => ({
  title,
  description: undefined,
  icon: undefined,
  image: image === undefined ? undefined : { src: image, width: "1200", height: "630", alt: "" },
});

const readStored = (path: string): object => {
  const stored: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (typeof stored !== "object" || stored === null) {
    throw new Error(`${path} does not hold a JSON object`);
  }
  return stored;
};

describe("writeLinkMetadata", () => {
  afterEach(removeDirs);

  it("should sort by URL and keep only the image src", () => {
    const path = cacheFile();
    writeLinkMetadata(
      { "https://b.example": entry("B", IMAGE), "https://a.example": entry("A") },
      path,
    );

    const stored = readStored(path);

    expect(stored).toStrictEqual({
      "https://a.example": { title: "A" },
      "https://b.example": { title: "B", image: IMAGE },
    });
    expect(Object.keys(stored)).toStrictEqual(["https://a.example", "https://b.example"]);
  });

  it("should drop an entry the fetcher could not resolve", () => {
    const path = cacheFile();
    writeLinkMetadata({ "https://a.example": entry(undefined) }, path);

    expect(JSON.parse(readFileSync(path, "utf8"))).toStrictEqual({});
  });

  it("should round-trip through readLinkMetadata", () => {
    const path = cacheFile();
    writeLinkMetadata({ "https://a.example": entry("A", IMAGE) }, path);

    expect(readLinkMetadata(path)["https://a.example"]).toStrictEqual({
      title: "A",
      description: undefined,
      icon: undefined,
      image: { src: IMAGE, width: undefined, height: undefined, alt: undefined },
    });
  });
});
