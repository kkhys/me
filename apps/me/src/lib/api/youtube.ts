import { readFeedCache, writeFeedCache } from "#/features/notes/loaders/feed-cache";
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
  const entry = xml.match(/<entry>[\s\S]*?<\/entry>/u)?.[0];
  const id = entry && extractTag(entry, "yt:videoId");
  const title = entry && extractTag(entry, "title");
  if (!id || !title) return undefined;

  return {
    id,
    title,
    url: `https://www.youtube.com/watch?v=${id}`,
    thumbnail: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
  };
};

/**
 * The 1280x720 thumbnail where YouTube made one, else the small one every
 * video has: cropped to a square, that one is stretched on a dense screen.
 * A check that cannot be made is no reason to lose the video.
 */
const sharpThumbnail = async ({ id, thumbnail }: Video): Promise<string> => {
  const sharp = `https://i.ytimg.com/vi/${id}/hq720.jpg`;
  try {
    const { ok } = await fetch(sharp, { method: "HEAD", signal: AbortSignal.timeout(10_000) });
    return ok ? sharp : thumbnail;
  } catch {
    return thumbnail;
  }
};

const FEED_ATTEMPTS = 5;
const RETRY_DELAY_MS = 1000;

/**
 * The channel's feed. Some of YouTube's servers answer it with a 503 for
 * minutes at a time, so each attempt asks on a new connection, which reaches
 * another of them.
 */
const fetchFeed = async (channelId: string): Promise<string | undefined> => {
  for (let attempt = 1; ; attempt++) {
    try {
      const { status, body } = await getOnNewConnection(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
        10_000,
      );
      if (status === 200) return body;

      console.warn(`Failed to fetch the videos of ${channelId}: ${status}`);
      if (status < 500) return undefined;
    } catch (error) {
      console.warn(`Failed to fetch the videos of ${channelId}:`, error);
    }

    if (attempt === FEED_ATTEMPTS) return undefined;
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
  const video = kept ? parseLatestVideo(kept.xml) : undefined;
  if (kept && video) {
    console.warn(
      `Using the videos of ${channelId} kept on ${new Date(kept.fetchedAt).toISOString()}`,
    );
  }
  return video;
};

/**
 * A feed that names a video is kept on disk, for the build that cannot read
 * one: the channel gains a video rarely, so the one kept is seldom stale.
 */
const fetchLatestVideo = async (channelId: string): Promise<Video | undefined> => {
  const xml = await fetchFeed(channelId);
  const fresh = xml === undefined ? undefined : parseLatestVideo(xml);
  if (xml !== undefined && fresh) keepFeed(channelId, xml);

  const video = fresh ?? keptVideo(channelId);
  return video && { ...video, thumbnail: await sharpThumbnail(video) };
};

const cache = createCache<Video | undefined>();

/** The channel's newest video, or undefined when the feed cannot be read and none was kept. */
export const getLatestVideo = (channelId: string): Promise<Video | undefined> =>
  cache(channelId, () => fetchLatestVideo(channelId));
