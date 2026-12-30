import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Env = { UMAMI_API_KEY?: string; UMAMI_USERNAME?: string; UMAMI_PASSWORD?: string };

const load = async (env: Env) => {
  vi.resetModules();
  vi.doMock("astro:env/server", () => ({
    UMAMI_API_KEY: undefined,
    UMAMI_USERNAME: undefined,
    UMAMI_PASSWORD: undefined,
    ...env,
  }));
  return (await import("#/lib/api/umami")).getTopPages;
};

const answer = (status: number, body?: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) }) as Response;

const urlOf = (call: number) => new URL(String(vi.mocked(fetch).mock.calls[call]?.[0]));
const headersOf = (call: number) => vi.mocked(fetch).mock.calls[call]?.[1]?.headers;

describe("getTopPages", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("asks for the paths of the period with the API key as the bearer token", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(answer(200, [{ x: "/blog/posts/a", y: 12 }]));
    const getTopPages = await load({ UMAMI_API_KEY: "umami_key" });

    expect(await getTopPages(30, 50)).toEqual([{ path: "/blog/posts/a", visitors: 12 }]);

    const url = urlOf(0);
    expect(url.pathname).toMatch(/^\/api\/websites\/[^/]+\/metrics$/u);
    expect(url.searchParams.get("type")).toBe("path");
    expect(url.searchParams.get("limit")).toBe("50");
    expect(Number(url.searchParams.get("endAt")) - Number(url.searchParams.get("startAt"))).toBe(
      30 * 24 * 60 * 60 * 1000,
    );
    expect(headersOf(0)).toEqual({ Authorization: "Bearer umami_key" });
  });

  it("logs in when there is no API key", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(answer(200, { token: "jwt" }))
      .mockResolvedValueOnce(answer(200, []));
    const getTopPages = await load({ UMAMI_USERNAME: "viewer", UMAMI_PASSWORD: "secret" });

    expect(await getTopPages(30, 50)).toEqual([]);
    expect(urlOf(0).pathname).toBe("/api/auth/login");
    expect(vi.mocked(fetch).mock.calls[0]?.[1]?.body).toBe(
      JSON.stringify({ username: "viewer", password: "secret" }),
    );
    expect(headersOf(1)).toEqual({ Authorization: "Bearer jwt" });
  });

  it("falls back to the column name of Umami 2", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(answer(400))
      .mockResolvedValueOnce(answer(200, [{ x: "/", y: 3 }]));
    const getTopPages = await load({ UMAMI_API_KEY: "umami_key" });

    expect(await getTopPages(30, 50)).toEqual([{ path: "/", visitors: 3 }]);
    expect(urlOf(1).searchParams.get("type")).toBe("url");
  });

  it("returns nothing without credentials, and does not fetch", async () => {
    expect(await (await load({}))(30, 50)).toEqual([]);
    expect(await (await load({ UMAMI_USERNAME: "viewer" }))(30, 50)).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ["a refused login", [answer(401)], { UMAMI_USERNAME: "viewer", UMAMI_PASSWORD: "wrong" }],
    ["a refused request", [answer(401)], { UMAMI_API_KEY: "umami_key" }],
    ["neither column name", [answer(400), answer(400)], { UMAMI_API_KEY: "umami_key" }],
    ["an unexpected body", [answer(200, { error: "x" })], { UMAMI_API_KEY: "umami_key" }],
  ] satisfies [string, Response[], Env][])(
    "returns nothing and warns on %s",
    async (_, answers, env) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      for (const response of answers) vi.mocked(fetch).mockResolvedValueOnce(response);

      expect(await (await load(env))(30, 50)).toEqual([]);
      expect(warn).toHaveBeenCalled();
    },
  );

  it("returns nothing and warns when the analytics cannot be reached", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(fetch).mockRejectedValueOnce(new Error("offline"));

    expect(await (await load({ UMAMI_API_KEY: "umami_key" }))(30, 50)).toEqual([]);
    expect(warn).toHaveBeenCalled();
  });

  it("asks once for the same period", async () => {
    vi.mocked(fetch).mockResolvedValue(answer(200, []));
    const getTopPages = await load({ UMAMI_API_KEY: "umami_key" });

    await getTopPages(30, 50);
    await getTopPages(30, 50);

    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
