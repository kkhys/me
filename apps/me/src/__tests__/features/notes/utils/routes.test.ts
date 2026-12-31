import { describe, expect, test } from "vite-plus/test";
import {
  extractNoteId,
  isLaterFeedPage,
  isOwnSiteUrl,
  NOTES_PATH,
  postPath,
  tagPath,
} from "#/features/notes/utils/routes";

describe("note routes", () => {
  test("live under /notes", () => {
    expect(NOTES_PATH).toBe("/notes");
    expect(postPath("01kamfkgq06rsnxh0aqart3bp1")).toBe("/notes/posts/01kamfkgq06rsnxh0aqart3bp1");
    expect(tagPath("tech")).toBe("/notes/tags/tech");
  });
});

describe("isLaterFeedPage", () => {
  test("matches the pages after the first, of the feed and of a tag", () => {
    expect(isLaterFeedPage("/notes/2")).toBe(true);
    expect(isLaterFeedPage("/notes/44")).toBe(true);
    expect(isLaterFeedPage("/notes/tags/running/3")).toBe(true);
  });

  test("leaves the first pages and the notes themselves", () => {
    expect(isLaterFeedPage("/notes")).toBe(false);
    expect(isLaterFeedPage("/notes/tags/running")).toBe(false);
    expect(isLaterFeedPage("/notes/posts/01kte3fpyrvvp63r8yqg7sxjdj")).toBe(false);
  });

  // A tag may be all digits; its first page is still indexable.
  test("does not mistake a numeric tag for a page number", () => {
    expect(isLaterFeedPage("/notes/tags/2026")).toBe(false);
    expect(isLaterFeedPage("/notes/tags/2026/2")).toBe(true);
  });

  test("ignores the other sections' pagination, which stays indexable", () => {
    expect(isLaterFeedPage("/blog/2")).toBe(false);
    expect(isLaterFeedPage("/blog/tags/sewing/2")).toBe(false);
  });
});

describe("extractNoteId", () => {
  test("reads the id off a note's address on this site", () => {
    expect(extractNoteId("https://kkhys.me/notes/posts/01kte3fpyrvvp63r8yqg7sxjdj")).toBe(
      "01kte3fpyrvvp63r8yqg7sxjdj",
    );
  });

  test("reads the id off the address the note had on memo.kkhys.me", () => {
    expect(extractNoteId("https://memo.kkhys.me/posts/01kte3fpyrvvp63r8yqg7sxjdj")).toBe(
      "01kte3fpyrvvp63r8yqg7sxjdj",
    );
    expect(extractNoteId("http://memo.kkhys.me/posts/01kte3fpyrvvp63r8yqg7sxjdj")).toBe(
      "01kte3fpyrvvp63r8yqg7sxjdj",
    );
  });

  test("lowercases the id, the form the collection stores", () => {
    expect(extractNoteId("https://kkhys.me/notes/posts/01KTE3FPYRVVP63R8YQG7SXJDJ")).toBe(
      "01kte3fpyrvvp63r8yqg7sxjdj",
    );
  });

  test("returns null for anything that is not a note page", () => {
    expect(extractNoteId("https://example.com/posts/abc123")).toBeNull();
    expect(extractNoteId("https://kkhys.me/blog/posts/abc123")).toBeNull();
    expect(extractNoteId("https://kkhys.me/notes/tags/tech")).toBeNull();
    expect(extractNoteId("https://kkhys.me/notes/posts/abc123/")).toBeNull();
    expect(extractNoteId("")).toBeNull();
  });
});

describe("isOwnSiteUrl", () => {
  test("accepts a link to this site", () => {
    expect(isOwnSiteUrl("https://kkhys.me/blog/posts/abc123")).toBe(true);
    expect(isOwnSiteUrl("https://kkhys.me")).toBe(true);
  });

  test("rejects other hosts, subdomains included", () => {
    expect(isOwnSiteUrl("https://example.com/kkhys.me")).toBe(false);
    expect(isOwnSiteUrl("https://lgtm.kkhys.me")).toBe(false);
    expect(isOwnSiteUrl("https://kkhys.me.example.com")).toBe(false);
  });

  test("rejects a string that is not a URL", () => {
    expect(isOwnSiteUrl("not a url")).toBe(false);
  });
});
