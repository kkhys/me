import { readFileSync } from "node:fs";
import type { Loader, LoaderContext } from "astro/loaders";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import type { MarkdownRenderer } from "@astrojs/markdown-remark";
import { me } from "#/config/site";
import { BLOG_RSS_FEED_URL } from "../config/constants";
import { resolveNoteContentBase } from "../config/content-path";
import { noteMarkdownProcessor } from "../lib/markdown";
import { readFeedCache, writeFeedCache } from "#/lib/api/feed-cache";
import { generateRssEntryId, parseRssItems } from "./rss-parser";

const RSS_FETCH_TIMEOUT_MS = 10_000;
const NOT_MODIFIED = 304;
const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60_000;
const DEFAULT_FEED_CACHE_TTL_MINUTES = 10;

// Skip the network entirely when a cached feed is younger than this.
// Beyond the TTL we still revalidate cheaply via conditional requests (304).
const parseTtlMinutes = (): number => {
  const raw = Number(process.env.FEED_CACHE_TTL_MINUTES);
  return Number.isFinite(raw) && raw >= 0 ? raw : DEFAULT_FEED_CACHE_TTL_MINUTES;
};
const FEED_CACHE_TTL_MS = parseTtlMinutes() * MS_PER_MINUTE;

const BLOG_BOT_AUTHOR = "blog-feed";
const ZENN_BOT_AUTHOR = "zenn-feed";
const OSS_BOT_AUTHOR = "oss-project";
const OSS_PROJECTS_PATH = "notes-content/data/oss-projects.json";

// The glob loader renders an entry with whatever `config.markdown` its context
// carries, so handing it the note processor in place of the site's is what
// keeps the blog's plugins away from notes. `renderNote` fails the build if a
// note ever arrives rendered by another pipeline.
const withNoteMarkdown = (context: LoaderContext): LoaderContext => ({
  ...context,
  config: {
    ...context.config,
    markdown: { ...context.config.markdown, processor: noteMarkdownProcessor },
  },
});

const ossProjectsSchema = z.array(
  z.object({
    slug: z.string().min(1),
    name: z.string().min(1),
    url: z.url(),
    // ISO 8601
    createdAt: z.string().min(1),
  }),
);

interface RssFeedSource {
  feedUrl: string;
  author: string;
  idPrefix: string;
}

export const generateOssEntryId = (slug: string): string => `oss-${slug}`;

const RSS_FEED_SOURCES: RssFeedSource[] = [
  { feedUrl: BLOG_RSS_FEED_URL, author: BLOG_BOT_AUTHOR, idPrefix: "rss" },
  { feedUrl: me.zenn.feed, author: ZENN_BOT_AUTHOR, idPrefix: "zenn" },
];

type FeedLogger = LoaderContext["logger"];

// Fetch the feed XML, using a TTL cache + conditional requests to avoid
// re-downloading unchanged feeds on every build. Returns undefined only when
// the feed is unreachable and no cached copy exists.
const fetchFeedXml = async (
  feedUrl: string,
  cacheKey: string,
  logger: FeedLogger,
): Promise<string | undefined> => {
  const cached = readFeedCache(cacheKey);
  const now = Date.now();

  // Within TTL: serve straight from cache, no network request.
  if (cached && now - cached.fetchedAt < FEED_CACHE_TTL_MS) {
    const ageSec = Math.round((now - cached.fetchedAt) / MS_PER_SECOND);
    logger.info(`Using cached feed ${feedUrl} (age ${ageSec}s)`);
    return cached.xml;
  }

  const headers: Record<string, string> = {};
  if (cached?.etag !== undefined && cached.etag !== "") {
    headers["If-None-Match"] = cached.etag;
  }
  if (cached?.lastModified !== undefined && cached.lastModified !== "") {
    headers["If-Modified-Since"] = cached.lastModified;
  }

  let response: Response;
  try {
    response = await fetch(feedUrl, {
      headers,
      signal: AbortSignal.timeout(RSS_FETCH_TIMEOUT_MS),
    });
  } catch (error) {
    // Network error / timeout: prefer a stale cache over losing the feed.
    const reason = error instanceof Error ? error.message : String(error);
    if (cached) {
      logger.warn(`RSS fetch errored for ${feedUrl} (${reason}), falling back to stale cache`);
      return cached.xml;
    }
    throw error;
  }

  // Not modified: refresh the TTL window and reuse the cached body.
  if (response.status === NOT_MODIFIED && cached) {
    writeFeedCache(cacheKey, { ...cached, fetchedAt: now });
    logger.info(`Feed not modified ${feedUrl} (304), using cache`);
    return cached.xml;
  }

  if (!response.ok) {
    if (cached) {
      logger.warn(
        `RSS fetch failed for ${feedUrl} (status ${response.status}), falling back to stale cache`,
      );
      return cached.xml;
    }
    logger.warn(`RSS fetch failed for ${feedUrl} (status ${response.status})`);
    return undefined;
  }

  const xml = await response.text();
  const etag = response.headers.get("etag");
  const lastModified = response.headers.get("last-modified");
  writeFeedCache(cacheKey, {
    fetchedAt: now,
    xml,
    ...(etag !== null && etag !== "" ? { etag } : {}),
    ...(lastModified !== null && lastModified !== "" ? { lastModified } : {}),
  });
  logger.info(`Fetched fresh feed ${feedUrl}`);
  return xml;
};

interface BotEntry {
  id: string;
  body: string;
  createdAt: Date;
}

// Shared upsert sequence for bot-generated entries (RSS feeds, OSS projects):
// prune stale ids under the prefix, then parse, digest, and render each entry,
// skipping unchanged ones so cached renders survive rebuilds.
const upsertBotEntries = async (
  context: LoaderContext,
  renderer: MarkdownRenderer,
  {
    idPrefix,
    author,
    label,
    entries,
  }: {
    idPrefix: string;
    author: string;
    label: string;
    entries: BotEntry[];
  },
): Promise<void> => {
  const { store, logger } = context;

  const prefix = `${idPrefix}-`;
  const freshIds = new Set(entries.map((entry) => entry.id));
  for (const [id] of store.entries()) {
    if (id.startsWith(prefix) && !freshIds.has(id)) {
      store.delete(id);
    }
  }

  let loaded = 0;
  for (const entry of entries) {
    try {
      const data = await context.parseData({
        id: entry.id,
        data: {
          id: entry.id,
          createdAt: entry.createdAt,
          isDraft: false,
          author,
          hideLinkCard: false,
          isBot: true,
        },
      });

      const digest = context.generateDigest(data);

      // Skip rendering if the entry hasn't changed
      if (store.get(entry.id)?.digest === digest) {
        loaded += 1;
        continue;
      }

      const { code, metadata } = await renderer.render(entry.body);
      store.set({
        id: entry.id,
        data,
        body: entry.body,
        rendered: { html: code, metadata },
        digest,
      });
      loaded += 1;
    } catch (error) {
      logger.warn(
        `Skipping ${label} entry ${entry.id}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  logger.info(`Loaded ${loaded} ${label} entries`);
};

const loadRssFeed = async (
  context: LoaderContext,
  renderer: MarkdownRenderer,
  { feedUrl, author, idPrefix }: RssFeedSource,
): Promise<void> => {
  const { logger } = context;

  try {
    const xml = await fetchFeedXml(feedUrl, idPrefix, logger);
    if (xml === undefined) {
      return;
    }

    const items = parseRssItems(xml);

    await upsertBotEntries(context, renderer, {
      idPrefix,
      author,
      label: `RSS (${feedUrl})`,
      entries: items.map((item) => ({
        id: generateRssEntryId(item.guid, idPrefix),
        body: `${item.title}\n\n${item.link}`,
        createdAt: new Date(item.pubDate),
      })),
    });
  } catch (error) {
    logger.warn(
      `Failed to fetch RSS feed ${feedUrl}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
};

export const noteLoader = (): Loader => {
  const useFixtures = process.env.USE_FIXTURE_DATA === "true";
  const globLoader = glob({
    pattern: "**/index.md",
    base: `${resolveNoteContentBase(useFixtures)}/notes`,
  });

  return {
    name: "note-loader",
    load: async (context) => {
      // Delegate to glob loader for markdown notes
      await globLoader.load(withNoteMarkdown(context));

      // Skip RSS fetch in fixture mode
      if (useFixtures) {
        return;
      }

      const { logger } = context;
      // A bot entry is a title and a URL: no images to resolve, no code to
      // highlight.
      const renderer = await noteMarkdownProcessor.createRenderer({ syntaxHighlight: false });

      // Load RSS-based bot feeds (blog, Zenn)
      for (const source of RSS_FEED_SOURCES) {
        await loadRssFeed(context, renderer, source);
      }

      // Load OSS project entries
      try {
        const ossProjects = ossProjectsSchema.parse(
          JSON.parse(readFileSync(OSS_PROJECTS_PATH, "utf8")),
        );

        await upsertBotEntries(context, renderer, {
          idPrefix: "oss",
          author: OSS_BOT_AUTHOR,
          label: "OSS project",
          entries: ossProjects.map((project) => ({
            id: generateOssEntryId(project.slug),
            body: `${project.name}\n\n${project.url}`,
            createdAt: new Date(project.createdAt),
          })),
        });
      } catch (error) {
        logger.warn(
          `Failed to load OSS projects: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    },
  };
};
