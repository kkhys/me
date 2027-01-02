import { readFeedCache, writeFeedCache } from "#/lib/api/feed-cache";
import { createCache } from "#/lib/api/cache";
import { getOnNewConnection } from "#/lib/api/fresh-connection";
import { extractTag } from "#/utils/xml";

export interface Video {
  id: string;
  title: string;
  url: string;
  /** 16:9, without the letterbox bars of the 4:3 sizes: 1280x720 where YouTube made one, else 320x180. */
  thumbnail: string;
}

/** The newest entry of a channel's Atom feed, which lists newest first. */
export const parseLatestVideo = (xml: string): Video | undefined => {
  const entry = /<entry>[\s\S]*?<\/entry>/u.exec(xml)?.[0];
  if (entry === undefined) {
    return undefined;
  }

  const id = extractTag(entry, "yt:videoId");
  const title = extractTag(entry, "title");
  if (id === undefined || title === undefined) {
    return undefined;
  }

  return {
    id,
    title,
    url: `https://www.youtube.com/watch?v=${id}`,
    thumbnail: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
  };
};

const THUMBNAIL_TIMEOUT_MS = 10_000;

/**
 * The 1280x720 thumbnail where YouTube made one, else the small one every
 * video has: cropped to a square, that one is stretched on a dense screen.
 * A check that cannot be made is no reason to lose the video.
 */
const sharpThumbnail = async ({ id, thumbnail }: Video): Promise<string> => {
  const sharp = `https://i.ytimg.com/vi/${id}/hq720.jpg`;
  try {
    const { ok } = await fetch(sharp, {
      method: "HEAD",
      signal: AbortSignal.timeout(THUMBNAIL_TIMEOUT_MS),
    });
    return ok ? sharp : thumbnail;
  } catch {
    return thumbnail;
  }
};

const FEED_ATTEMPTS = 5;
const RETRY_DELAY_MS = 1000;
const FEED_TIMEOUT_MS = 5000;
const OK = 200;
const SERVER_ERROR = 500;

/**
 * The channel's feed, or an empty string when it cannot be read. Some of
 * YouTube's servers answer it with a 503 for minutes at a time, so each
 * attempt asks on a new connection, which may reach another of them. A 200
 * whose body is no feed is one more answer of a failing server.
 */
const fetchFeed = async (channelId: string): Promise<string> => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const { status, body } = await getOnNewConnection(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
        FEED_TIMEOUT_MS,
      );
      const answered = status === OK;
      if (answered && body.includes("<feed")) {
        return body;
      }

      console.warn(
        `Failed to fetch the videos of ${channelId}: ${status}${answered ? ", but no feed" : ""}`,
      );
      if (!answered && status < SERVER_ERROR) {
        return "";
      }
    } catch (error) {
      console.warn(`Failed to fetch the videos of ${channelId}:`, error);
    }

    if (attempt === FEED_ATTEMPTS) {
      return "";
    }
    await new Promise((resolve) => {
      setTimeout(resolve, RETRY_DELAY_MS);
    });
  }
};

const cacheKey = (channelId: string): string => `youtube-${channelId}`;

const keepFeed = (channelId: string, xml: string): void => {
  try {
    writeFeedCache(cacheKey(channelId), { fetchedAt: Date.now(), xml });
  } catch (error) {
    console.warn(`Failed to keep the videos of ${channelId}:`, error);
  }
};

const keptVideo = (channelId: string): Video | undefined => {
  const kept = readFeedCache(cacheKey(channelId));
  if (!kept) {
    return undefined;
  }

  console.warn(
    `Using the videos of ${channelId} kept on ${new Date(kept.fetchedAt).toISOString()}`,
  );
  return parseLatestVideo(kept.xml);
};

/**
 * A feed that was read is taken at its word, even when it names no video:
 * the one kept stands in only for a feed that could not be read. Otherwise a
 * video the channel took down would stay on the tile.
 */
const fetchLatestVideo = async (channelId: string): Promise<Video | undefined> => {
  const xml = await fetchFeed(channelId);
  if (xml) {
    keepFeed(channelId, xml);
  }

  const video = xml ? parseLatestVideo(xml) : keptVideo(channelId);
  return video && { ...video, thumbnail: await sharpThumbnail(video) };
};

const cache = createCache<Video | undefined>();

/** The channel's newest video, or undefined when the feed names none, or cannot be read and the one kept names none. */
export const getLatestVideo = async (channelId: string): Promise<Video | undefined> =>
  cache(channelId, async () => fetchLatestVideo(channelId));
