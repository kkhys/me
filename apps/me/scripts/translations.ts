import { existsSync } from "node:fs";
import { join } from "node:path";
import { categoryTitles } from "#/features/blog/config/category";
import { readPostSources } from "#/features/blog/utils/read-post-sources";
import { reportTranslations, translationStatuses } from "#/features/blog/utils/translation-source";

const option = (name: string): string | undefined => {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
};

const blogDirectory = join(import.meta.dirname, "..", "me-content", "blog");

if (!existsSync(blogDirectory)) {
  console.error(`No posts at ${blogDirectory}: the me-content submodule is not checked out.`);
  process.exit(1);
}

const category = option("category");
const status = option("status");

if (status !== undefined && !translationStatuses.some((name) => name === status)) {
  console.error(`--status takes one of ${translationStatuses.join(", ")}; got "${status}".`);
  process.exit(1);
}

if (category !== undefined && !categoryTitles.some((title) => title === category)) {
  console.error(`--category takes one of ${categoryTitles.join(", ")}; got "${category}".`);
  process.exit(1);
}
const rows = reportTranslations(readPostSources(blogDirectory)).filter(
  (row) =>
    (category === undefined || row.category === category) &&
    (status === undefined || row.status === status),
);

for (const row of rows) {
  console.log([row.status, row.category, row.directoryName, row.slug, row.sourceHash].join("\t"));
}

console.error(
  `${rows.length} posts: ${translationStatuses
    .map((name) => `${rows.filter((row) => row.status === name).length} ${name}`)
    .join(", ")}`,
);
