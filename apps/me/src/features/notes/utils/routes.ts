export const NOTES_PATH = "/notes";

export const postPath = (id: string): string => `${NOTES_PATH}/posts/${id}`;

export const tagPath = (tag: string): string => `${NOTES_PATH}/tags/${tag}`;

/**
 * The note a link points at, by its address here or by the one it had on
 * memo.kkhys.me, which posts written before the move still carry.
 */
export const extractNoteId = (url: string): string | null => {
  const match = url.match(
    /^https?:\/\/(?:memo\.kkhys\.me|kkhys\.me\/notes)\/posts?\/([a-z0-9]+)$/iu,
  );
  return match?.[1]?.toLowerCase() ?? null;
};

/** Whether a link stays on this site, so it opens in the same tab. */
export const isOwnSiteUrl = (url: string): boolean => {
  try {
    return new URL(url).hostname === "kkhys.me";
  } catch {
    return false;
  }
};
