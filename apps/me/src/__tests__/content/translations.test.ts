import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { readPostSources } from "#/features/blog/utils/read-post-sources";
import { reportTranslations } from "#/features/blog/utils/translation-source";
import { reportTranslationBodies } from "#/features/blog/utils/translation-structure";

const root = join(import.meta.dirname, "..", "..", "..");
const fixtures = join(root, "src", "__fixtures__", "content", "blog");
const submodule = join(root, "me-content", "blog");

const translationsToFix = (blogDirectory: string): string[] =>
  reportTranslations(readPostSources(blogDirectory)).flatMap(
    ({ directoryName, status, problem, sourceHash }) => {
      if (status === "invalid") {
        return [`${directoryName}/${problem}`];
      }

      return status === "stale"
        ? [
            `${directoryName}: the post changed after it was translated. Retranslate what changed with the translating-post skill and record sourceHash ${sourceHash}`,
          ]
        : [];
    },
  );

const parseEveryPost = 30_000;

const bodiesToFix = (blogDirectory: string): string[] =>
  reportTranslationBodies(readPostSources(blogDirectory), "https://kkhys.me");

describe("translations of the fixture posts", () => {
  it("are valid and of the posts as they are now", () => {
    expect(translationsToFix(fixtures)).toStrictEqual([]);
  });

  it("keep the shape of their posts and link to headings that exist", () => {
    expect(bodiesToFix(fixtures)).toStrictEqual([]);
  });
});

describe.skipIf(!existsSync(submodule))("translations of the me-content posts", () => {
  it("are valid and of the posts as they are now", () => {
    expect(translationsToFix(submodule)).toStrictEqual([]);
  });

  it(
    "keep the shape of their posts and link to headings that exist",
    { timeout: parseEveryPost },
    () => {
      expect(bodiesToFix(submodule)).toStrictEqual([]);
    },
  );
});
