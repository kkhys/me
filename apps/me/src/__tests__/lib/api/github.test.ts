import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { getContributions } from "#/lib/api/github";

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
    ({ getLastUpdatedTimeByFile } = await import("#/lib/api/github"));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns lastUpdatedTime from successful response", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json([{ commit: { committer: { date: "2024-01-15T00:00:00Z" } } }]),
    );

    const result = await getLastUpdatedTimeByFile("me-content/blog/test.mdx");

    expect(result.lastUpdatedTime).toBe("2024-01-15T00:00:00Z");
  });

  it("returns undefined for empty array response", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockReturnValue(undefined);
    vi.mocked(fetch).mockResolvedValueOnce(Response.json([]));

    const result = await getLastUpdatedTimeByFile("me-content/blog/empty.mdx");

    expect(result.lastUpdatedTime).toBeUndefined();

    warnSpy.mockRestore();
  });

  it("returns undefined and warns on HTTP error", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockReturnValue(undefined);
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 404 }));

    const result = await getLastUpdatedTimeByFile("me-content/blog/error.mdx");

    expect(result.lastUpdatedTime).toBeUndefined();
    expect(warnSpy).toHaveBeenCalledWith(
      "Failed to fetch last updated time for me-content/blog/error.mdx: 404",
    );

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
    vi.mocked(fetch).mockResolvedValue(
      Response.json([{ commit: { committer: { date: "2024-01-15T00:00:00Z" } } }]),
    );

    await getLastUpdatedTimeByFile("me-content/blog/cached.mdx");
    await getLastUpdatedTimeByFile("me-content/blog/cached.mdx");

    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining("cached.mdx"),
      expect.anything(),
    );
  });
});

const TOKEN = { GITHUB_ACCESS_TOKEN: "test-token" };

interface CalendarBody {
  data: {
    user: {
      contributionsCollection: {
        contributionCalendar: {
          totalContributions: number;
          weeks: { contributionDays: { contributionLevel: string }[] }[];
        };
      };
    };
  };
}

const calendar = (weeks: string[][]): CalendarBody => ({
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

const load = async (
  env: { GITHUB_ACCESS_TOKEN: string | undefined } = TOKEN,
): Promise<typeof getContributions> => {
  vi.resetModules();
  vi.doMock("astro:env/server", () => env);
  const github = await import("#/lib/api/github");
  return github.getContributions;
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
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json(
        calendar([
          ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE"],
          ["THIRD_QUARTILE", "FOURTH_QUARTILE"],
        ]),
      ),
    );

    await expect((await load())("kkhys")).resolves.toStrictEqual({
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
    await expect(
      (await load({ GITHUB_ACCESS_TOKEN: undefined }))("kkhys"),
    ).resolves.toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns undefined and warns on an HTTP error", async () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue(undefined);
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 401 }));

    await expect((await load())("kkhys")).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith("Failed to fetch contributions of kkhys: 401");
  });

  it("returns undefined and warns on an unexpected body", async () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue(undefined);
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({ errors: [{ message: "Bad credentials" }] }),
    );

    await expect((await load())("kkhys")).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith("No contribution data found for kkhys");
  });

  it("returns undefined and warns when the request fails", async () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue(undefined);
    vi.mocked(fetch).mockRejectedValueOnce(new Error("offline"));

    await expect((await load())("kkhys")).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      "Failed to fetch contributions of kkhys:",
      new Error("offline"),
    );
  });

  it("asks once per user", async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json(calendar([["NONE"]])));
    const getContributions = await load();

    await getContributions("kkhys");
    await getContributions("kkhys");

    expect(fetch).toHaveBeenCalledOnce();
  });
});
