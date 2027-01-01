import { createHash } from "node:crypto";
import { parseFrontmatter } from "@astrojs/markdown-remark";

export const sourceHash = (post: string): string => {
  const { frontmatter, content } = parseFrontmatter(post);
  const digest = createHash("sha256")
    .update(`${String(frontmatter["title"] ?? "")}\n${content.trim()}`)
    .digest("hex")
    .slice(0, 15);

  // The letter keeps YAML from reading a digest of digits alone (or of the
  // form `12e34`) as a number, which the collection's schema rejects.
  return `s${digest}`;
};

export const translationStatuses = ["missing", "stale", "current"] as const;

export type PostSource = {
  directoryName: string;
  post: string;
  translation: string | undefined;
};

type TranslationReport = {
  directoryName: string;
  status: (typeof translationStatuses)[number];
  category: string;
  slug: string;
  sourceHash: string;
};

const statusOf = (translation: string | undefined, hash: string): TranslationReport["status"] => {
  if (translation === undefined) return "missing";

  return parseFrontmatter(translation).frontmatter["sourceHash"] === hash ? "current" : "stale";
};

export const reportTranslations = (sources: PostSource[]): TranslationReport[] =>
  sources.map(({ directoryName, post, translation }) => {
    const { frontmatter } = parseFrontmatter(post);
    const hash = sourceHash(post);

    return {
      directoryName,
      status: statusOf(translation, hash),
      category: String(frontmatter["category"] ?? ""),
      slug: String(frontmatter["slug"] ?? ""),
      sourceHash: hash,
    };
  });
