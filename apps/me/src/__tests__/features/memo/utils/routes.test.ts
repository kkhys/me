import { describe, expect, test } from "vitest";
import { extractMemoId, MEMO_PATH, postPath, tagPath } from "#/features/memo/utils/routes";

describe("memo routes", () => {
  test("live under /memo", () => {
    expect(MEMO_PATH).toBe("/memo");
    expect(postPath("01kamfkgq06rsnxh0aqart3bp1")).toBe("/memo/posts/01kamfkgq06rsnxh0aqart3bp1");
    expect(tagPath("tech")).toBe("/memo/tag/tech");
  });
});

describe("extractMemoId", () => {
  test("reads the id off a memo's address on this site", () => {
    expect(extractMemoId("https://kkhys.me/memo/posts/01kte3fpyrvvp63r8yqg7sxjdj")).toBe(
      "01kte3fpyrvvp63r8yqg7sxjdj",
    );
  });

  test("reads the id off the address the memo had on memo.kkhys.me", () => {
    expect(extractMemoId("https://memo.kkhys.me/posts/01kte3fpyrvvp63r8yqg7sxjdj")).toBe(
      "01kte3fpyrvvp63r8yqg7sxjdj",
    );
    expect(extractMemoId("http://memo.kkhys.me/posts/01kte3fpyrvvp63r8yqg7sxjdj")).toBe(
      "01kte3fpyrvvp63r8yqg7sxjdj",
    );
  });

  test("lowercases the id, the form the collection stores", () => {
    expect(extractMemoId("https://kkhys.me/memo/posts/01KTE3FPYRVVP63R8YQG7SXJDJ")).toBe(
      "01kte3fpyrvvp63r8yqg7sxjdj",
    );
  });

  test("returns null for anything that is not a memo page", () => {
    expect(extractMemoId("https://example.com/posts/abc123")).toBeNull();
    expect(extractMemoId("https://kkhys.me/blog/posts/abc123")).toBeNull();
    expect(extractMemoId("https://kkhys.me/memo/tag/tech")).toBeNull();
    expect(extractMemoId("https://kkhys.me/memo/posts/abc123/")).toBeNull();
    expect(extractMemoId("")).toBeNull();
  });
});
