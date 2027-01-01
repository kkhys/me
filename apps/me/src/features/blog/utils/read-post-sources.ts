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
