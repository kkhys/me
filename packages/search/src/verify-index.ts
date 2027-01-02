import { readdir, readFile } from "node:fs/promises";
import type { AstroIntegration, AstroIntegrationLogger } from "astro";

export interface PagefindEntry {
  languages: Record<string, { page_count: number }>;
}

const isPagefindEntry = (entry: unknown): entry is PagefindEntry => {
  if (typeof entry !== "object" || entry === null || !("languages" in entry)) {
    return false;
  }
  const { languages } = entry;
  return (
    typeof languages === "object" &&
    languages !== null &&
    Object.values(languages).every(
      (language: unknown) =>
        typeof language === "object" &&
        language !== null &&
        "page_count" in language &&
        typeof language.page_count === "number",
    )
  );
};

export const countIndexedPages = (entry: PagefindEntry): number =>
  Object.values(entry.languages).reduce((sum, language) => sum + language.page_count, 0);

export interface IndexCoverage {
  indexed: number;
  pages: number;
  /** What the indexable pages are called in the messages, e.g. "post pages". */
  noun: string;
}

// The indexable pages carry `data-pagefind-body` and nothing else does, so the
// index must cover exactly that many. Fewer means a page lost the attribute;
// more means it vanished everywhere and Pagefind fell back to indexing every
// document, without the meta the dialog renders.
export const assertIndexCoversPages = ({ indexed, pages, noun }: IndexCoverage): void => {
  if (pages === 0) {
    throw new Error(`Pagefind index check: no ${noun} were built`);
  }
  if (indexed !== pages) {
    throw new Error(`Pagefind index check: ${indexed} pages indexed, ${pages} ${noun} built`);
  }
};

/** Number of entries of the directory `dir` whose name passes `isPage`. */
export const countFiles = async (dir: URL, isPage: (name: string) => boolean): Promise<number> => {
  const names = await readdir(dir);
  return names.filter((name) => isPage(name)).length;
};

export interface VerifyIndexOptions {
  /** What the indexable pages are called in the messages, e.g. "post pages". */
  noun: string;
  /** Counts the built pages that carry `data-pagefind-body`; `dir` is the output directory. */
  countPages: (dir: URL) => Promise<number>;
}

// What the hook reads of Astro's `astro:build:done` options. Declared this
// narrowly so a test can call the hook with a logger of its own: Astro
// exports the logger class as a type only.
interface BuildDoneOptions {
  dir: URL;
  logger: Pick<AstroIntegrationLogger, "info">;
}

interface VerifyIndexIntegration {
  name: string;
  hooks: { "astro:build:done": (options: BuildDoneOptions) => Promise<void> };
}

const readEntryFile = async (entryUrl: URL): Promise<string> => {
  try {
    return await readFile(entryUrl, "utf8");
  } catch (error) {
    throw new Error(
      `Pagefind index check: ${entryUrl.pathname} is missing; did astro-pagefind fail?`,
      { cause: error },
    );
  }
};

// astro-pagefind logs an indexing failure and returns, so `astro build` still
// exits 0 and a `dist` with no `/pagefind/` would deploy. Registered after it
// in `integrations`, this hook turns that into a failed build. The bundle path
// is fixed by astro-pagefind (`<outDir>/pagefind`).
export const verifyPagefindIndex = ({
  noun,
  countPages,
}: VerifyIndexOptions): VerifyIndexIntegration =>
  ({
    name: "verify-pagefind-index",
    hooks: {
      "astro:build:done": async ({ dir, logger }: BuildDoneOptions) => {
        const entryUrl = new URL("pagefind/pagefind-entry.json", dir);
        const raw = await readEntryFile(entryUrl);
        const entry: unknown = JSON.parse(raw);
        if (!isPagefindEntry(entry)) {
          throw new Error(
            `Pagefind index check: ${entryUrl.pathname} is not a Pagefind entry file`,
          );
        }
        const indexed = countIndexedPages(entry);
        const pages = await countPages(dir);
        assertIndexCoversPages({ indexed, pages, noun });
        logger.info(`Pagefind index covers all ${pages} ${noun}`);
      },
    },
  }) satisfies AstroIntegration;
