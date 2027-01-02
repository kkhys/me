/**
 * Filesystem-backed store for notes-content.
 *
 * Reads and writes note directories (`<base>/YYYYMMDD_HHMMSS/index.md` plus
 * numbered images) following the same conventions as the note app's content
 * loader. Kept free of Bun-specific APIs so it can be unit-tested on Node.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ulid } from "ulid";
import type { NoteSummary } from "./note-format";

/** Invalid input from the client, as opposed to an unexpected server failure. */
export class NoteValidationError extends Error {
  public override name = "NoteValidationError";
}

const DATE_TIME_PATTERN =
  /^(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2}) (?<hour>\d{2}):(?<minute>\d{2}):(?<second>\d{2})$/u;
const TAG_PATTERN = /^[a-z0-9_]+$/u;
const ULID_PATTERN = /^[0-9a-hjkmnp-tv-z]{26}$/u;
const IMAGE_FILE_PATTERN = /\.(?:jpg|png)$/u;

export type NoteImageExt = "jpg" | "png";

export interface NoteImageInput {
  data: Uint8Array;
  ext: NoteImageExt;
  /**
   * Read in place of the photo; the note app renders it as the img alt. Blank
   * writes no frontmatter entry, so note announces a numbered placeholder
   * rather than hiding the image behind alt="".
   */
  alt: string;
}

export interface CreateNoteInput {
  body: string;
  createdAt?: string | undefined;
  tag?: string | undefined;
  comment?: string | undefined;
  quote?: string | undefined;
  isDraft?: boolean | undefined;
  hideLinkCard?: boolean | undefined;
  images?: NoteImageInput[] | undefined;
}

export type { NoteSummary } from "./note-format";

const pad = (value: number): string => String(value).padStart(2, "0");

export const formatDateTime = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
  ` ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;

/** Parse a `YYYY-MM-DD HH:mm:ss` string, rejecting impossible dates. */
const parseDateTime = (dateTimeStr: string): Date => {
  const groups = DATE_TIME_PATTERN.exec(dateTimeStr)?.groups;
  if (!groups) {
    throw new NoteValidationError(
      `Invalid datetime format (expected YYYY-MM-DD HH:mm:ss): ${dateTimeStr}`,
    );
  }

  const date = new Date(
    Number(groups.year),
    Number(groups.month) - 1,
    Number(groups.day),
    Number(groups.hour),
    Number(groups.minute),
    Number(groups.second),
  );

  if (formatDateTime(date) !== dateTimeStr) {
    throw new NoteValidationError(`Invalid datetime: ${dateTimeStr}`);
  }

  return date;
};

const dirNameFromDateTime = (dateTimeStr: string): string =>
  dateTimeStr.replaceAll("-", "").replaceAll(":", "").replace(" ", "_");

interface ParsedNoteFile {
  frontmatter: Map<string, string>;
  body: string;
}

const parseNoteFile = (content: string): ParsedNoteFile | undefined => {
  const groups = /^---\n(?<head>[\s\S]*?)\n---\n?(?<body>[\s\S]*)$/u.exec(content)?.groups;
  if (groups?.head === undefined || groups.body === undefined) {
    return undefined;
  }

  const frontmatter = new Map<string, string>();
  for (const line of groups.head.split("\n")) {
    // Only top-level scalars matter here; nested blocks (`images:`) are
    // read by the note app's loader, not by the studio feed.
    if (line.startsWith(" ") || line.startsWith("-")) {
      continue;
    }
    const separator = line.indexOf(":");
    if (separator === -1) {
      continue;
    }
    frontmatter.set(line.slice(0, separator).trim(), line.slice(separator + 1).trim());
  }

  return { frontmatter, body: groups.body.trim() };
};

interface ImageFrontmatter {
  file: string;
  alt: string;
}

// A JSON string literal is a valid YAML double-quoted scalar, so this keeps
// quotes, colons and hashes in the alt from breaking the frontmatter.
const yamlString = (value: string): string => JSON.stringify(value);

const serializeNoteFile = (
  frontmatter: { id: string; createdAt: string; images: ImageFrontmatter[] } & Omit<
    CreateNoteInput,
    "body" | "images"
  >,
  body: string,
): string => {
  const lines = [`id: ${frontmatter.id}`, `createdAt: ${frontmatter.createdAt}`];
  if (frontmatter.tag !== undefined) {
    lines.push(`tag: ${frontmatter.tag}`);
  }
  if (frontmatter.comment !== undefined) {
    lines.push(`comment: ${frontmatter.comment}`);
  }
  if (frontmatter.quote !== undefined) {
    lines.push(`quote: ${frontmatter.quote}`);
  }
  if (frontmatter.isDraft === true) {
    lines.push("isDraft: true");
  }
  if (frontmatter.hideLinkCard === true) {
    lines.push("hideLinkCard: true");
  }
  if (frontmatter.images.length > 0) {
    lines.push("images:");
    for (const image of frontmatter.images) {
      lines.push(`  - file: ${image.file}`, `    alt: ${yamlString(image.alt)}`);
    }
  }

  return `---\n${lines.join("\n")}\n---\n\n${body.trim()}\n`;
};

const validateInput = (input: CreateNoteInput): void => {
  if (input.body.trim() === "") {
    throw new NoteValidationError("Body is required");
  }

  if (input.tag !== undefined && !TAG_PATTERN.test(input.tag)) {
    throw new NoteValidationError(`Invalid tag (allowed: a-z, 0-9, _): ${input.tag}`);
  }

  for (const [field, value] of [
    ["comment", input.comment],
    ["quote", input.quote],
  ] as const) {
    if (value !== undefined && !ULID_PATTERN.test(value)) {
      throw new NoteValidationError(
        `Invalid ${field} target (expected a lowercase ULID): ${value}`,
      );
    }
  }
};

/**
 * Create a note directory with index.md and numbered image files.
 *
 * @returns Summary of the created note
 */
export const createNote = (baseDir: string, input: CreateNoteInput): NoteSummary => {
  validateInput(input);

  const createdAt = input.createdAt ?? formatDateTime(new Date());
  const timestamp = parseDateTime(createdAt).getTime();
  const id = ulid(timestamp).toLowerCase();
  const dirName = dirNameFromDateTime(createdAt);
  const noteDir = join(baseDir, dirName);

  if (existsSync(noteDir)) {
    throw new NoteValidationError(`Note directory already exists: ${dirName}`);
  }

  const body = input.body.trim();
  const images = input.images ?? [];
  // shortcut: two-digit names sort and pass the note schema up to 99 images,
  // widen the padding and the schema's file pattern if a note ever needs more
  const files = images.map((image, index) => ({
    image,
    name: `${String(index + 1).padStart(2, "0")}.${image.ext}`,
  }));

  mkdirSync(noteDir, { recursive: true });
  writeFileSync(
    join(noteDir, "index.md"),
    serializeNoteFile(
      {
        id,
        createdAt,
        tag: input.tag,
        comment: input.comment,
        quote: input.quote,
        isDraft: input.isDraft,
        hideLinkCard: input.hideLinkCard,
        images: files.flatMap(({ image, name }) => {
          const alt = image.alt.trim();
          return alt === "" ? [] : [{ file: name, alt }];
        }),
      },
      body,
    ),
    "utf8",
  );

  for (const { image, name } of files) {
    writeFileSync(join(noteDir, name), image.data);
  }

  return {
    dirName,
    id,
    createdAt,
    body,
    tag: input.tag,
    comment: input.comment,
    quote: input.quote,
    isDraft: input.isDraft ?? false,
    images: files.map(({ name }) => name),
  };
};

/** List all notes under baseDir, newest first. */
export const listNotes = (baseDir: string): NoteSummary[] => {
  if (!existsSync(baseDir)) {
    return [];
  }

  const notes: NoteSummary[] = [];

  for (const entry of readdirSync(baseDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }

    const indexPath = join(baseDir, entry.name, "index.md");
    if (!existsSync(indexPath)) {
      continue;
    }

    const parsed = parseNoteFile(readFileSync(indexPath, "utf8"));
    const id = parsed?.frontmatter.get("id");
    const createdAt = parsed?.frontmatter.get("createdAt");
    if (!parsed || id === undefined || id === "" || createdAt === undefined || createdAt === "") {
      continue;
    }

    const images = readdirSync(join(baseDir, entry.name))
      .filter((file) => IMAGE_FILE_PATTERN.test(file))
      .toSorted((a, b) => a.localeCompare(b));

    notes.push({
      dirName: entry.name,
      id,
      createdAt,
      body: parsed.body,
      tag: parsed.frontmatter.get("tag"),
      comment: parsed.frontmatter.get("comment"),
      quote: parsed.frontmatter.get("quote"),
      isDraft: parsed.frontmatter.get("isDraft") === "true",
      images,
    });
  }

  return notes.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
};
