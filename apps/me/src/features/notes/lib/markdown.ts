import { unified } from "@astrojs/markdown-remark";
import type { Element } from "hast";
import rehypeExternalLinks from "rehype-external-links";
import { remarkEscapeSyntax } from "./remark-escape-syntax";
import { remarkExtractLink } from "./remark-extract-link";
import { remarkTruncateLinkText } from "./remark-truncate-link-text";
import { isOwnSiteUrl } from "#/features/notes/utils/routes";

/**
 * The Markdown pipeline of a note. Its own processor rather than the site's
 * `markdown.processor`: a note is plain text with links, and none of the
 * blog's plugins (link cards, footnotes, mermaid, code blocks) apply to it. The note loader is what puts it to work.
 */
export const noteMarkdownProcessor = unified({
  smartypants: false,
  remarkPlugins: [remarkEscapeSyntax, remarkExtractLink, remarkTruncateLinkText],
  rehypePlugins: [
    [
      rehypeExternalLinks,
      {
        // rehype-external-links treats every absolute URL as external, this
        // site's own included; those open in the same tab.
        test: (element: Element) => !isOwnSiteUrl(element.properties.href ?? ""),
        target: "_blank",
        rel: ["noopener", "noreferrer"],
        properties: { className: "external-link" },
        // Visually hidden note so screen readers hear that the link
        // leaves the page; sighted readers get the styling instead.
        content: {
          type: "element",
          tagName: "span",
          properties: { className: "sr-only" },
          children: [{ type: "text", value: "(新しいタブで開く)" }],
        },
      },
    ],
  ],
});
