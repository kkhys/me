import { describe, expect, it } from "vite-plus/test";
import { videoTile } from "#/features/home/utils/video";

const channel = "https://www.youtube.com/@keisuke_life";

describe("videoTile", () => {
  it("leads to the newest video, under its title and beside its thumbnail", () => {
    const video = {
      id: "abc",
      title: "A day in Tokyo",
      url: "https://www.youtube.com/watch?v=abc",
      thumbnail: "https://i.ytimg.com/vi/abc/hq720.jpg",
    };

    expect(videoTile(video, channel)).toStrictEqual({
      href: "https://www.youtube.com/watch?v=abc",
      title: "A day in Tokyo",
      sub: "YouTube",
      thumbnail: "https://i.ytimg.com/vi/abc/hq720.jpg",
    });
  });

  it("leads to the channel when the feed gave no video", () => {
    expect(videoTile(undefined, channel)).toStrictEqual({
      href: channel,
      title: "YouTube",
      sub: "www.youtube.com",
    });
  });
});
