export const locales = ["ja", "en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale = "ja" satisfies Locale;

// `Astro.currentLocale` is `string | undefined`; it is the default locale for
// every path without a locale prefix.
export const toLocale = (value: string | undefined): Locale =>
  locales.find((locale) => locale === value) ?? defaultLocale;

const PREFIX = "/en";

/** The address of the same page in `locale`; `pathname` may be in either. */
export const localizePath = (pathname: string, locale: Locale): string => {
  const base =
    pathname === PREFIX
      ? "/"
      : pathname.startsWith(`${PREFIX}/`)
        ? pathname.slice(PREFIX.length)
        : pathname;

  if (locale === defaultLocale) {
    return base;
  }

  return base === "/" ? PREFIX : `${PREFIX}${base}`;
};

// Each language is named in itself: the link to it is read by someone who may
// not read the language of the page it sits on.
export const languageNames = {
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
