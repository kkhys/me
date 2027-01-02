import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { readFeedCache, writeFeedCache } from "#/lib/api/feed-cache";
import { getOnNewConnection } from "#/lib/api/fresh-connection";
import { parseLatestVideo } from "#/lib/api/youtube";
import type { getLatestVideo, Video } from "#/lib/api/youtube";

vi.mock("#/lib/api/fresh-connection", () => ({
  getOnNewConnection: vi.fn<typeof getOnNewConnection>(),
}));

vi.mock("#/lib/api/feed-cache", () => ({
  readFeedCache: vi.fn<typeof readFeedCache>(),
  writeFeedCache: vi.fn<typeof writeFeedCache>(),
}));

const feed = (entries: string): string => `<feed><title>Channel</title>${entries}</feed>`;
const entry = (id: string, title: string): string =>
  `<entry><id>yt:video:${id}</id><yt:videoId>${id}</yt:videoId><title>${title}</title></entry>`;

const load = async (): Promise<typeof getLatestVideo> => {
  vi.resetModules();
  const youtube = await import("#/lib/api/youtube");
  return youtube.getLatestVideo;
};

const latest = async (): Promise<Video | undefined> => {
  const video = (await load())("UC1");
  await vi.runAllTimersAsync();
  return video;
};

describe("parseLatestVideo", () => {
  it("reads the first entry, not the channel's own title", () => {
    expect(
      parseLatestVideo(feed(entry("abc", "Tom &amp; Jerry") + entry("old", "Older"))),
    ).toStrictEqual({
      id: "abc",
      title: "Tom & Jerry",
      url: "https://www.youtube.com/watch?v=abc",
      thumbnail: "https://i.ytimg.com/vi/abc/mqdefault.jpg",
    });
  });

  it("returns undefined for a channel without videos or a broken entry", () => {
    expect(parseLatestVideo(feed(""))).toBeUndefined();
    expect(parseLatestVideo(feed("<entry><title>No id</title></entry>"))).toBeUndefined();
  });
});

describe("getLatestVideo", () => {
  const xml = feed(entry("abc", "Title"));
  const answered = { status: 200, body: xml };
  const unavailable = { status: 503, body: "" };
  const kept = { fetchedAt: 0, xml: feed(entry("old", "Kept")) };
  const sharpThumbnailExists = new Response();
  const anyNumber: unknown = expect.any(Number);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(sharpThumbnailExists)),
    );
    vi.spyOn(console, "warn").mockReturnValue(undefined);
    vi.mocked(getOnNewConnection).mockReset().mockResolvedValue(answered);
    vi.mocked(readFeedCache).mockReset().mockReturnValue(null);
    vi.mocked(writeFeedCache).mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reads the channel's feed once, and takes the sharp thumbnail when there is one", async () => {
    const getLatestVideo = await load();

    await expect(getLatestVideo("UC1")).resolves.toMatchObject({
      id: "abc",
      thumbnail: "https://i.ytimg.com/vi/abc/hq720.jpg",
    });

    await getLatestVideo("UC1");

    expect(getOnNewConnection).toHaveBeenCalledExactlyOnceWith(
      "https://www.youtube.com/feeds/videos.xml?channel_id=UC1",
      5000,
    );
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      "https://i.ytimg.com/vi/abc/hq720.jpg",
      expect.objectContaining({ method: "HEAD" }),
    );
  });

  it("keeps the small thumbnail when YouTube has no sharp one", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 404 }));

    const video = await latest();

    expect(video?.thumbnail).toBe("https://i.ytimg.com/vi/abc/mqdefault.jpg");
  });

  it("keeps the video, with the small thumbnail, when the check cannot be made", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("timeout"));

    await expect(latest()).resolves.toMatchObject({
      id: "abc",
      thumbnail: "https://i.ytimg.com/vi/abc/mqdefault.jpg",
    });
  });

  it("asks again, on a new connection, while YouTube answers with a server error", async () => {
    vi.mocked(getOnNewConnection)
      .mockResolvedValueOnce(unavailable)
      .mockRejectedValueOnce(new Error("The operation was aborted due to timeout"))
      .mockResolvedValueOnce(answered);

    await expect(latest()).resolves.toMatchObject({ id: "abc" });
    expect(getOnNewConnection).toHaveBeenCalledTimes(3);
  });

  it("keeps the feed it read for a build that cannot read one", async () => {
    await latest();

    expect(writeFeedCache).toHaveBeenCalledExactlyOnceWith("youtube-UC1", {
      fetchedAt: anyNumber,
      xml,
    });
  });

  it("shows the video of the feed it kept when YouTube stays down", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValue(unavailable);
    vi.mocked(readFeedCache).mockReturnValue(kept);

    await expect(latest()).resolves.toMatchObject({
      id: "old",
      title: "Kept",
      thumbnail: "https://i.ytimg.com/vi/old/hq720.jpg",
    });
    expect(getOnNewConnection).toHaveBeenCalledTimes(5);
    expect(readFeedCache).toHaveBeenCalledWith("youtube-UC1");
    expect(writeFeedCache).not.toHaveBeenCalled();
  });

  it("returns undefined, with a warning, when YouTube stays down and nothing was kept", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValue(unavailable);

    await expect(latest()).resolves.toBeUndefined();
    expect(getOnNewConnection).toHaveBeenCalledTimes(5);
    expect(console.warn).toHaveBeenCalledWith("Failed to fetch the videos of UC1: 503");
  });

  it("does not ask again for an answer that will not change", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValue({ status: 404, body: "" });

    await expect(latest()).resolves.toBeUndefined();
    expect(getOnNewConnection).toHaveBeenCalledOnce();
    expect(console.warn).toHaveBeenCalledWith("Failed to fetch the videos of UC1: 404");
  });

  it("asks again when the answer is no feed, and does not keep it", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValueOnce({
      status: 200,
      body: "<html>Sorry</html>",
    });

    await expect(latest()).resolves.toMatchObject({ id: "abc" });
    expect(getOnNewConnection).toHaveBeenCalledTimes(2);
    expect(writeFeedCache).toHaveBeenCalledExactlyOnceWith("youtube-UC1", {
      fetchedAt: anyNumber,
      xml,
    });
    expect(console.warn).toHaveBeenCalledWith(
      "Failed to fetch the videos of UC1: 200, but no feed",
    );
  });

  it("takes a feed without videos at its word, whatever was kept", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValue({ status: 200, body: feed("") });
    vi.mocked(readFeedCache).mockReturnValue(kept);

    await expect(latest()).resolves.toBeUndefined();
    expect(readFeedCache).not.toHaveBeenCalled();
    expect(writeFeedCache).toHaveBeenCalledExactlyOnceWith("youtube-UC1", {
      fetchedAt: anyNumber,
      xml: feed(""),
    });
  });

  it("prefers the feed it read to the one it kept", async () => {
    vi.mocked(readFeedCache).mockReturnValue(kept);

    await expect(latest()).resolves.toMatchObject({ id: "abc" });
    expect(readFeedCache).not.toHaveBeenCalled();
  });

  it("shows the video of the feed it kept when no attempt gets through", async () => {
    vi.mocked(getOnNewConnection).mockRejectedValue(new Error("ECONNRESET"));
    vi.mocked(readFeedCache).mockReturnValue(kept);

    await expect(latest()).resolves.toMatchObject({ id: "old" });
    expect(getOnNewConnection).toHaveBeenCalledTimes(5);
  });

  it("asks again for any server error", async () => {
    vi.mocked(getOnNewConnection)
      .mockResolvedValueOnce({ status: 500, body: "" })
      .mockResolvedValueOnce({ status: 502, body: "" });

    await expect(latest()).resolves.toMatchObject({ id: "abc" });
    expect(getOnNewConnection).toHaveBeenCalledTimes(3);
  });

  it("waits a second between attempts", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValue(unavailable);
    const video = (await load())("UC1");

    await vi.advanceTimersByTimeAsync(999);

    expect(getOnNewConnection).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(1);

    expect(getOnNewConnection).toHaveBeenCalledTimes(2);

    await vi.runAllTimersAsync();
    await video;
  });

  it("returns undefined for a channel without videos", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValue({ status: 200, body: feed("") });

    await expect(latest()).resolves.toBeUndefined();
    expect(getOnNewConnection).toHaveBeenCalledOnce();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("keeps the video when the feed cannot be written down", async () => {
    vi.mocked(writeFeedCache).mockImplementation(() => {
      throw new Error("EACCES");
    });

    await expect(latest()).resolves.toMatchObject({ id: "abc" });
    expect(console.warn).toHaveBeenCalledWith(
      "Failed to keep the videos of UC1:",
      new Error("EACCES"),
    );
  });
});
