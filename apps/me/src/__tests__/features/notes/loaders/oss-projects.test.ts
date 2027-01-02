import { describe, expect, it } from "vite-plus/test";
import { generateOssEntryId } from "#/features/notes/loaders/note-loader";

describe("generateOssEntryId", () => {
  it("should generate oss-prefixed id from slug", () => {
    expect(generateOssEntryId("gh-labeler")).toBe("oss-gh-labeler");
  });

  it("should be idempotent for same slug", () => {
    const id1 = generateOssEntryId("gh-labeler");
    const id2 = generateOssEntryId("gh-labeler");

    expect(id1).toBe(id2);
  });

  it("should generate different ids for different slugs", () => {
    const id1 = generateOssEntryId("gh-labeler");
    const id2 = generateOssEntryId("jetbrains-ai-co-author");

    expect(id1).not.toBe(id2);
  });
});
