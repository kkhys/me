import type { Root } from "mdast";
import { visit } from "unist-util-visit";
import { readContentPostSources } from "../features/blog/utils/read-post-sources";
import { reportTranslations } from "../features/blog/utils/translation-source";
import type { PostSource } from "../features/blog/utils/translation-source";
import { isEnglishFile } from "./rehype-english-footnotes";

const POST_PATH = /^\/(?<english>en\/)?blog\/posts\/(?<slug>[a-z0-9]+)\/?$/u;

/** What an address names, when it is a post of this site: the post, the language of the page, the fragment. */
export const postAddress = (
  url: string,
  site: string,
): { slug: string; english: boolean; fragment: string } | undefined => {
  if (!URL.canParse(url, site)) {
    return undefined;
  }

  const { origin, pathname, hash } = new URL(url, site);
  const { english, slug } = POST_PATH.exec(pathname)?.groups ?? {};

  return origin === new URL(site).origin && slug !== undefined
    ? { slug, english: english !== undefined, fragment: hash.slice(1) }
    : undefined;
};

/** The slug an address names, when it is the English page of a post of this site. */
export const englishPostSlug = (url: string, site: string): string | undefined => {
  const address = postAddress(url, site);

  return address?.english === true ? address.slug : undefined;
};

/** Slugs of the posts that have an English page in a build: published, with a translation. */
export const translatedSlugsOf = (sources: PostSource[]): Set<string> =>
  new Set(
    reportTranslations(sources)
      .filter(({ published, status }) => published && (status === "current" || status === "stale"))
      .map(({ slug }) => slug),
  );

interface Options {
  site: string;
  translatedSlugs?: (() => Set<string>) | undefined;
}

// An English address exists only for a translated post: a link to any other
// leads to a 404, and as a card it is drawn as "Not Found". The links are read
// off the tree the page is rendered from, so what counts as a link here is
// what the reader can follow.
export const remarkEnglishPostLinks =
  ({ site, translatedSlugs = () => translatedSlugsOf(readContentPostSources()) }: Options) =>
  (tree: Root, file: { path?: string | undefined }): void => {
    if (!isEnglishFile(file.path)) {
      return;
    }

    const linked = new Set<string>();
    const collect = ({ url }: { url: string }): void => {
      const slug = englishPostSlug(url, site);
      if (slug !== undefined) {
        linked.add(slug);
      }
    };
    visit(tree, "link", collect);
    visit(tree, "definition", collect);
    if (linked.size === 0) {
      return;
    }

    const translated = translatedSlugs();
    const broken = [...linked].filter((slug) => !translated.has(slug));

    if (broken.length > 0) {
      throw new Error(
        `${file.path}: links to posts that have no English page: ${broken.map((slug) => `/en/blog/posts/${slug}`).join(", ")}. Link the Japanese address of a post until it is published and translated.`,
      );
    }
  };
