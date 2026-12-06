import { type CollectionEntry, render } from "astro:content";

/**
 * Renders a memo and hands back the first external link its body carries, the
 * one the link card is built from.
 *
 * remark-extract-link sets `firstExternalLink` on every memo it sees (a URL or
 * null), so a missing key means the memo was rendered by another pipeline —
 * the site's own, if the loader stopped handing memos to theirs. That would
 * drop every link card and the 500-character check without a word, hence the
 * throw.
 */
export const renderMemo = async (memo: CollectionEntry<"memo">) => {
  const { Content, remarkPluginFrontmatter } = await render(memo);
  if (!Object.hasOwn(remarkPluginFrontmatter, "firstExternalLink")) {
    throw new Error(`Memo ${memo.id} was not rendered by the memo Markdown pipeline`);
  }
  const link: unknown = remarkPluginFrontmatter["firstExternalLink"];
  return { Content, firstExternalLink: typeof link === "string" ? link : undefined };
};
