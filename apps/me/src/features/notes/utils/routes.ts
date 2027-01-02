export const NOTES_PATH = "/notes";

export const postPath = (id: string): string => `${NOTES_PATH}/posts/${id}`;

export const tagPath = (tag: string): string => `${NOTES_PATH}/tags/${tag}`;

/**
 * Whether a path is a later page of the feed or of a tag's feed. Those pages
 * are noindex (the first page stands for the whole feed), so the sitemap
 * leaves them out: listing a noindex page sends crawlers a mixed signal.
 */
export const isLaterFeedPage = (pathname: string): boolean =>
  /^\/notes(?:\/tags\/[^/]+)?\/\d+$/u.test(pathname);

/**
 * The note a link points at, by its address here or by the one it had on
 * memo.kkhys.me, which posts written before the move still carry.
 */
export const extractNoteId = (url: string): string | null => {
  const match =
    /^https?:\/\/(?:memo\.kkhys\.me|kkhys\.me\/notes)\/posts?\/(?<id>[a-z0-9]+)$/iu.exec(url);
  return match?.groups?.id?.toLowerCase() ?? null;
};

/** Whether a link stays on this site, so it opens in the same tab. */
export const isOwnSiteUrl = (url: string): boolean => {
  try {
    return new URL(url).hostname === "kkhys.me";
  } catch {
    return false;
  }
};
