import { extractTag } from "#/features/notes/loaders/rss-parser";
import { createCache } from "#/lib/api/cache";

export interface Video {
  id: string;
  title: string;
  url: string;
  /** 320x180, the one size YouTube serves without letterbox bars for every video. */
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

const fetchLatestVideo = async (channelId: string): Promise<Video | undefined> => {
  try {
    const response = await fetch(
      `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
      { signal: AbortSignal.timeout(10_000) },
    );

    if (!response.ok) {
      console.warn(`Failed to fetch the videos of ${channelId}: ${response.status}`);
      return undefined;
    }

    return parseLatestVideo(await response.text());
  } catch (error) {
    // The page that shows the video must still build offline.
    console.warn(`Failed to fetch the videos of ${channelId}:`, error);
    return undefined;
  }
};

const cache = createCache<Video | undefined>();

/** The channel's newest video, or undefined when the feed cannot be read. */
export const getLatestVideo = (channelId: string): Promise<Video | undefined> =>
  cache(channelId, () => fetchLatestVideo(channelId));
