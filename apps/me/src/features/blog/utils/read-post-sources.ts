import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { PostSource } from "#/features/blog/utils/translation-source";

const read = (path: string): string | undefined =>
  existsSync(path) ? readFileSync(path, "utf8") : undefined;

export const readPostSources = (blogDirectory: string): PostSource[] =>
  readdirSync(blogDirectory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name)
    .toSorted()
    .flatMap((directoryName) => {
      const post = read(join(blogDirectory, directoryName, "index.mdx"));

      return post === undefined
        ? []
        : [
            {
              directoryName,
              post,
              translation: read(join(blogDirectory, directoryName, "index.en.mdx")),
            },
          ];
    });

/** The posts the site is being built from: the fixtures under `USE_FIXTURE_DATA`, `me-content` otherwise. */
export const readContentPostSources = (root = "."): PostSource[] => {
  const blogDirectory = join(
    root,
    process.env["USE_FIXTURE_DATA"] === "true" ? "src/__fixtures__/content" : "me-content",
    "blog",
  );

  return existsSync(blogDirectory) ? readPostSources(blogDirectory) : [];
};
