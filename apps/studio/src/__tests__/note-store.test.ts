import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ulid } from "ulid";
import { createNote, formatDateTime, listNotes } from "../note-store";

let baseDir: string;

beforeEach(() => {
  baseDir = mkdtempSync(join(tmpdir(), "studio-note-"));
});

afterEach(() => {
  rmSync(baseDir, { recursive: true, force: true });
});

const writeNoteFixture = (dirName: string, content: string, images: string[] = []): void => {
  const dir = join(baseDir, dirName);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.md"), content, "utf-8");
  for (const image of images) {
    writeFileSync(join(dir, image), Buffer.from([0xff]));
  }
};

describe("createNote", () => {
  it("creates a directory with frontmatter and body", () => {
    const note = createNote(baseDir, {
      body: "Hello, world.",
      createdAt: "2026-07-04 12:34:56",
    });

    expect(note.dirName).toBe("20260704_123456");
    expect(note.id).toMatch(/^[0-9a-hjkmnp-tv-z]{26}$/u);

    const content = readFileSync(join(baseDir, "20260704_123456", "index.md"), "utf-8");
    expect(content).toBe(
      `---\nid: ${note.id}\ncreatedAt: 2026-07-04 12:34:56\n---\n\nHello, world.\n`,
    );
  });

  it("writes optional frontmatter fields in schema order", () => {
    const parent = "01kw9kgfn8zsvt3dftz9kemfv9";
    const note = createNote(baseDir, {
      body: "Reply body",
      createdAt: "2026-07-04 12:00:00",
      tag: "boxing",
      comment: parent,
      isDraft: true,
      hideLinkCard: true,
    });

    const content = readFileSync(join(baseDir, note.dirName, "index.md"), "utf-8");
    expect(content).toBe(
      `---\nid: ${note.id}\ncreatedAt: 2026-07-04 12:00:00\ntag: boxing\ncomment: ${parent}\nisDraft: true\nhideLinkCard: true\n---\n\nReply body\n`,
    );
  });

  it("writes images as zero-padded numbered files with their alt in the frontmatter", () => {
    const note = createNote(baseDir, {
      body: "With images",
      createdAt: "2026-07-04 12:00:00",
      images: [
        { data: new Uint8Array([1]), ext: "jpg", alt: "干し芋の袋" },
        { data: new Uint8Array([2]), ext: "png", alt: ' 値段: "1,200円" # 税込 ' },
      ],
    });

    expect(note.images).toEqual(["01.jpg", "02.png"]);
    const files = readdirSync(join(baseDir, note.dirName)).toSorted();
    expect(files).toEqual(["01.jpg", "02.png", "index.md"]);

    const content = readFileSync(join(baseDir, note.dirName, "index.md"), "utf-8");
    expect(content).toBe(
      `---\nid: ${note.id}\ncreatedAt: 2026-07-04 12:00:00\nimages:\n  - file: 01.jpg\n    alt: "干し芋の袋"\n  - file: 02.png\n    alt: "値段: \\"1,200円\\" # 税込"\n---\n\nWith images\n`,
    );
  });

  it("writes no frontmatter entry for an image with a blank alt", () => {
    const note = createNote(baseDir, {
      body: "x",
      createdAt: "2026-07-04 12:00:00",
      images: [
        { data: new Uint8Array([1]), ext: "jpg", alt: "ok" },
        { data: new Uint8Array([2]), ext: "jpg", alt: "  " },
      ],
    });

    expect(note.images).toEqual(["01.jpg", "02.jpg"]);
    expect(readFileSync(join(baseDir, note.dirName, "index.md"), "utf-8")).toBe(
      `---\nid: ${note.id}\ncreatedAt: 2026-07-04 12:00:00\nimages:\n  - file: 01.jpg\n    alt: "ok"\n---\n\nx\n`,
    );
  });

  it("omits the images key when every alt is blank", () => {
    const note = createNote(baseDir, {
      body: "x",
      createdAt: "2026-07-04 12:00:00",
      images: [{ data: new Uint8Array([1]), ext: "jpg", alt: "" }],
    });

    expect(note.images).toEqual(["01.jpg"]);
    expect(readFileSync(join(baseDir, note.dirName, "index.md"), "utf-8")).toBe(
      `---\nid: ${note.id}\ncreatedAt: 2026-07-04 12:00:00\n---\n\nx\n`,
    );
  });

  it("defaults createdAt to now", () => {
    const before = formatDateTime(new Date());
    const note = createNote(baseDir, { body: "Now" });

    expect(note.createdAt >= before).toBe(true);
    expect(note.createdAt).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/u);
    expect(existsSync(join(baseDir, note.dirName, "index.md"))).toBe(true);
  });

  it("derives the ULID from the createdAt timestamp", () => {
    const note = createNote(baseDir, {
      body: "Timestamped",
      createdAt: "2026-06-24 20:35:56",
    });

    // The 10-char ULID prefix encodes the createdAt instant, so it matches a
    // ULID generated from the same local time. Both sides use the local Date
    // constructor, keeping the assertion timezone-independent (createNote
    // parses createdAt as local wall-clock time).
    const expectedPrefix = ulid(new Date(2026, 5, 24, 20, 35, 56).getTime())
      .slice(0, 10)
      .toLowerCase();
    expect(note.id.slice(0, 10)).toBe(expectedPrefix);
  });

  it("rejects an empty body", () => {
    expect(() => createNote(baseDir, { body: "   " })).toThrow("Body is required");
  });

  it("rejects a body over 500 rendered characters", () => {
    expect(() => createNote(baseDir, { body: "a".repeat(501) })).toThrow(
      "Character count exceeds the limit: 501",
    );
  });

  it("allows markdown syntax overhead beyond 500 raw characters", () => {
    const body = `[${"a".repeat(500)}](https://example.com)`;
    expect(() => createNote(baseDir, { body, createdAt: "2026-07-04 12:00:00" })).not.toThrow();
  });

  it("rejects an invalid tag", () => {
    expect(() => createNote(baseDir, { body: "x", tag: "Boxing" })).toThrow("Invalid tag");
  });

  it("rejects invalid comment and quote targets", () => {
    expect(() => createNote(baseDir, { body: "x", comment: "not-a-ulid" })).toThrow(
      "Invalid comment target",
    );
    expect(() => createNote(baseDir, { body: "x", quote: "not-a-ulid" })).toThrow(
      "Invalid quote target",
    );
  });

  it("rejects more than 4 images", () => {
    const images = Array.from({ length: 5 }, () => ({
      data: new Uint8Array([1]),
      ext: "jpg" as const,
      alt: "x",
    }));
    expect(() => createNote(baseDir, { body: "x", images })).toThrow("Too many images");
  });

  it("rejects an invalid datetime", () => {
    expect(() => createNote(baseDir, { body: "x", createdAt: "2026-13-01 00:00:00" })).toThrow(
      "Invalid datetime",
    );
    expect(() => createNote(baseDir, { body: "x", createdAt: "2026/07/04" })).toThrow(
      "Invalid datetime format",
    );
  });

  it("rejects a duplicate directory", () => {
    createNote(baseDir, { body: "first", createdAt: "2026-07-04 12:00:00" });
    expect(() => createNote(baseDir, { body: "second", createdAt: "2026-07-04 12:00:00" })).toThrow(
      "already exists",
    );
  });
});

describe("listNotes", () => {
  it("returns an empty list for a missing directory", () => {
    expect(listNotes(join(baseDir, "nope"))).toEqual([]);
  });

  it("parses frontmatter, collects images, and sorts newest first", () => {
    writeNoteFixture(
      "20260101_000000",
      "---\nid: 01aaaaaaaaaaaaaaaaaaaaaaaa\ncreatedAt: 2026-01-01 00:00:00\ntag: idea\n---\n\nOld note\n",
    );
    writeNoteFixture(
      "20260201_000000",
      '---\nid: 01bbbbbbbbbbbbbbbbbbbbbbbb\ncreatedAt: 2026-02-01 00:00:00\nisDraft: true\nimages:\n  - file: 01.jpg\n    alt: "tag: not a tag"\n---\n\nNew note\n',
      ["02.png", "01.jpg"],
    );

    const notes = listNotes(baseDir);

    expect(notes.map((note) => note.id)).toEqual([
      "01bbbbbbbbbbbbbbbbbbbbbbbb",
      "01aaaaaaaaaaaaaaaaaaaaaaaa",
    ]);
    expect(notes[0]).toMatchObject({
      dirName: "20260201_000000",
      body: "New note",
      isDraft: true,
      tag: undefined,
      images: ["01.jpg", "02.png"],
    });
    expect(notes[1]).toMatchObject({ tag: "idea", isDraft: false, images: [] });
  });

  it("skips directories without a parseable index.md", () => {
    mkdirSync(join(baseDir, "empty-dir"));
    writeNoteFixture("20260101_000000", "no frontmatter here");

    expect(listNotes(baseDir)).toEqual([]);
  });

  it("ignores stray files in the note directory", () => {
    writeFileSync(join(baseDir, ".DS_Store"), "");

    expect(listNotes(baseDir)).toEqual([]);
  });

  it("ignores frontmatter lines without a colon", () => {
    writeNoteFixture(
      "20260101_000000",
      "---\nid: 01aaaaaaaaaaaaaaaaaaaaaaaa\nstray line\ncreatedAt: 2026-01-01 00:00:00\n---\n\nBody\n",
    );

    expect(listNotes(baseDir).map((note) => note.body)).toEqual(["Body"]);
  });

  it("round-trips a note written by createNote", () => {
    const created = createNote(baseDir, {
      body: "Round trip",
      createdAt: "2026-07-04 12:00:00",
      tag: "test_tag",
      quote: "01kw9kgfn8zsvt3dftz9kemfv9",
      images: [{ data: new Uint8Array([1]), ext: "jpg", alt: "a photo" }],
    });

    const [note] = listNotes(baseDir);
    expect(note).toEqual(created);
  });
});
