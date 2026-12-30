import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseLatestVideo } from "#/features/home/lib/youtube";

const feed = (entries: string) => `<feed><title>Channel</title>${entries}</feed>`;
const entry = (id: string, title: string) =>
  `<entry><id>yt:video:${id}</id><yt:videoId>${id}</yt:videoId><title>${title}</title></entry>`;

const load = async () => {
  vi.resetModules();
  return (await import("#/features/home/lib/youtube")).getLatestVideo;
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
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("fetches the channel's feed once", async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      text: () => Promise.resolve(feed(entry("abc", "Title"))),
    } as Response);
    const getLatestVideo = await load();

    expect((await getLatestVideo("UC1"))?.id).toBe("abc");
    await getLatestVideo("UC1");

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(String(vi.mocked(fetch).mock.calls[0]?.[0])).toBe(
      "https://www.youtube.com/feeds/videos.xml?channel_id=UC1",
    );
  });

  it("returns undefined and warns on an HTTP error", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(fetch).mockResolvedValueOnce({ ok: false, status: 404 } as Response);

    expect(await (await load())("UC1")).toBe(undefined);
    expect(warn).toHaveBeenCalled();
  });

  it("returns undefined and warns when the feed cannot be reached", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(fetch).mockRejectedValueOnce(new Error("offline"));

    expect(await (await load())("UC1")).toBe(undefined);
    expect(warn).toHaveBeenCalled();
  });
});
