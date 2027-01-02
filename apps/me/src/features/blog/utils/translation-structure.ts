import { parseFrontmatter } from "@astrojs/markdown-remark";
import type { Root } from "mdast";
import { remark } from "remark";
import remarkGfm from "remark-gfm";
import { visit } from "unist-util-visit";
import { type PostSource, reportTranslations } from "#/features/blog/utils/translation-source";
import { postAddress } from "#/lib/remark-english-post-links";
import { headingId, isHeadingId } from "#/lib/rehype-slug-with-custom-id";

const markdown = remark().use(remarkGfm);

export const parseBody = (file: string): Root => markdown.parse(parseFrontmatter(file).content);

const counted: Record<string, string> = {
  blockquote: "block quotes",
  footnoteDefinition: "footnotes",
  html: "JSX tags",
  image: "images",
  link: "links",
  listItem: "list items",
  tableRow: "table rows",
};

const shapeOf = (tree: Root): Map<string, number> => {
  const shape = new Map<string, number>();
  const count = (part: string, by = 1) => shape.set(part, (shape.get(part) ?? 0) + by);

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
      if (part !== undefined) count(part);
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
  const check = ({ url }: { url: string }) => {
    const address = postAddress(url, site);
    if (address === undefined || !isHeadingId(address.fragment)) return;

    const headings = headingsAt(address.slug, address.english);
    if (headings === undefined || headings.has(address.fragment)) return;

    const known = [...headings].map(([id, text]) => `#${id} "${text}"`).join(", ");
    broken.push(`${url} names no heading of that page, which has ${known}`);
  };

  visit(translation, "link", check);
  visit(translation, "definition", check);

  return broken;
};

export const reportTranslationBodies = (sources: PostSource[], site: string): string[] => {
  const entries = sources.flatMap((source) =>
    reportTranslations([source]).map(({ slug, status }) => ({ source, slug, status })),
  );
  const bySlug = new Map(entries.map(({ slug, source }) => [slug, source]));
  const bodies = new Map<string, Root>();
  const bodyOf = (file: string): Root => {
    const body = bodies.get(file) ?? parseBody(file);
    bodies.set(file, body);
    return body;
  };
  const headingsAt = (slug: string, english: boolean) => {
    const source = bySlug.get(slug);
    const file = english ? source?.translation : source?.post;
    return file === undefined ? undefined : headingsOf(bodyOf(file));
  };

  return entries.flatMap(({ source: { directoryName, post, translation }, status }) => {
    if (translation === undefined || (status !== "current" && status !== "stale")) return [];

    return [
      ...structureDifferences(bodyOf(post), bodyOf(translation)),
      ...brokenHeadingLinks(bodyOf(translation), site, headingsAt),
    ].map((finding) => `${directoryName}/index.en.mdx: ${finding}`);
  });
};
