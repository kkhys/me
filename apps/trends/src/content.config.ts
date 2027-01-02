import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection } from "astro:content";
import { MAX_INTEREST } from "#/utils/stars";

const item = z.object({
  title: z.string(),
  // Japanese translation of an originally non-Japanese title; "" when the
  // title is already Japanese. Older runs predate the field.
  title_ja: z.string().default(""),
  url: z.url(),
  // Empty when the source has no separate discussion page.
  comments_url: z.string().default(""),
  score: z.number().int().min(0).max(100),
  engagement_label: z.string().default(""),
  category: z.string().default(""),
  interest: z.number().int().min(1).max(MAX_INTEREST),
  summary: z.string().default(""),
  discussion_summary: z.string().default(""),
  // Multi-paragraph summary of the article body itself, for sources without
  // a comment fetcher (GitHub / Zenn; Qiita / dev.to / Hugging Face in
  // older runs). Mutually exclusive with discussion_summary. Older runs
  // predate the field.
  article_summary: z.string().default(""),
  seen_before: z.boolean().default(false),
  extra: z.string().default(""),
});

const service = z.object({
  id: z.string(),
  label: z.string(),
  status: z.enum(["ok", "error", "skipped"]),
  note: z.string().default(""),
  items: z.array(item),
});

// One release-note entry of a product in the updates group. Feeds carry no
// engagement, so there is no score and rows keep publication order.
const update = z.object({
  title: z.string(),
  title_ja: z.string().default(""),
  url: z.url(),
  // Which feed of the product the entry came from ("Claude Code", "Platform",
  // "Forum" ...), rendered as a chip.
  source: z.string().default(""),
  // ISO 8601 provenance; a digest carries what appeared since the previous
  // run, so the site does not render it. "" when the feed dates entries by
  // month only (Slack).
  published_at: z.string().default(""),
  interest: z.number().int().min(1).max(MAX_INTEREST),
  summary: z.string().default(""),
  // The notable changes of an entry that bundles several, in the same
  // multi-paragraph format as the item folds.
  article_summary: z.string().default(""),
});

const product = z.object({
  id: z.string(),
  label: z.string(),
  status: z.enum(["ok", "error", "skipped"]),
  note: z.string().default(""),
  items: z.array(update),
});

const runs = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/runs" }),
  schema: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
    generated_at: z.string(),
    digest: z
      .object({
        headline: z.string(),
        lead: z.string(),
        highlights: z.array(
          z.object({
            title: z.string(),
            title_ja: z.string().default(""),
            url: z.url(),
            service_label: z.string(),
            reason: z.string(),
          }),
        ),
      })
      // Reject retired fields (e.g. action_note) at build time so the
      // publishing skill and this schema cannot silently drift apart.
      .strict(),
    markets: z.array(
      z.object({
        id: z.enum(["japan", "global"]),
        label: z.string(),
        services: z.array(service),
      }),
    ),
    // Product release notes, one entry per product; added 2026-10-24, so
    // older runs rely on the default. A backfilled run writes [].
    updates: z.array(product).default([]),
  }),
});

export const collections = { runs };
