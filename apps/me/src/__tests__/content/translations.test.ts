import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { readPostSources } from "#/features/blog/utils/read-post-sources";
import { reportTranslations } from "#/features/blog/utils/translation-source";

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

describe("translations of the fixture posts", () => {
  it("are valid and of the posts as they are now", () => {
    expect(translationsToFix(fixtures)).toStrictEqual([]);
  });
});

describe.skipIf(!existsSync(submodule))("translations of the me-content posts", () => {
  it("are valid and of the posts as they are now", () => {
    expect(translationsToFix(submodule)).toStrictEqual([]);
  });
});
