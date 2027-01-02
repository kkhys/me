import { existsSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { categoryTitles } from "#/features/blog/config/category";
import { readPostSources } from "#/features/blog/utils/read-post-sources";
import { reportTranslations, translationStatuses } from "#/features/blog/utils/translation-source";

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const readOptions = (): { category?: string; status?: string } => {
  try {
    return parseArgs({ options: { category: { type: "string" }, status: { type: "string" } } })
      .values;
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
};

const { category, status } = readOptions();
const blogDirectory = join(import.meta.dirname, "..", "me-content", "blog");

if (status !== undefined && !translationStatuses.some((name) => name === status)) {
  fail(`--status takes one of ${translationStatuses.join(", ")}; got "${status}".`);
}

if (category !== undefined && !categoryTitles.some((title) => title === category)) {
  fail(`--category takes one of ${categoryTitles.join(", ")}; got "${category}".`);
}

if (!existsSync(blogDirectory)) {
  fail(`No posts at ${blogDirectory}: the me-content submodule is not checked out.`);
}

const rows = reportTranslations(readPostSources(blogDirectory)).filter(
  (row) =>
    (category === undefined || row.category === category) &&
    (status === undefined || row.status === status),
);

for (const row of rows) {
  console.log(
    [
      row.status,
      row.category,
      row.published ? "published" : "draft",
      row.directoryName,
      row.slug,
      row.sourceHash,
      row.problem ?? "",
    ].join("\t"),
  );
}

console.error(
  `${rows.length} posts: ${translationStatuses
    .map((name) => `${rows.filter((row) => row.status === name).length} ${name}`)
    .join(", ")}`,
);
