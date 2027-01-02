import { localeOf, localizePath } from "#/config/i18n";
import type { Locale } from "#/config/i18n";

export interface NavItem {
  label: string;
  href: string;
  /** The language of the page, when it is not the language of the nav. */
  hreflang?: Locale | undefined;
}

// No "Home" item: the site name pinned to the top-left (breadcrumb) is the
// home link, so listing it here would duplicate that role.
// In-site pages only: the sister sites and profiles are listed on /about.
export const navItems = [
  {
    label: "Blog",
    href: "/blog",
  },
  {
    label: "About",
    href: "/about",
  },
  {
    label: "Notes",
    href: "/notes",
  },
  {
    label: "Photos",
    href: "/photos",
  },
  {
    label: "Art",
    href: "/art",
  },
] as const satisfies NavItem[];

// The notes are written in Japanese and have no English pages: the item leads
// to the Japanese feed and says so.
const englishNavItems = [
  {
    label: "Blog",
    href: "/en/blog",
  },
  {
    label: "About",
    href: "/en/about",
  },
  {
    label: "Notes",
    href: "/notes",
    hreflang: "ja",
  },
  {
    label: "Photos",
    href: "/en/photos",
  },
  {
    label: "Art",
    href: "/en/art",
  },
] as const satisfies NavItem[];

export const navItemsByLocale = {
  ja: navItems,
  en: englishNavItems,
} as const satisfies Record<Locale, readonly NavItem[]>;

export const siteNameHrefs = {
  ja: "/",
  en: "/en/blog",
} as const satisfies Record<Locale, string>;

/**
 * Where the language switch leads from `pathname`: the same page when it
 * exists in `target`, else that language's front page.
 */
export const languageHref = (pathname: string, target: Locale, translated: boolean): string =>
  translated || target === localeOf(pathname)
    ? localizePath(pathname, target)
    : siteNameHrefs[target];
