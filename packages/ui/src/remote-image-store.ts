import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Remote images a build has already downloaded, kept on disk so that Astro's
 * image step never has to reach their hosts again.
 *
 * A link card validates its og:image and favicon while the page renders, and
 * Astro then fetches the same URLs a second time when it generates the
 * optimised files. That second fetch has no fallback: one host that times out
 * or answers 5xx at that moment fails the whole build, long after the card
 * rendered fine. So the render-time download is the only one that reaches the
 * network (with a timeout, and a card without an image when it fails), its
 * bytes are stored here, and `installRemoteImageFetch` answers Astro's later
 * requests for a stored URL from the store.
 *
 * The store outlives a build on purpose. A page the incremental build did not
 * render again still has its remote images revalidated by Astro; those are
 * answered from here too (an ETag match is a 304), and a download that fails
 * falls back to the bytes of an earlier build.
 *
 * Files, not memory: Astro may render pages in prerender workers while the
 * image step runs in the main process.
 */

const DOWNLOAD_TIMEOUT_MS = 15_000;
const SHIM = Symbol.for("@kkhys/ui/remote-image-fetch");

// The call signature alone: the runtime's `typeof fetch` carries static
// members (bun's `preconnect`) a wrapper has no reason to reimplement.
type Fetch = (
  input: Parameters<typeof globalThis.fetch>[0],
  init?: Parameters<typeof globalThis.fetch>[1],
) => Promise<Response>;
type ShimmedFetch = Fetch & { [SHIM]?: Fetch };

const storeDir = (): string =>
  process.env.REMOTE_IMAGE_STORE_DIR ??
  join(process.cwd(), "node_modules", ".cache", "remote-images");

const sha256 = (value: string | Uint8Array): string =>
  createHash("sha256").update(value).digest("hex");

const pathFor = (url: string): string => join(storeDir(), sha256(url));

/** The stored bytes of a URL, if a build has downloaded it. */
export const readStoredImage = (url: string): Uint8Array | undefined => {
  try {
    return new Uint8Array(readFileSync(pathFor(url)));
  } catch {
    return undefined;
  }
};

/** Keeps the bytes of a URL for Astro's image step. Never throws: an unwritable store only costs the fallback. */
export const storeImage = (url: string, bytes: Uint8Array): void => {
  try {
    mkdirSync(storeDir(), { recursive: true });
    // Written beside the target and renamed, so a concurrent reader never
    // sees half a file.
    const path = pathFor(url);
    const temporary = `${path}.${process.pid}.tmp`;
    writeFileSync(temporary, bytes);
    renameSync(temporary, path);
  } catch {
    // The image step falls back to the network for this URL.
  }
};

/** The fetch that reaches the network, whether or not the shim is installed. */
const networkFetch = (): Fetch => {
  const current: ShimmedFetch = globalThis.fetch;
  return current[SHIM] ?? current;
};

/**
 * Downloads an image for validation while a page renders. Returns its bytes,
 * the bytes an earlier build stored when the host cannot be reached now, or
 * `undefined` when there is nothing usable: the caller then renders without
 * the image instead of failing.
 */
export const downloadImage = async (url: string): Promise<Uint8Array | undefined> => {
  try {
    const response = await networkFetch()(url, {
      headers: { accept: "image/*" },
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    });
    // A definite answer from the host (404, 403) replaces whatever was stored.
    if (!response.ok) {
      return undefined;
    }
    return new Uint8Array(await response.arrayBuffer());
  } catch (error) {
    // Unreachable or too slow: an earlier build's copy is better than none.
    const stored = readStoredImage(url);
    if (!stored) {
      console.warn(`[remote-image] skipped ${url}: ${String(error)}`);
    }
    return stored;
  }
};

const requestOf = (
  input: Parameters<Fetch>[0],
  init: Parameters<Fetch>[1],
): { url: string; method: string; ifNoneMatch: string | null } => {
  if (typeof input === "string" || input instanceof URL) {
    return {
      url: String(input),
      method: init?.method ?? "GET",
      ifNoneMatch: new Headers(init?.headers).get("if-none-match"),
    };
  }
  return {
    url: input.url,
    method: init?.method ?? input.method,
    ifNoneMatch: new Headers(init?.headers ?? input.headers).get("if-none-match"),
  };
};

/**
 * Wraps `globalThis.fetch` so a GET for a stored URL is answered from the
 * store. Every other request goes to the network untouched. Idempotent.
 */
export const installRemoteImageFetch = (): void => {
  const original = globalThis.fetch;
  const current: ShimmedFetch = original;
  if (current[SHIM]) {
    return;
  }

  const shim: Fetch = (input, init) => {
    const { url, method, ifNoneMatch } = requestOf(input, init);
    const bytes = method.toUpperCase() === "GET" ? readStoredImage(url) : undefined;
    if (!bytes) {
      return current(input, init);
    }

    // No freshness lifetime: Astro revalidates on every build, and the ETag
    // lets it keep the files it already generated while the bytes are the same.
    const etag = `"${sha256(bytes)}"`;
    const headers = { etag, "cache-control": "no-cache" };
    return Promise.resolve(
      ifNoneMatch === etag
        ? new Response(null, { status: 304, headers })
        : new Response(Buffer.from(bytes), { status: 200, headers }),
    );
  };
  // The original's own members (Bun's `fetch.preconnect`) move to the shim too.
  globalThis.fetch = Object.assign(shim, original, { [SHIM]: current });
};

/** Stores a validated image and makes sure this process answers Astro's image step from the store. */
export const keepForImageStep = (url: string, bytes: Uint8Array): void => {
  storeImage(url, bytes);
  installRemoteImageFetch();
};
