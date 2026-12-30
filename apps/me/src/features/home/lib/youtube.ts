import { extractTag } from "#/features/notes/loaders/rss-parser";
import { createCache } from "#/lib/api/cache";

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

    const video = parseLatestVideo(await response.text());
    if (!video) return undefined;

    // The small file is all every video has; cropped to a square it is
    // stretched on a dense screen.
    const sharp = `https://i.ytimg.com/vi/${video.id}/hq720.jpg`;
    const { ok } = await fetch(sharp, { method: "HEAD", signal: AbortSignal.timeout(10_000) });
    return ok ? { ...video, thumbnail: sharp } : video;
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
