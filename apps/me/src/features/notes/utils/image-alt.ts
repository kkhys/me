export interface NoteImageAlt {
  file: string;
  alt: string;
}

/**
 * Alt for an attached image, looked up by file name in the note's
 * frontmatter. Notes with no alt text recorded fall back to a numbered
 * placeholder so the attachment is at least announced.
 */
export const noteImageAlt = (
  file: string,
  index: number,
  alts: readonly NoteImageAlt[] | undefined,
): string => alts?.find((entry) => entry.file === file)?.alt ?? `Image ${index + 1}`;
