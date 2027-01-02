import type { getCollection } from "astro:content";
import { beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { mockNotes } from "#/__fixtures__/notes/note-collection";
import type { NoteWithComments } from "#/features/notes/utils/note";

vi.mock("astro:content", () => ({
  getCollection: vi.fn<typeof getCollection>(),
}));

const setNotePinned = (notes: typeof mockNotes, targetId: string) =>
  notes.map((note) =>
    note.data.id === targetId ? { ...note, data: { ...note.data, isPinned: true } } : note,
  );

const makeNote = (id: string): NoteWithComments["note"] => ({
  id: `${id}.md`,
  collection: "notes",
  data: {
    id,
    isDraft: false,
    createdAt: new Date("2025-01-01T00:00:00Z"),
    author: "kkhys",
    hideLinkCard: false,
    isBot: false,
    isPinned: false,
    hideComments: false,
  },
});

describe("getPublishedNotes", () => {
  describe("production environment", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      vi.doUnmock("astro:env/client");
      vi.doMock("astro:env/client", () => ({
        NODE_ENV: "production",
      }));
    });

    test("should return only published notes", async () => {
      const { getCollection } = await import("astro:content");
      vi.mocked(getCollection).mockResolvedValue(mockNotes);

      const { getPublishedNotes } = await import("#/features/notes/utils/note");
      const result = await getPublishedNotes();

      // 6 main notes + 2 quote notes + 3 published comments = 11
      expect(result).toHaveLength(11);
      expect(result.every((note) => !note.data.isDraft)).toBe(true);
    });

    test("should sort notes by createdAt in descending order (newest first)", async () => {
      const { getCollection } = await import("astro:content");
      vi.mocked(getCollection).mockResolvedValue(mockNotes);

      const { getPublishedNotes } = await import("#/features/notes/utils/note");
      const result = await getPublishedNotes();

      expect(result.length).toBeGreaterThan(1);
      const timestamps = result.map((note) => new Date(note.data.createdAt).getTime());
      const sortedDescending = timestamps.toSorted((a, b) => b - a);
      expect(timestamps).toEqual(sortedDescending);
    });

    test("should return newest published note first", async () => {
      const { getCollection } = await import("astro:content");
      vi.mocked(getCollection).mockResolvedValue(mockNotes);

      const { getPublishedNotes } = await import("#/features/notes/utils/note");
      const result = await getPublishedNotes();

      expect(result.length).toBeGreaterThan(0);
      expect(result[0]?.data.id).toBe("rss-b1akmxp");
      expect(result[0]?.data.createdAt).toEqual(new Date("2026-03-09T00:00:00Z"));
    });

    test("should handle empty collection", async () => {
      const { getCollection } = await import("astro:content");
      vi.mocked(getCollection).mockResolvedValue([]);

      const { getPublishedNotes } = await import("#/features/notes/utils/note");
      const result = await getPublishedNotes();

      expect(result).toHaveLength(0);
      expect(result).toEqual([]);
    });

    test("should handle collection with only draft notes", async () => {
      const { getCollection } = await import("astro:content");
      const draftOnlyNotes = mockNotes.filter((note) => note.data.isDraft);
      vi.mocked(getCollection).mockResolvedValue(draftOnlyNotes);

      const { getPublishedNotes } = await import("#/features/notes/utils/note");
      const result = await getPublishedNotes();

      expect(result).toHaveLength(0);
    });

    test("should filter out notes with empty body", async () => {
      const { getCollection } = await import("astro:content");
      vi.mocked(getCollection).mockResolvedValue(mockNotes);

      const { getPublishedNotes } = await import("#/features/notes/utils/note");
      const result = await getPublishedNotes();

      const bodies = result.map((note) => note.body);
      expect(bodies).not.toContain(undefined);
      expect(bodies).not.toContain("");
      const emptyBodyNote = result.find((note) => note.data.id === "note-5");
      expect(emptyBodyNote).toBeUndefined();
    });
  });

  describe("development environment", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      vi.resetModules();
      vi.doUnmock("#/features/notes/utils/note");
      vi.doUnmock("astro:env/client");
    });

    test("should return all notes including drafts", async () => {
      vi.doMock("astro:env/client", () => ({
        NODE_ENV: "development",
      }));

      const { getCollection } = await import("astro:content");
      vi.mocked(getCollection).mockResolvedValue(mockNotes);

      const { getPublishedNotes } = await import("#/features/notes/utils/note");
      const result = await getPublishedNotes();

      // 7 main notes (including 1 draft) + 2 quote notes + 4 comments (including 1 draft) = 13
      expect(result).toHaveLength(13);
      expect(result.some((note) => note.data.isDraft)).toBe(true);
    });

    test("should include draft note in results", async () => {
      vi.doMock("astro:env/client", () => ({
        NODE_ENV: "development",
      }));

      const { getCollection } = await import("astro:content");
      vi.mocked(getCollection).mockResolvedValue(mockNotes);

      const { getPublishedNotes } = await import("#/features/notes/utils/note");
      const result = await getPublishedNotes();

      const draftNote = result.find((note) => note.data.id === "note-3");
      expect(draftNote).toBeDefined();
      expect(draftNote?.data.isDraft).toBe(true);
    });

    test("should filter out notes with empty body even in development", async () => {
      vi.doMock("astro:env/client", () => ({
        NODE_ENV: "development",
      }));

      const { getCollection } = await import("astro:content");
      vi.mocked(getCollection).mockResolvedValue(mockNotes);

      const { getPublishedNotes } = await import("#/features/notes/utils/note");
      const result = await getPublishedNotes();

      const bodies = result.map((note) => note.body);
      expect(bodies).not.toContain(undefined);
      expect(bodies).not.toContain("");
      const emptyBodyNote = result.find((note) => note.data.id === "note-5");
      expect(emptyBodyNote).toBeUndefined();
    });
  });
});

describe("getNotesByTag", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.doUnmock("#/features/notes/utils/note");
    vi.doUnmock("astro:env/client");
    vi.doMock("astro:env/client", () => ({
      NODE_ENV: "production",
    }));
  });

  test("should return notes with the specified tag", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getNotesByTag } = await import("#/features/notes/utils/note");
    const result = await getNotesByTag("tech");

    expect(result).toHaveLength(2);
    expect(result.every(({ main }) => main.data.tag === "tech")).toBe(true);
  });

  test("should return empty array when no notes have the specified tag", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getNotesByTag } = await import("#/features/notes/utils/note");
    const result = await getNotesByTag("nonexistent");

    expect(result).toHaveLength(0);
  });

  test("should only return published notes with the specified tag", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getNotesByTag } = await import("#/features/notes/utils/note");
    const result = await getNotesByTag("tech");

    expect(result).toHaveLength(2);
    expect(result.every(({ main }) => !main.data.isDraft)).toBe(true);
    expect(result.every(({ main }) => main.data.tag === "tech")).toBe(true);
  });

  test("should handle empty collection", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue([]);

    const { getNotesByTag } = await import("#/features/notes/utils/note");
    const result = await getNotesByTag("tech");

    expect(result).toHaveLength(0);
  });
});

describe("getAllTags", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.doUnmock("#/features/notes/utils/note");
    vi.doUnmock("astro:env/client");
    vi.doMock("astro:env/client", () => ({
      NODE_ENV: "production",
    }));
  });

  test("should return all unique tags from published notes", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getAllTags } = await import("#/features/notes/utils/note");
    const result = await getAllTags();

    expect(result).toHaveLength(3);
    expect(result).toContain("tech");
    expect(result).toContain("life");
    expect(result).toContain("work");
  });

  test("should return sorted tags", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getAllTags } = await import("#/features/notes/utils/note");
    const result = await getAllTags();

    expect(result).toEqual(["life", "tech", "work"]);
  });

  test("should not include duplicate tags", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getAllTags } = await import("#/features/notes/utils/note");
    const result = await getAllTags();

    const uniqueTags = Array.from(new Set(result));
    expect(result).toEqual(uniqueTags);
  });

  test("should handle empty collection", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue([]);

    const { getAllTags } = await import("#/features/notes/utils/note");
    const result = await getAllTags();

    expect(result).toHaveLength(0);
    expect(result).toEqual([]);
  });

  test("should not include tags from draft notes in production", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getAllTags } = await import("#/features/notes/utils/note");
    const result = await getAllTags();

    // note-3 is a draft with "tech" tag, but it's excluded in production
    // As a result, "tech" only comes from note-1
    expect(result).toEqual(["life", "tech", "work"]);
  });

  test("should handle notes without tags", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getAllTags } = await import("#/features/notes/utils/note");
    const result = await getAllTags();

    // note-5 has no tag but is handled without error
    expect(result).toHaveLength(3);
  });
});

describe("getMainNotes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.doUnmock("#/features/notes/utils/note");
    vi.doUnmock("astro:env/client");
    vi.doMock("astro:env/client", () => ({
      NODE_ENV: "production",
    }));
  });

  test("should return only main notes (not comments)", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getMainNotes } = await import("#/features/notes/utils/note");
    const result = await getMainNotes();

    expect(result).toHaveLength(8);
    expect(result.every((note) => note.data.comment === undefined)).toBe(true);
  });

  test("should return notes sorted by createdAt in descending order", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getMainNotes } = await import("#/features/notes/utils/note");
    const result = await getMainNotes();

    expect(result[0]?.data.id).toBe("rss-b1akmxp");
    expect(result[1]?.data.id).toBe("quote-2");
    expect(result[2]?.data.id).toBe("quote-1");
    expect(result[3]?.data.id).toBe("note-6");
    expect(result[4]?.data.id).toBe("note-4");
    expect(result[5]?.data.id).toBe("note-2");
    expect(result[6]?.data.id).toBe("oss-gh-labeler");
    expect(result[7]?.data.id).toBe("note-1");
  });

  test("should not include draft notes in production", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getMainNotes } = await import("#/features/notes/utils/note");
    const result = await getMainNotes();

    expect(result.every((note) => !note.data.isDraft)).toBe(true);
  });
});

describe("getCommentsByNoteId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.doUnmock("#/features/notes/utils/note");
    vi.doUnmock("astro:env/client");
    vi.doMock("astro:env/client", () => ({
      NODE_ENV: "production",
    }));
  });

  test("should return comments for a specific note", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getCommentsByNoteId } = await import("#/features/notes/utils/note");
    const result = await getCommentsByNoteId("note-1");

    expect(result).toHaveLength(2);
    expect(result.every((comment) => comment.note.data.comment === "note-1")).toBe(true);
  });

  test("should return comments sorted by createdAt in ascending order (oldest first)", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getCommentsByNoteId } = await import("#/features/notes/utils/note");
    const result = await getCommentsByNoteId("note-1");

    expect(result[0]?.note.data.id).toBe("comment-1");
    expect(result[1]?.note.data.id).toBe("comment-2");
  });

  test("should return empty array when note has no comments", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getCommentsByNoteId } = await import("#/features/notes/utils/note");
    const result = await getCommentsByNoteId("note-4");

    expect(result).toHaveLength(0);
  });

  test("should not include draft comments in production", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getCommentsByNoteId } = await import("#/features/notes/utils/note");
    const result = await getCommentsByNoteId("note-1");

    expect(result.every((comment) => !comment.note.data.isDraft)).toBe(true);
  });
});

describe("getQuotedNote", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.doUnmock("#/features/notes/utils/note");
    vi.doUnmock("astro:env/client");
    vi.doMock("astro:env/client", () => ({
      NODE_ENV: "production",
    }));
  });

  test("should return the quoted note when it exists", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getQuotedNote } = await import("#/features/notes/utils/note");
    const result = await getQuotedNote("note-1");

    expect(result).toBeDefined();
    expect(result?.data.id).toBe("note-1");
  });

  test("should return undefined for non-existent id", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getQuotedNote } = await import("#/features/notes/utils/note");
    const result = await getQuotedNote("non-existent");

    expect(result).toBeUndefined();
  });

  test("should not return a draft note in production", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getQuotedNote } = await import("#/features/notes/utils/note");
    const result = await getQuotedNote("note-3");

    expect(result).toBeUndefined();
  });
});

describe("getNotesWithCommentsAndPinned", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.doUnmock("#/features/notes/utils/note");
    vi.doUnmock("astro:env/client");
    vi.doMock("astro:env/client", () => ({
      NODE_ENV: "production",
    }));
  });

  test("should separate pinned and unpinned notes", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getNotesWithCommentsAndPinned } = await import("#/features/notes/utils/note");
    const { pinned, notes } = await getNotesWithCommentsAndPinned();

    expect(pinned).toHaveLength(1);
    expect(pinned[0]?.main.data.id).toBe("note-4");
    expect(notes.every(({ main }) => !main.data.isPinned)).toBe(true);
  });

  test("should not include pinned notes in unpinned list", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockNotes);

    const { getNotesWithCommentsAndPinned } = await import("#/features/notes/utils/note");
    const { notes } = await getNotesWithCommentsAndPinned();

    const pinnedInUnpinned = notes.find(({ main }) => main.data.id === "note-4");
    expect(pinnedInUnpinned).toBeUndefined();
  });

  test("should sort pinned notes by date descending", async () => {
    const { getCollection } = await import("astro:content");
    const notesWithMultiplePinned = setNotePinned(mockNotes, "note-1");
    vi.mocked(getCollection).mockResolvedValue(notesWithMultiplePinned);

    const { getNotesWithCommentsAndPinned } = await import("#/features/notes/utils/note");
    const { pinned } = await getNotesWithCommentsAndPinned();

    expect(pinned).toHaveLength(2);
    expect(pinned[0]?.main.data.id).toBe("note-4");
    expect(pinned[1]?.main.data.id).toBe("note-1");
  });

  test("should return empty pinned array when no notes are pinned", async () => {
    const { getCollection } = await import("astro:content");
    // Object.assign rather than spread: oxlint's no-map-spread rejects
    // spreading inside map(), and mockNotes is shared with the other tests
    // in this file, so the copies must not alias it.
    const notesWithNoPinned = mockNotes.map((note) =>
      Object.assign({}, note, { data: Object.assign({}, note.data, { isPinned: false }) }),
    );
    vi.mocked(getCollection).mockResolvedValue(notesWithNoPinned);

    const { getNotesWithCommentsAndPinned } = await import("#/features/notes/utils/note");
    const { pinned, notes } = await getNotesWithCommentsAndPinned();

    expect(pinned).toHaveLength(0);
    expect(notes).toHaveLength(8);
  });
});

describe("countTotalComments", () => {
  test("should return 0 for empty array", async () => {
    const { countTotalComments } = await import("#/features/notes/utils/note");
    expect(countTotalComments([])).toBe(0);
  });

  test("should count flat comments", async () => {
    const { countTotalComments } = await import("#/features/notes/utils/note");
    const comments: NoteWithComments[] = [
      { note: makeNote("c1"), comments: [] },
      { note: makeNote("c2"), comments: [] },
      { note: makeNote("c3"), comments: [] },
    ];
    expect(countTotalComments(comments)).toBe(3);
  });

  test("should count nested comments recursively", async () => {
    const { countTotalComments } = await import("#/features/notes/utils/note");
    const comments: NoteWithComments[] = [
      {
        note: makeNote("c1"),
        comments: [
          {
            note: makeNote("c1-1"),
            comments: [{ note: makeNote("c1-1-1"), comments: [] }],
          },
        ],
      },
      { note: makeNote("c2"), comments: [] },
    ];
    // c1 + c1-1 + c1-1-1 + c2 = 4
    expect(countTotalComments(comments)).toBe(4);
  });
});

describe("isFollowedInThread", () => {
  test("should be true for a reply with a later sibling", async () => {
    const { isFollowedInThread } = await import("#/features/notes/utils/note");
    expect(isFollowedInThread(0, 2, false)).toBe(true);
  });

  test("should be false for the last reply of the last branch", async () => {
    const { isFollowedInThread } = await import("#/features/notes/utils/note");
    expect(isFollowedInThread(1, 2, false)).toBe(false);
    expect(isFollowedInThread(0, 1, false)).toBe(false);
  });

  // The end of an earlier branch: no replies and no later sibling, yet the
  // parent's next sibling is rendered right below it.
  test("should be true for the last reply when the parent is followed", async () => {
    const { isFollowedInThread } = await import("#/features/notes/utils/note");
    expect(isFollowedInThread(0, 1, true)).toBe(true);
  });
});
