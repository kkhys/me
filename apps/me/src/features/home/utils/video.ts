import type { Video } from "#/lib/api/youtube";
import { hostOf } from "#/utils/host";

interface VideoTile {
  href: string;
  title: string;
  sub: string;
  thumbnail?: string | undefined;
}

/**
 * What the video tile shows: the newest video, or the channel when the feed
 * gave none, so a failed request does not leave a hole in the grid.
 */
export const videoTile = (video: Video | undefined, channelUrl: string): VideoTile =>
  video
    ? { href: video.url, title: video.title, sub: "YouTube", thumbnail: video.thumbnail }
    : { href: channelUrl, title: "YouTube", sub: hostOf(channelUrl) };
