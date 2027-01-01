import { describe, expect, it } from "vite-plus/test";

import type {
  AskDay,
  AskDayHighlight,
  AskDigest,
  AskHighlight,
  AskItem,
  AskMonth,
} from "#/features/ask/types";
import { isAskDigest, isAskMonth } from "#/features/ask/utils/guards";

const item: AskItem = {
  anchor: "japan-zenn-1",
  title: "Rust の新版",
  original: "",
  source: "Zenn",
  group: "日本",
  url: "https://example.com/japan-zenn-1",
  category: "",
  summary: "Rust 2.0 の話",
  detail: "",
};

const highlight: AskHighlight = { title: "H", source: "HN", reason: "理由", anchor: "" };

const digest: AskDigest = {
  date: "2026-10-24",
  headline: "見出し",
  lead: "概要",
  highlights: [highlight],
  items: [item],
};

const dayHighlight: AskDayHighlight = {
  title: "記事",
  source: "HN",
  anchor: "global-hackernews-1",
  score: 80,
};

const day: AskDay = {
  date: "2026-10-24",
  headline: "見出し",
  lead: "概要",
  highlights: [dayHighlight],
  total: 3,
  categories: { AI: 2, Web: 1 },
};

const month: AskMonth = { month: "2026-10", days: [day] };

/* Every copy of `value` with one of its keys left out: the fixtures are
   typed, so a field added to the types and not to a guard fails here. */
const withoutEachKey = (value: object): [string, object][] =>
  Object.keys(value).map((key) => [
    key,
    Object.fromEntries(Object.entries(value).filter(([name]) => name !== key)),
  ]);

const NOT_OBJECTS = [undefined, null, "2026-10-24", 24, []];

describe("isAskDigest", () => {
  it("accepts a day JSON, with or without rows", () => {
    expect(isAskDigest(digest)).toBe(true);
    expect(isAskDigest({ ...digest, highlights: [], items: [] })).toBe(true);
  });

  it.each(NOT_OBJECTS)("rejects %j", (value) => {
    expect(isAskDigest(value)).toBe(false);
  });

  it.each(withoutEachKey(digest))("rejects a day without %s", (_, broken) => {
    expect(isAskDigest(broken)).toBe(false);
  });

  it.each(withoutEachKey(item))("rejects a row without %s", (_, broken) => {
    expect(isAskDigest({ ...digest, items: [item, broken] })).toBe(false);
  });

  it.each(withoutEachKey(highlight))("rejects a highlight without %s", (_, broken) => {
    expect(isAskDigest({ ...digest, highlights: [broken] })).toBe(false);
  });

  it("rejects fields of another type", () => {
    expect(isAskDigest({ ...digest, date: 20_261_024 })).toBe(false);
    expect(isAskDigest({ ...digest, items: {} })).toBe(false);
    expect(isAskDigest({ ...digest, items: [null] })).toBe(false);
    expect(isAskDigest({ ...digest, highlights: "H" })).toBe(false);
  });
});

describe("isAskMonth", () => {
  it("accepts a month JSON, with or without days", () => {
    expect(isAskMonth(month)).toBe(true);
    expect(isAskMonth({ month: "2026-10", days: [] })).toBe(true);
    expect(isAskMonth({ ...month, days: [{ ...day, highlights: [], categories: {} }] })).toBe(true);
  });

  it.each(NOT_OBJECTS)("rejects %j", (value) => {
    expect(isAskMonth(value)).toBe(false);
  });

  it.each(withoutEachKey(month))("rejects a month without %s", (_, broken) => {
    expect(isAskMonth(broken)).toBe(false);
  });

  it.each(withoutEachKey(day))("rejects a day without %s", (_, broken) => {
    expect(isAskMonth({ ...month, days: [day, broken] })).toBe(false);
  });

  it.each(withoutEachKey(dayHighlight))("rejects a highlight without %s", (_, broken) => {
    expect(isAskMonth({ ...month, days: [{ ...day, highlights: [broken] }] })).toBe(false);
  });

  it("rejects fields of another type", () => {
    const withDay = (fields: object) => ({ ...month, days: [{ ...day, ...fields }] });

    expect(isAskMonth({ ...month, days: {} })).toBe(false);
    expect(isAskMonth(withDay({ total: "3" }))).toBe(false);
    expect(isAskMonth(withDay({ categories: null }))).toBe(false);
    expect(isAskMonth(withDay({ categories: { AI: "2" } }))).toBe(false);
    expect(isAskMonth(withDay({ highlights: [{ ...dayHighlight, score: "80" }] }))).toBe(false);
  });
});
