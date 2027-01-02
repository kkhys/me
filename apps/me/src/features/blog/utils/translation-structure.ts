import { parseFrontmatter } from "@astrojs/markdown-remark";
import type { Root } from "mdast";
import { remark } from "remark";
import remarkGfm from "remark-gfm";
import remarkMdx from "remark-mdx";
import { visit } from "unist-util-visit";
import { reportTranslations } from "#/features/blog/utils/translation-source";
import type { PostSource } from "#/features/blog/utils/translation-source";
import { postAddress } from "#/lib/remark-english-post-links";
import { headingId, isHeadingId } from "#/lib/rehype-slug-with-custom-id";

// The syntax the site compiles a post with: what is a heading, a link or a
// line of text here is one on the page.
const mdx = remark().use(remarkGfm).use(remarkMdx);

export const parseBody = (file: string): Root => mdx.parse(parseFrontmatter(file).content);

const counted: Record<string, string> = {
  blockquote: "block quotes",
  footnoteDefinition: "footnotes",
  image: "images",
  link: "links",
  listItem: "list items",
  mdxJsxFlowElement: "JSX tags",
  mdxJsxTextElement: "JSX tags",
  mdxjsEsm: "imports",
  tableRow: "table rows",
};

const shapeOf = (tree: Root): Map<string, number> => {
  const shape = new Map<string, number>();
  const count = (part: string, by = 1): void => {
    shape.set(part, (shape.get(part) ?? 0) + by);
  };

  visit(tree, (node) => {
    if (node.type === "heading") {
      count(`h${node.depth} headings`);
    } else if (node.type === "code") {
      count("code blocks");
      count("lines of code", node.value.split("\n").length);
    } else if (node.type === "paragraph") {
      count("paragraphs");
      const { start, end } = node.position ?? { start: { line: 1 }, end: { line: 1 } };
      count("lines of text", end.line - start.line + 1);
    } else {
      const part = counted[node.type];
      if (part !== undefined) {
        count(part);
      }
    }
  });

  return shape;
};

export const structureDifferences = (post: Root, translation: Root): string[] => {
  const source = shapeOf(post);
  const target = shapeOf(translation);

  return [...new Set([...source.keys(), ...target.keys()])]
    .toSorted()
    .filter((part) => source.get(part) !== target.get(part))
    .map(
      (part) =>
        `${part}: ${source.get(part) ?? 0} in the post, ${target.get(part) ?? 0} in the translation`,
    );
};

export const headingsOf = (body: Root): Map<string, string> => {
  const headings = new Map<string, string>();

  visit(body, "heading", ({ children }) => {
    headings.set(
      headingId(children),
      children.map((child) => ("value" in child ? child.value : "")).join(""),
    );
  });

  return headings;
};

export const brokenHeadingLinks = (
  translation: Root,
  site: string,
  headingsAt: (slug: string, english: boolean) => Map<string, string> | undefined,
): string[] => {
  const broken: string[] = [];
  const headingsNamedBy = (url: string): [string, Map<string, string> | undefined] => {
    if (url.startsWith("#")) {
      return [url.slice(1), headingsOf(translation)];
    }

    const address = postAddress(url, site);
    return address === undefined
      ? ["", undefined]
      : [address.fragment, headingsAt(address.slug, address.english)];
  };
  const check = ({ url }: { url: string }): void => {
    const [fragment, headings] = headingsNamedBy(url);
    if (headings === undefined || !isHeadingId(fragment) || headings.has(fragment)) {
      return;
    }

    const known = [...headings].map(([id, text]) => `#${id} "${text}"`).join(", ");
    broken.push(`${url} names no heading of that page, which has ${known}`);
  };

  visit(translation, "link", check);
  visit(translation, "definition", check);

  return broken;
};

const isReadable = (status: string): boolean => status === "current" || status === "stale";

export const reportTranslationBodies = (sources: PostSource[], site: string): string[] => {
  const entries = sources.flatMap((source) =>
    reportTranslations([source]).map(({ slug, status }) => ({ source, slug, status })),
  );
  const bySlug = new Map(entries.map((entry) => [entry.slug, entry]));
  const bodies = new Map<string, Root>();
  const bodyOf = (file: string): Root => {
    const body = bodies.get(file) ?? parseBody(file);
    bodies.set(file, body);
    return body;
  };
  const headingsAt = (slug: string, english: boolean): Map<string, string> | undefined => {
    const entry = bySlug.get(slug);
    if (entry === undefined) {
      return undefined;
    }

    const file = english ? entry.source.translation : entry.source.post;
    // An invalid translation is reported as such; its frontmatter may not parse.
    return file === undefined || (english && !isReadable(entry.status))
      ? undefined
      : headingsOf(bodyOf(file));
  };

  return entries.flatMap(({ source: { directoryName, post, translation }, status }) => {
    if (translation === undefined || !isReadable(status)) {
      return [];
    }

    return [
      ...structureDifferences(bodyOf(post), bodyOf(translation)),
      ...brokenHeadingLinks(bodyOf(translation), site, headingsAt),
    ].map((finding) => `${directoryName}/index.en.mdx: ${finding}`);
  });
};
