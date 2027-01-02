import { GITHUB_ACCESS_TOKEN } from "astro:env/server";
import { z } from "astro/zod";
import { createCache } from "#/lib/api/cache";

interface LastUpdatedTimeData {
  lastUpdatedTime: string | undefined;
}

const commitsSchema = z.array(
  z.object({
    commit: z.object({
      committer: z.object({ date: z.string() }),
    }),
  }),
);

const cache = createCache<LastUpdatedTimeData>();

const fetchLastUpdatedTime = async (filePath: string): Promise<LastUpdatedTimeData> => {
  if (GITHUB_ACCESS_TOKEN === undefined || GITHUB_ACCESS_TOKEN === "") {
    return { lastUpdatedTime: undefined };
  }

  const API_URL = "https://api.github.com/repos/kkhys/me-content/commits?";

  const params = new URLSearchParams({
    path: filePath,
    per_page: "1",
  }).toString();

  const response = await fetch(API_URL + params, {
    headers: { Authorization: `Bearer ${GITHUB_ACCESS_TOKEN}` },
  });

  if (!response.ok) {
    console.warn(`Failed to fetch last updated time for ${filePath}: ${response.status}`);
    return { lastUpdatedTime: undefined };
  }

  const json: unknown = await response.json();
  const parsed = commitsSchema.safeParse(json);

  if (!parsed.success || parsed.data.length === 0) {
    console.warn(`No commit data found for ${filePath}`);
    return { lastUpdatedTime: undefined };
  }

  return {
    lastUpdatedTime: parsed.data[0]?.commit.committer.date,
  };
};

export const getLastUpdatedTimeByFile = async (filePath: string): Promise<LastUpdatedTimeData> =>
  cache(filePath, async () => fetchLastUpdatedTime(filePath));

// GitHub's names for how busy a day was, from nothing to the busiest quarter.
const LEVELS = [
  "NONE",
  "FIRST_QUARTILE",
  "SECOND_QUARTILE",
  "THIRD_QUARTILE",
  "FOURTH_QUARTILE",
] as const;

export type ContributionLevel = 0 | 1 | 2 | 3 | 4;

const LEVEL_PLACES = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
} as const satisfies Record<(typeof LEVELS)[number], ContributionLevel>;

const contributionsSchema = z.object({
  data: z.object({
    user: z.object({
      contributionsCollection: z.object({
        contributionCalendar: z.object({
          totalContributions: z.number(),
          weeks: z.array(
            z.object({
              contributionDays: z.array(
                z.object({
                  contributionLevel: z.enum(LEVELS),
                }),
              ),
            }),
          ),
        }),
      }),
    }),
  }),
});

const CONTRIBUTIONS_QUERY = `query ($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            contributionLevel
          }
        }
      }
    }
  }
}`;

export interface Contributions {
  /** How many there were in the year. */
  total: number;
  /** A week (Sunday first) per entry, oldest first; the last week ends today. */
  weeks: ContributionLevel[][];
}

const contributionsCache = createCache<Contributions | undefined>();

const CONTRIBUTIONS_TIMEOUT_MS = 10_000;

const fetchContributions = async (login: string): Promise<Contributions | undefined> => {
  if (GITHUB_ACCESS_TOKEN === undefined || GITHUB_ACCESS_TOKEN === "") {
    return undefined;
  }

  try {
    const response = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${GITHUB_ACCESS_TOKEN}` },
      body: JSON.stringify({ query: CONTRIBUTIONS_QUERY, variables: { login } }),
      // Without it a silent GitHub holds the build for minutes, for one tile.
      signal: AbortSignal.timeout(CONTRIBUTIONS_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.warn(`Failed to fetch contributions of ${login}: ${response.status}`);
      return undefined;
    }

    const parsed = contributionsSchema.safeParse(await response.json());

    if (!parsed.success) {
      console.warn(`No contribution data found for ${login}`);
      return undefined;
    }

    const { totalContributions, weeks } =
      parsed.data.data.user.contributionsCollection.contributionCalendar;

    return {
      total: totalContributions,
      weeks: weeks.map(({ contributionDays }) =>
        contributionDays.map(({ contributionLevel }) => LEVEL_PLACES[contributionLevel]),
      ),
    };
  } catch (error) {
    console.warn(`Failed to fetch contributions of ${login}:`, error);
    return undefined;
  }
};

/**
 * The past year of a user's contribution calendar. Undefined without a token
 * or when GitHub cannot be reached, so the caller leaves the graph out.
 */
export const getContributions = async (login: string): Promise<Contributions | undefined> =>
  contributionsCache(login, async () => fetchContributions(login));
