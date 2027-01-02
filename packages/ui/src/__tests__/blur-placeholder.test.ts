import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import type { Sharp } from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { blurDataUri, sourcePath } from "../blur-placeholder";

const PREFIX = "data:image/webp;base64,";

const decode = (dataUri: string): Sharp =>
  sharp(Buffer.from(dataUri.slice(PREFIX.length), "base64"));

const solid = (width: number, height: number): Sharp =>
  sharp({ create: { width, height, channels: 3, background: "#3366cc" } });

describe("blurDataUri", () => {
  let dir: string;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "blur-placeholder-"));
  });

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("inlines a 20px-wide webp that keeps the source's ratio", async () => {
    const dataUri = await blurDataUri(await solid(400, 200).png().toBuffer());

    expect(dataUri.startsWith(PREFIX)).toBe(true);

    const { format, width, height } = await decode(dataUri).metadata();

    expect({ format, width, height }).toStrictEqual({ format: "webp", width: 20, height: 10 });
  });

  it("applies the EXIF orientation, so a rotated photo stays upright", async () => {
    const rotated = await solid(400, 200).withMetadata({ orientation: 6 }).jpeg().toBuffer();

    const { width, height } = await decode(await blurDataUri(rotated)).metadata();

    expect({ width, height }).toStrictEqual({ width: 20, height: 40 });
  });

  it("reads a file path and renders it once per build", async () => {
    const path = join(dir, "photo.png");
    await writeFile(path, await solid(100, 100).png().toBuffer());

    const first = blurDataUri(path);

    expect(blurDataUri(path)).toBe(first);

    const dataUri = await first;

    expect(dataUri.startsWith(PREFIX)).toBe(true);
  });

  it("rejects a source sharp cannot decode", async () => {
    await expect(blurDataUri(new TextEncoder().encode("<html></html>"))).rejects.toThrow(
      "unsupported image format",
    );
  });
});

describe("sourcePath", () => {
  it("reads the non-enumerable fsPath Astro sets on an imported image", () => {
    const image = { src: "/_astro/a.hash.jpg", width: 1, height: 1, format: "jpg" };
    Object.defineProperty(image, "fsPath", { value: "/content/a.jpg", enumerable: false });

    expect(sourcePath(image)).toBe("/content/a.jpg");
  });

  it("is undefined for a remote URL or an image without a path", () => {
    expect(sourcePath("https://example.com/a.jpg")).toBeUndefined();
    expect(sourcePath({ src: "/a.jpg" })).toBeUndefined();
    expect(sourcePath(null)).toBeUndefined();
  });
});
