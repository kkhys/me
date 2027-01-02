/**
 * Whether a path is a later page of the blog index, in either language. The
 * two indexes list different posts, so only their first pages are one page in
 * two languages.
 */
export const isLaterBlogIndexPage = (pathname: string): boolean =>
  /^(?:\/en)?\/blog\/\d+\/?$/u.test(pathname);
