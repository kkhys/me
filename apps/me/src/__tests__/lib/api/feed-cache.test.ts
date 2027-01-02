import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { readFeedCache, writeFeedCache } from "#/lib/api/feed-cache";
import type { FeedCache } from "#/lib/api/feed-cache";

vi.mock("node:fs", () => ({
  readFileSync: vi.fn<typeof readFileSync>(),
  writeFileSync: vi.fn<typeof writeFileSync>(),
  mkdirSync: vi.fn<typeof mkdirSync>(),
}));

const mockReadFileSync = vi.mocked(readFileSync);
const mockWriteFileSync = vi.mocked(writeFileSync);
const mockMkdirSync = vi.mocked(mkdirSync);

const validCache: FeedCache = {
  fetchedAt: 1_700_000_000_000,
  etag: '"abc123"',
  lastModified: "Sun, 31 May 2026 05:56:28 GMT",
  xml: "<rss></rss>",
};

describe("readFeedCache", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return null on cache miss (file not found)", () => {
    mockReadFileSync.mockImplementation(() => {
      throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
    });

    expect(readFeedCache("rss")).toBeNull();
  });

  it("should return parsed cache for a valid file", () => {
    mockReadFileSync.mockReturnValue(JSON.stringify(validCache));

    expect(readFeedCache("rss")).toStrictEqual(validCache);
  });

  it("should treat corrupt JSON as a miss instead of throwing", () => {
    mockReadFileSync.mockReturnValue("{ not valid json");

    expect(readFeedCache("rss")).toBeNull();
  });

  it("should return null when required fields are missing", () => {
    mockReadFileSync.mockReturnValue(JSON.stringify({ etag: '"x"' }));

    expect(readFeedCache("rss")).toBeNull();
  });
});

describe("writeFeedCache", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should create the cache directory and serialize the entry", () => {
    writeFeedCache("zenn", validCache);

    expect(mockMkdirSync).toHaveBeenCalledWith(expect.stringContaining("note-feeds"), {
      recursive: true,
    });
    expect(mockWriteFileSync).toHaveBeenCalledWith(
      expect.stringContaining("zenn.json"),
      JSON.stringify(validCache),
      "utf8",
    );
  });
});
