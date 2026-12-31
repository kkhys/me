import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFeedCache, writeFeedCache } from "#/features/notes/loaders/feed-cache";
import { getOnNewConnection } from "#/lib/api/fresh-connection";
import { parseLatestVideo } from "#/lib/api/youtube";

vi.mock("#/lib/api/fresh-connection", () => ({
  getOnNewConnection: vi.fn<typeof getOnNewConnection>(),
}));

vi.mock("#/features/notes/loaders/feed-cache", () => ({
  readFeedCache: vi.fn<typeof readFeedCache>(() => null),
  writeFeedCache: vi.fn<typeof writeFeedCache>(),
}));

const feed = (entries: string) => `<feed><title>Channel</title>${entries}</feed>`;
const entry = (id: string, title: string) =>
  `<entry><id>yt:video:${id}</id><yt:videoId>${id}</yt:videoId><title>${title}</title></entry>`;

const load = async () => {
  vi.resetModules();
  return (await import("#/lib/api/youtube")).getLatestVideo;
};

/** The channel's video, with every wait between attempts skipped. */
const latest = async () => {
  const video = (await load())("UC1");
  await vi.runAllTimersAsync();
  return video;
};

describe("parseLatestVideo", () => {
  it("reads the first entry, not the channel's own title", () => {
    expect(parseLatestVideo(feed(entry("abc", "Tom &amp; Jerry") + entry("old", "Older")))).toEqual(
      {
        id: "abc",
        title: "Tom & Jerry",
        url: "https://www.youtube.com/watch?v=abc",
        thumbnail: "https://i.ytimg.com/vi/abc/mqdefault.jpg",
      },
    );
  });

  it("returns undefined for a channel without videos or a broken entry", () => {
    expect(parseLatestVideo(feed(""))).toBe(undefined);
    expect(parseLatestVideo(feed("<entry><title>No id</title></entry>"))).toBe(undefined);
  });
});

describe("getLatestVideo", () => {
  const xml = feed(entry("abc", "Title"));
  const answered = { status: 200, body: xml };
  const unavailable = { status: 503, body: "" };
  const kept = { fetchedAt: 0, xml: feed(entry("old", "Kept")) };

  beforeEach(() => {
    vi.useFakeTimers();
    // The one request left to `fetch` is the check for the sharp thumbnail.
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve({ ok: true } as Response)),
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(getOnNewConnection).mockReset();
    vi.mocked(readFeedCache).mockReset().mockReturnValue(null);
    vi.mocked(writeFeedCache).mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reads the channel's feed once, and takes the sharp thumbnail when there is one", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValue(answered);
    const getLatestVideo = await load();

    expect(await getLatestVideo("UC1")).toMatchObject({
      id: "abc",
      thumbnail: "https://i.ytimg.com/vi/abc/hq720.jpg",
    });
    await getLatestVideo("UC1");

    expect(getOnNewConnection).toHaveBeenCalledExactlyOnceWith(
      "https://www.youtube.com/feeds/videos.xml?channel_id=UC1",
      10_000,
    );
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      "https://i.ytimg.com/vi/abc/hq720.jpg",
      expect.objectContaining({ method: "HEAD" }),
    );
  });

  it("keeps the small thumbnail when YouTube has no sharp one", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValue(answered);
    vi.mocked(fetch).mockResolvedValue({ ok: false, status: 404 } as Response);

    expect((await latest())?.thumbnail).toBe("https://i.ytimg.com/vi/abc/mqdefault.jpg");
  });

  it("keeps the video, with the small thumbnail, when the check cannot be made", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValue(answered);
    vi.mocked(fetch).mockRejectedValue(new Error("timeout"));

    expect(await latest()).toMatchObject({
      id: "abc",
      thumbnail: "https://i.ytimg.com/vi/abc/mqdefault.jpg",
    });
  });

  it("asks again, on a new connection, while YouTube answers with a server error", async () => {
    vi.mocked(getOnNewConnection)
      .mockResolvedValueOnce(unavailable)
      .mockRejectedValueOnce(new Error("No answer in 10000ms"))
      .mockResolvedValueOnce(answered);

    expect(await latest()).toMatchObject({ id: "abc" });
    expect(getOnNewConnection).toHaveBeenCalledTimes(3);
  });

  it("keeps the feed it read for a build that cannot read one", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValue(answered);

    await latest();

    expect(writeFeedCache).toHaveBeenCalledExactlyOnceWith("youtube-UC1", {
      fetchedAt: expect.any(Number),
      xml,
    });
  });

  it("shows the video of the feed it kept when YouTube stays down", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValue(unavailable);
    vi.mocked(readFeedCache).mockReturnValue(kept);

    expect(await latest()).toMatchObject({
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

    expect(await latest()).toBe(undefined);
    expect(getOnNewConnection).toHaveBeenCalledTimes(5);
    expect(console.warn).toHaveBeenCalled();
  });

  it("does not ask again for an answer that will not change", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValue({ status: 404, body: "" });

    expect(await latest()).toBe(undefined);
    expect(getOnNewConnection).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalled();
  });

  it("does not replace the feed it kept with one that has no video", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValue({ status: 200, body: feed("") });
    vi.mocked(readFeedCache).mockReturnValue(kept);

    expect(await latest()).toMatchObject({ id: "old" });
    expect(writeFeedCache).not.toHaveBeenCalled();
  });

  it("returns undefined for a channel without videos", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValue({ status: 200, body: feed("") });

    expect(await latest()).toBe(undefined);
    expect(getOnNewConnection).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("keeps the video when the feed cannot be written down", async () => {
    vi.mocked(getOnNewConnection).mockResolvedValue(answered);
    vi.mocked(writeFeedCache).mockImplementation(() => {
      throw new Error("EACCES");
    });

    expect(await latest()).toMatchObject({ id: "abc" });
    expect(console.warn).toHaveBeenCalled();
  });
});
