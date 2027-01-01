import type { Locale } from "#/config/i18n";

export type NavItem = {
  label: string;
  href: string;
};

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

// Only the pages that exist in English.
const englishNavItems = [
  {
    label: "About",
    href: "/en/about",
  },
] as const satisfies NavItem[];

export const navItemsByLocale = {
  ja: navItems,
  en: englishNavItems,
} as const satisfies Record<Locale, readonly NavItem[]>;

// Where the site name leads. English has no home page of its own.
export const homePaths = {
  ja: "/",
  en: "/en/about",
} as const satisfies Record<Locale, string>;
