import { get } from "node:https";
import { PassThrough } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getOnNewConnection } from "#/lib/api/fresh-connection";

vi.mock("node:https", () => ({ get: vi.fn<typeof get>() }));

type Listener = (response: PassThrough & { statusCode: number | undefined }) => void;

/** Stands in for `https.get`: hands back the request, and the response once `answer` is called. */
const stubGet = () => {
  // A stream stands in for the request: it emits, and it can be destroyed.
  const request = new PassThrough();
  vi.spyOn(request, "destroy").mockReturnThis();
  let listener: Listener | undefined;
  vi.mocked(get).mockImplementation(((_url: unknown, _options: unknown, callback: Listener) => {
    listener = callback;
    return request;
  }) as never);

  const answer = (statusCode: number | undefined) => {
    const response = Object.assign(new PassThrough(), { statusCode });
    listener?.(response);
    return response;
  };
  return { request, answer };
};

describe("getOnNewConnection", () => {
  beforeEach(() => {
    vi.mocked(get).mockReset();
  });

  it("asks without an agent, so no connection is kept for the next call", async () => {
    const { answer } = stubGet();
    const pending = getOnNewConnection("https://example.com/feed", 5000);
    answer(200).end("<feed>ok</feed>");

    expect(await pending).toEqual({ status: 200, body: "<feed>ok</feed>" });
    expect(get).toHaveBeenCalledExactlyOnceWith(
      "https://example.com/feed",
      { agent: false, timeout: 5000 },
      expect.any(Function),
    );
  });

  it("puts a body that arrives in pieces back together", async () => {
    const { answer } = stubGet();
    const pending = getOnNewConnection("https://example.com/feed", 5000);
    const response = answer(503);
    response.write("Service ");
    response.end("Unavailable");

    expect(await pending).toEqual({ status: 503, body: "Service Unavailable" });
  });

  it("rejects when the connection fails, before or during the answer", async () => {
    const before = stubGet();
    const refused = getOnNewConnection("https://example.com/feed", 5000);
    before.request.emit("error", new Error("ECONNREFUSED"));
    await expect(refused).rejects.toThrow("ECONNREFUSED");

    const during = stubGet();
    const cut = getOnNewConnection("https://example.com/feed", 5000);
    during.answer(200).emit("error", new Error("ECONNRESET"));
    await expect(cut).rejects.toThrow("ECONNRESET");
  });

  it("gives up on a request that gets no answer in time", () => {
    const { request } = stubGet();
    void getOnNewConnection("https://example.com/feed", 5000).catch(() => {});
    request.emit("timeout");

    expect(request.destroy).toHaveBeenCalledExactlyOnceWith(new Error("No answer in 5000ms"));
  });

  it("reports a status of 0 for an answer without one", async () => {
    const { answer } = stubGet();
    const pending = getOnNewConnection("https://example.com/feed", 5000);
    answer(undefined).end();

    expect(await pending).toEqual({ status: 0, body: "" });
  });
});
