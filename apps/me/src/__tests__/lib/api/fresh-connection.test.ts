import { PassThrough } from "node:stream";
import { assert, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { getOnNewConnection } from "#/lib/api/fresh-connection";

type StandInResponse = PassThrough & { statusCode: number | undefined };
type Listener = (response: StandInResponse) => void;

const get = vi.hoisted(() =>
  vi.fn<(url: string, options: unknown, callback: Listener) => PassThrough>(),
);

vi.mock("node:https", () => ({ get }));

interface GetStub {
  requestStandIn: PassThrough;
  answer: (statusCode: number | undefined) => StandInResponse;
}

const stubGet = (): GetStub => {
  const requestStandIn = new PassThrough();
  let listener: Listener | undefined;
  get.mockImplementation((_url, _options, callback) => {
    listener = callback;
    return requestStandIn;
  });

  const answer = (statusCode: number | undefined): StandInResponse => {
    const response = Object.assign(new PassThrough(), { statusCode });
    listener?.(response);
    return response;
  };
  return { requestStandIn, answer };
};

describe("getOnNewConnection", () => {
  beforeEach(() => {
    get.mockReset();
  });

  it("asks without an agent, so no connection is kept for the next call", async () => {
    const { answer } = stubGet();
    const pending = getOnNewConnection("https://example.com/feed", 5000);
    answer(200).end("<feed>ok</feed>");

    await expect(pending).resolves.toStrictEqual({ status: 200, body: "<feed>ok</feed>" });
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

    const [result] = timeout.mock.results;
    assert(result?.type === "return");

    expect(get.mock.calls[0]?.[1]).toMatchObject({ signal: result.value });

    timeout.mockRestore();
  });

  it("puts a body that arrives in pieces back together", async () => {
    const { answer } = stubGet();
    const pending = getOnNewConnection("https://example.com/feed", 5000);
    const response = answer(503);
    response.write("Service ");
    response.end("Unavailable");

    await expect(pending).resolves.toStrictEqual({ status: 503, body: "Service Unavailable" });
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

    await expect(pending).resolves.toStrictEqual({ status: 0, body: "" });
  });
});
