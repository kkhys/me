import { get } from "node:https";
import { PassThrough } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { getOnNewConnection } from "#/lib/api/fresh-connection";

vi.mock("node:https", () => ({ get: vi.fn<typeof get>() }));

type Listener = (response: PassThrough & { statusCode: number | undefined }) => void;

const stubGet = () => {
  const requestStandIn = new PassThrough();
  let listener: Listener | undefined;
  vi.mocked(get).mockImplementation(((_url: unknown, _options: unknown, callback: Listener) => {
    listener = callback;
    return requestStandIn;
  }) as never);

  const answer = (statusCode: number | undefined) => {
    const response = Object.assign(new PassThrough(), { statusCode });
    listener?.(response);
    return response;
  };
  return { requestStandIn, answer };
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
      expect.objectContaining({ agent: false }),
      expect.any(Function),
    );
  });

  it("gives the whole request the time it was told, and no more", () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    stubGet();
    void getOnNewConnection("https://example.com/feed", 5000);

    expect(timeout).toHaveBeenCalledExactlyOnceWith(5000);
    expect(vi.mocked(get).mock.calls[0]?.[1]).toMatchObject({
      signal: timeout.mock.results[0]?.value,
    });
    timeout.mockRestore();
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
    before.requestStandIn.emit("error", new Error("ECONNREFUSED"));
    await expect(refused).rejects.toThrow("ECONNREFUSED");

    const during = stubGet();
    const cut = getOnNewConnection("https://example.com/feed", 5000);
    during.answer(200).destroy(new Error("ECONNRESET"));
    await expect(cut).rejects.toThrow("ECONNRESET");
  });

  it("reports a status of 0 for an answer without one", async () => {
    const { answer } = stubGet();
    const pending = getOnNewConnection("https://example.com/feed", 5000);
    answer(undefined).end();

    expect(await pending).toEqual({ status: 0, body: "" });
  });
});
