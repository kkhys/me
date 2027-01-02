import { render } from "astro:content";
import type { CollectionEntry } from "astro:content";
import type { AstroComponentFactory } from "astro/runtime/server/index.js";

/**
 * Renders a note and hands back the first external link its body carries, the
 * one the link card is built from.
 *
 * remark-extract-link sets `firstExternalLink` on every note it sees (a URL or
 * null), so a missing key means the note was rendered by another pipeline —
 * the site's own, if the loader stopped handing notes to theirs. That would
 * drop every link card without a word, hence the throw.
 */
export const renderNote = async (
  note: CollectionEntry<"notes">,
): Promise<{ Content: AstroComponentFactory; firstExternalLink: string | undefined }> => {
  const { Content, remarkPluginFrontmatter } = await render(note);
  if (!Object.hasOwn(remarkPluginFrontmatter, "firstExternalLink")) {
    throw new Error(`Note ${note.id} was not rendered by the note Markdown pipeline`);
  }
  const link: unknown = remarkPluginFrontmatter.firstExternalLink;
  return { Content, firstExternalLink: typeof link === "string" ? link : undefined };
};
