import { UMAMI_API_KEY, UMAMI_PASSWORD, UMAMI_USERNAME } from "astro:env/server";
import { z } from "astro/zod";
import { analytics } from "#/config/site";
import { createCache } from "#/lib/api/cache";

/** A page and the visitors it had. */
export type PageVisits = { path: string; visitors: number };

const metricsSchema = z.array(z.object({ x: z.string(), y: z.number() }));
const loginSchema = z.object({ token: z.string() });

const TIMEOUT_MS = 10_000;
const DAY_MS = 24 * 60 * 60 * 1000;

// Umami 3 calls the column `path`; Umami 2 called it `url` and answers 400 to
// the new name.
const PATH_TYPES = ["path", "url"] as const;

const api = (path: string, init?: RequestInit) =>
  fetch(`${analytics.host}/api${path}`, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });

/** An API key is a bearer token as it is; a login is traded for one. */
const getToken = async (): Promise<string | undefined> => {
  if (UMAMI_API_KEY) return UMAMI_API_KEY;
  if (!UMAMI_USERNAME || !UMAMI_PASSWORD) return undefined;

  const response = await api("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: UMAMI_USERNAME, password: UMAMI_PASSWORD }),
  });

  if (!response.ok) {
    throw new Error(`login answered ${response.status}`);
  }

  return loginSchema.parse(await response.json()).token;
};

const fetchTopPages = async (days: number, limit: number): Promise<PageVisits[]> => {
  try {
    const token = await getToken();
    if (!token) return [];

    const endAt = Date.now();
    const range = { startAt: String(endAt - days * DAY_MS), endAt: String(endAt) };

    for (const type of PATH_TYPES) {
      const params = new URLSearchParams({ ...range, type, limit: String(limit) });
      const response = await api(`/websites/${analytics.websiteId}/metrics?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.status === 400) continue;

      if (!response.ok) {
        throw new Error(`metrics answered ${response.status}`);
      }

      return metricsSchema
        .parse(await response.json())
        .map(({ x, y }) => ({ path: x, visitors: y }));
    }

    throw new Error("metrics accepts neither path nor url");
  } catch (error) {
    // The page that shows these must still build offline and without the secrets.
    console.warn("Failed to fetch the most visited pages:", error);
    return [];
  }
};

const cache = createCache<PageVisits[]>();

/**
 * The most visited pages of the last `days` days, most visited first. Empty
 * without credentials or when the analytics cannot be reached, so the caller
 * leaves the block out.
 */
export const getTopPages = (days: number, limit: number): Promise<PageVisits[]> =>
  cache(`${days}:${limit}`, () => fetchTopPages(days, limit));
