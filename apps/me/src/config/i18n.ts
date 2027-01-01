export const locales = ["ja", "en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale = "ja" satisfies Locale;

// Read from the prefix, not from `Astro.currentLocale`: Astro's i18n takes any
// path segment or route param that equals a locale code for the locale, so a
// note tagged `en` would render as an English page. `Astro.url.pathname` ends
// in `.html` during a build.
export const localeOf = (pathname: string): Locale =>
  /^\/en(?=\/|\.html$|$)/u.test(pathname) ? "en" : defaultLocale;

/** The address of the same page in `locale`; `pathname` may be in either. */
export const localizePath = (pathname: string, locale: Locale): string => {
  const base = pathname.replace(/^\/en(?=\/|$)/u, "") || "/";

  if (locale === defaultLocale) {
    return base;
  }

  return base === "/" ? "/en" : `/en${base}`;
};

export const nativeLanguageNames = {
  ja: "日本語",
  en: "English",
} as const satisfies Record<Locale, string>;

export const ogLocales = {
  ja: "ja_JP",
  en: "en_US",
} as const satisfies Record<Locale, string>;

const ja = {
  siteDescription: "Keisuke Hayashiの個人サイト",
  titleSeparator: "｜",
  skipLink: "本文へ移動",
  siteNav: "サイトナビゲーション",
  siteMenu: "サイトメニュー",
  openSiteMenu: "サイトメニューを開く",
  opensInNewTab: "新しいタブで開く",
};

const en: Record<keyof typeof ja, string> = {
  siteDescription: "Keisuke Hayashi's personal site",
  titleSeparator: " | ",
  skipLink: "Skip to content",
  siteNav: "Site navigation",
  siteMenu: "Site menu",
  openSiteMenu: "Open the site menu",
  opensInNewTab: "opens in a new tab",
};

const ui = { ja, en } satisfies Record<Locale, typeof ja>;

export const t = (locale: Locale) => ui[locale];
