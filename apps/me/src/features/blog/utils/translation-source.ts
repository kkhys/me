import { createHash } from "node:crypto";
import { parseFrontmatter } from "@astrojs/markdown-remark";

type Parsed = ReturnType<typeof parseFrontmatter>;

const DIGEST_LENGTH = 15;

const hashOf = ({ frontmatter, content }: Parsed): string => {
  const body = content.replaceAll("\r\n", "\n").trim();
  const digest = createHash("sha256")
    .update(`${String(frontmatter.title ?? "")}\n${body}`)
    .digest("hex")
    .slice(0, DIGEST_LENGTH);

  // The letter keeps YAML from reading a digest of digits alone (or of the
  // form `12e34`) as a number, which the collection's schema rejects.
  return `s${digest}`;
};

export const sourceHash = (post: string): string => hashOf(parseFrontmatter(post));

export const translationStatuses = ["missing", "stale", "current", "invalid"] as const;

export interface PostSource {
  directoryName: string;
  post: string;
  translation: string | undefined;
}

interface TranslationReport {
  directoryName: string;
  status: (typeof translationStatuses)[number];
  /** What makes the files `invalid`. */
  problem?: string | undefined;
  category: string;
  slug: string;
  published: boolean;
  sourceHash: string;
}

const parse = (file: string): Parsed | string => {
  try {
    return parseFrontmatter(file);
  } catch (error) {
    // A YAML error spans several lines; the report gives each post one.
    return String(error).replaceAll(/\s+/gu, " ").trim();
  }
};

const describeTranslation = (
  translation: string | undefined,
  slug: string,
  hash: string,
): Pick<TranslationReport, "status" | "problem"> => {
  if (translation === undefined) {
    return { status: "missing" };
  }

  const parsed = parse(translation);
  if (typeof parsed === "string") {
    return { status: "invalid", problem: `index.en.mdx: ${parsed}` };
  }

  const { frontmatter } = parsed;
  // The site pairs a translation with the post of the same slug, wherever the
  // file sits: one copied from another post would be published as that post's.
  if (frontmatter.slug !== slug) {
    return {
      status: "invalid",
      problem: `index.en.mdx: slug is ${String(frontmatter.slug)}, the post's is ${slug}`,
    };
  }

  return { status: frontmatter.sourceHash === hash ? "current" : "stale" };
};

export const reportTranslations = (sources: PostSource[]): TranslationReport[] =>
  sources.map(({ directoryName, post, translation }) => {
    const parsed = parse(post);
    if (typeof parsed === "string") {
      return {
        directoryName,
        status: "invalid",
        problem: `index.mdx: ${parsed}`,
        category: "",
        slug: "",
        published: false,
        sourceHash: "",
      };
    }

    const { frontmatter } = parsed;
    const slug = String(frontmatter.slug ?? "");
    const hash = hashOf(parsed);

    return {
      directoryName,
      ...describeTranslation(translation, slug, hash),
      category: String(frontmatter.category ?? ""),
      slug,
      published: frontmatter.status === "published",
      sourceHash: hash,
    };
  });
