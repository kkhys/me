import type { AskDigest, AskMonth } from "#/features/ask/types";

/* Shape checks for the day and month JSON the dialog fetches, which arrive
   untyped. Written by hand: the zod schema in content.config.ts describes
   the run files, not these endpoints, and would put zod in the dialog's
   chunk. */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const hasStrings = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  isRecord(value) && keys.every((key) => typeof value[key] === "string");

const isArrayOf = (value: unknown, guard: (entry: unknown) => boolean): boolean =>
  Array.isArray(value) && value.every((entry: unknown) => guard(entry));

const isItem = (value: unknown): boolean =>
  hasStrings(value, [
    "anchor",
    "title",
    "original",
    "source",
    "group",
    "url",
    "category",
    "summary",
    "detail",
  ]);

const isHighlight = (value: unknown): boolean =>
  hasStrings(value, ["title", "source", "reason", "anchor"]);

export const isAskDigest = (value: unknown): value is AskDigest =>
  hasStrings(value, ["date", "headline", "lead"]) &&
  isArrayOf(value.highlights, isHighlight) &&
  isArrayOf(value.items, isItem);

const isDayHighlight = (value: unknown): boolean =>
  hasStrings(value, ["title", "source", "anchor"]) && typeof value.score === "number";

const isCounts = (value: unknown): boolean =>
  isRecord(value) && Object.values(value).every((count) => typeof count === "number");

const isDay = (value: unknown): boolean =>
  hasStrings(value, ["date", "headline", "lead"]) &&
  isArrayOf(value.highlights, isDayHighlight) &&
  typeof value.total === "number" &&
  isCounts(value.categories);

export const isAskMonth = (value: unknown): value is AskMonth =>
  hasStrings(value, ["month"]) && isArrayOf(value.days, isDay);
