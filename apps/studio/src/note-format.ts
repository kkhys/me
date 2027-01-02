/**
 * Note formatting rules shared by the server-side store and the browser
 * client. Must stay free of fs and DOM dependencies so both sides (and the
 * Node-based test runner) can import it.
 */

import { toString as mdastToString } from "mdast-util-to-string";
import { remark } from "remark";

export interface NoteSummary {
  dirName: string;
  id: string;
  createdAt: string;
  body: string;
  tag?: string | undefined;
  comment?: string | undefined;
  quote?: string | undefined;
  isDraft: boolean;
  images: string[];
}

export const jsonField = (data: unknown, key: string): unknown => {
  if (typeof data !== "object" || data === null) {
    return undefined;
  }
  const record: Partial<Record<string, unknown>> = data;
  return record[key];
};

const isOptionalString = (value: unknown): boolean =>
  value === undefined || typeof value === "string";

export const isNoteSummary = (value: unknown): value is NoteSummary => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const note: Partial<Record<keyof NoteSummary, unknown>> = value;
  return (
    typeof note.dirName === "string" &&
    typeof note.id === "string" &&
    typeof note.createdAt === "string" &&
    typeof note.body === "string" &&
    isOptionalString(note.tag) &&
    isOptionalString(note.comment) &&
    isOptionalString(note.quote) &&
    typeof note.isDraft === "boolean" &&
    Array.isArray(note.images) &&
    note.images.every((image) => typeof image === "string")
  );
};

const processor = remark();

/** Count the rendered text of a body: markdown syntax is excluded. */
export const countNoteChars = (body: string): number => mdastToString(processor.parse(body)).length;

const MINUTE_PRECISION_LENGTH = 16;

/** Normalize a datetime-local input value to `YYYY-MM-DD HH:mm:ss`. */
export const toCreatedAt = (value: string): string | undefined => {
  if (value === "") {
    return undefined;
  }
  const normalized = value.replace("T", " ");
  return normalized.length === MINUTE_PRECISION_LENGTH ? `${normalized}:00` : normalized;
};
