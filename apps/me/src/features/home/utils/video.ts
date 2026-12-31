import type { Video } from "#/lib/api/youtube";
import { hostOf } from "#/utils/host";

interface VideoTile {
  href: string;
  title: string;
  sub: string;
  thumbnail?: string | undefined;
}

export const videoTile = (video: Video | undefined, channelUrl: string): VideoTile =>
  video
    ? { href: video.url, title: video.title, sub: "YouTube", thumbnail: video.thumbnail }
    : { href: channelUrl, title: "YouTube", sub: hostOf(channelUrl) };
