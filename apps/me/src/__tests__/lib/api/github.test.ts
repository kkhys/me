import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

describe("getLastUpdatedTimeByFile", () => {
  let getLastUpdatedTimeByFile: (
    filePath: string,
  ) => Promise<{ lastUpdatedTime: string | undefined }>;

  beforeEach(async () => {
    vi.resetModules();
    vi.stubGlobal("fetch", vi.fn());
    vi.doMock("astro:env/server", () => ({
      GITHUB_ACCESS_TOKEN: "test-token",
    }));
    const mod = await import("#/lib/api/github");
    getLastUpdatedTimeByFile = mod.getLastUpdatedTimeByFile;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns lastUpdatedTime from successful response", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve([{ commit: { committer: { date: "2024-01-15T00:00:00Z" } } }]),
    } as Response);

    const result = await getLastUpdatedTimeByFile("me-content/blog/test.mdx");
    expect(result.lastUpdatedTime).toBe("2024-01-15T00:00:00Z");
  });

  it("returns undefined for empty array response", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve([]),
    } as Response);

    const result = await getLastUpdatedTimeByFile("me-content/blog/empty.mdx");
    expect(result.lastUpdatedTime).toBeUndefined();
    warnSpy.mockRestore();
  });

  it("returns undefined and warns on HTTP error", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 404,
    } as Response);

    const result = await getLastUpdatedTimeByFile("me-content/blog/error.mdx");
    expect(result.lastUpdatedTime).toBeUndefined();
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("returns undefined when GITHUB_ACCESS_TOKEN is not set", async () => {
    vi.resetModules();
    vi.doMock("astro:env/server", () => ({
      GITHUB_ACCESS_TOKEN: undefined,
    }));
    const mod = await import("#/lib/api/github");

    const result = await mod.getLastUpdatedTimeByFile("me-content/blog/no-token.mdx");
    expect(result.lastUpdatedTime).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("caches results (fetch called once for same path)", async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve([{ commit: { committer: { date: "2024-01-15T00:00:00Z" } } }]),
    } as Response);

    await getLastUpdatedTimeByFile("me-content/blog/cached.mdx");
    await getLastUpdatedTimeByFile("me-content/blog/cached.mdx");

    // fetch is called once for this path
    const calls = vi
      .mocked(fetch)
      .mock.calls.filter((call) => (call[0] as string).includes("cached.mdx"));
    expect(calls).toHaveLength(1);
  });
});

const TOKEN = { GITHUB_ACCESS_TOKEN: "test-token" };

const calendar = (weeks: string[][]) => ({
  data: {
    user: {
      contributionsCollection: {
        contributionCalendar: {
          totalContributions: 7,
          weeks: weeks.map((days) => ({
            contributionDays: days.map((contributionLevel) => ({ contributionLevel })),
          })),
        },
      },
    },
  },
});

const load = async (env: { GITHUB_ACCESS_TOKEN: string | undefined } = TOKEN) => {
  vi.resetModules();
  vi.doMock("astro:env/server", () => env);
  return (await import("#/lib/api/github")).getContributions;
};

describe("getContributions", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("maps each day's level to a number, week by week", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve(
          calendar([
            ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE"],
            ["THIRD_QUARTILE", "FOURTH_QUARTILE"],
          ]),
        ),
    } as Response);

    expect(await (await load())("kkhys")).toEqual({
      total: 7,
      weeks: [
        [0, 1, 2],
        [3, 4],
      ],
    });
    expect(fetch).toHaveBeenCalledWith(
      "https://api.github.com/graphql",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("returns undefined without a token, and does not fetch", async () => {
    expect(await (await load({ GITHUB_ACCESS_TOKEN: undefined }))("kkhys")).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns undefined and warns on an HTTP error", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(fetch).mockResolvedValueOnce({ ok: false, status: 401 } as Response);

    expect(await (await load())("kkhys")).toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });

  it("returns undefined and warns on an unexpected body", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ errors: [{ message: "Bad credentials" }] }),
    } as Response);

    expect(await (await load())("kkhys")).toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });

  it("returns undefined and warns when the request fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(fetch).mockRejectedValueOnce(new Error("offline"));

    expect(await (await load())("kkhys")).toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });

  it("asks once per user", async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(calendar([["NONE"]])),
    } as Response);
    const getContributions = await load();

    await getContributions("kkhys");
    await getContributions("kkhys");

    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
