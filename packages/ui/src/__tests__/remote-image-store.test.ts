import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { Mock } from "vite-plus/test";
import {
  downloadImage,
  installRemoteImageFetch,
  keepForImageStep,
  readStoredImage,
  storeImage,
} from "../remote-image-store";

const URL_A = "https://example.com/a.png";
const BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

type FetchCall = (input: string | URL | Request, options?: RequestInit) => Promise<Response>;

const stubFetch = (implementation: FetchCall): Mock<FetchCall> => {
  const spy = vi.fn<FetchCall>(implementation);
  vi.stubGlobal("fetch", spy);
  return spy;
};

const answering = (bytes: Uint8Array<ArrayBuffer>, init?: ResponseInit): Mock<FetchCall> =>
  stubFetch(() => Promise.resolve(new Response(bytes, init)));

const bytesOf = async (response: Response): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await response.arrayBuffer());

describe("remote image store", () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "remote-image-store-"));
    vi.stubEnv("REMOTE_IMAGE_STORE_DIR", directory);
    vi.spyOn(console, "warn").mockReturnValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    rmSync(directory, { recursive: true, force: true });
  });

  describe("storeImage / readStoredImage", () => {
    it("reads back what was stored, per URL", () => {
      storeImage(URL_A, BYTES);

      expect(readStoredImage(URL_A)).toStrictEqual(BYTES);
      expect(readStoredImage("https://example.com/b.png")).toBeUndefined();
    });

    it("creates the store directory on first use", () => {
      vi.stubEnv("REMOTE_IMAGE_STORE_DIR", join(directory, "nested", "store"));
      storeImage(URL_A, BYTES);

      expect(readStoredImage(URL_A)).toStrictEqual(BYTES);
    });

    it("does not throw when the store cannot be written", () => {
      const file = join(directory, "not-a-directory");
      writeFileSync(file, "");
      vi.stubEnv("REMOTE_IMAGE_STORE_DIR", file);

      expect(() => {
        storeImage(URL_A, BYTES);
      }).not.toThrow();
      expect(readStoredImage(URL_A)).toBeUndefined();
    });
  });

  describe("downloadImage", () => {
    it("returns the bytes the host answers, asking for an image with a timeout", async () => {
      const spy = answering(BYTES);
      const anyAbortSignal: unknown = expect.any(AbortSignal);

      await expect(downloadImage(URL_A)).resolves.toStrictEqual(BYTES);
      expect(spy).toHaveBeenCalledWith(URL_A, {
        headers: { accept: "image/*" },
        signal: anyAbortSignal,
      });
    });

    it("returns nothing for an error status, even when an older copy is stored", async () => {
      storeImage(URL_A, BYTES);
      answering(new Uint8Array(), { status: 404 });

      await expect(downloadImage(URL_A)).resolves.toBeUndefined();
    });

    it("returns nothing, with a warning, when the host cannot be reached", async () => {
      stubFetch(() => Promise.reject(new Error("timed out")));

      await expect(downloadImage(URL_A)).resolves.toBeUndefined();
      expect(console.warn).toHaveBeenCalledWith(expect.stringContaining(URL_A));
    });

    it("falls back to an earlier build's copy when the host cannot be reached", async () => {
      storeImage(URL_A, BYTES);
      stubFetch(() => Promise.reject(new Error("timed out")));

      await expect(downloadImage(URL_A)).resolves.toStrictEqual(BYTES);
      expect(console.warn).not.toHaveBeenCalled();
    });

    it("reaches the network even for a stored URL once the shim is installed", async () => {
      const fresh = new Uint8Array([9, 9, 9]);
      const spy = answering(fresh);
      keepForImageStep(URL_A, BYTES);

      await expect(downloadImage(URL_A)).resolves.toStrictEqual(fresh);
      expect(spy).toHaveBeenCalledOnce();
    });
  });

  describe("installRemoteImageFetch", () => {
    it("answers a GET for a stored URL without the network", async () => {
      const spy = answering(new Uint8Array([0]));
      keepForImageStep(URL_A, BYTES);

      const response = await fetch(URL_A);

      expect(response.status).toBe(200);
      await expect(bytesOf(response)).resolves.toStrictEqual(BYTES);
      expect(response.headers.get("etag")).toMatch(/^"[0-9a-f]{64}"$/u);
      expect(spy).not.toHaveBeenCalled();
    });

    it("answers the Request objects Astro's image step sends", async () => {
      const spy = answering(new Uint8Array([0]));
      keepForImageStep(URL_A, BYTES);

      const response = await fetch(new Request(URL_A), { redirect: "manual" });

      await expect(bytesOf(response)).resolves.toStrictEqual(BYTES);
      await expect(bytesOf(await fetch(new URL(URL_A)))).resolves.toStrictEqual(BYTES);
      expect(spy).not.toHaveBeenCalled();
    });

    it("answers 304 when the caller already holds the same bytes", async () => {
      answering(new Uint8Array([0]));
      keepForImageStep(URL_A, BYTES);
      const stored = await fetch(URL_A);
      const etag = String(stored.headers.get("etag"));

      const revalidated = await fetch(new Request(URL_A, { headers: { "If-None-Match": etag } }));

      expect(revalidated.status).toBe(304);

      const viaInit = await fetch(URL_A, { headers: { "if-none-match": etag } });

      expect(viaInit.status).toBe(304);

      storeImage(URL_A, new Uint8Array([7, 7]));
      const changed = await fetch(URL_A, { headers: { "if-none-match": etag } });

      expect(changed.status).toBe(200);
    });

    it("passes every other request through", async () => {
      const spy = answering(new Uint8Array([5]));
      keepForImageStep(URL_A, BYTES);

      await expect(bytesOf(await fetch("https://example.com/other.png"))).resolves.toStrictEqual(
        new Uint8Array([5]),
      );

      await fetch(URL_A, { method: "POST" });
      await fetch(new Request(URL_A, { method: "HEAD" }));

      expect(spy).toHaveBeenCalledTimes(3);
    });

    it("wraps fetch only once", () => {
      answering(BYTES);
      installRemoteImageFetch();
      const installed = globalThis.fetch;
      installRemoteImageFetch();

      expect(globalThis.fetch).toBe(installed);
    });
  });
});
