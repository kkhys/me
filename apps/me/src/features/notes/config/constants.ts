export const SITE_OWNER_SLUG = "kkhys" as const;
export const BLOG_RSS_FEED_URL = "https://kkhys.me/rss.xml" as const;
export const TITLE = "Notes" as const;
export const DESCRIPTION = "日々のつぶやき" as const;
export const PAGE_SIZE = 20 as const;
/**
 * How many posts from the top of a feed's first page fetch their first image
 * eagerly and at high priority: the ones a first viewport can show. Later
 * pages arrive through the infinite scroll, far below the fold.
 */
export const PRIORITY_POSTS = 2 as const;
