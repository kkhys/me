export const locales = ["ja", "en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale = "ja" satisfies Locale;

// Read from the prefix, not from `Astro.currentLocale`: Astro's i18n takes any
// path segment or route param that equals a locale code for the locale, so a
// note tagged `en` would render as an English page. `Astro.url.pathname` ends
// in `.html` during a build.
export const localeOf = (pathname: string): Locale =>
  /^\/en(?=\/|\.html$|$)/u.test(pathname) ? "en" : defaultLocale;

// A category or tag is keyed by its English name; its label is the Japanese one.
export const taxonomyName = (
  { title, label }: { title: string; label: string },
  locale: Locale,
): string => (locale === defaultLocale ? label : title);

export const hasTaxonomyPages = (locale: Locale): boolean => locale === defaultLocale;

/** The address of the same page in `locale`; `pathname` may be in either. */
export const localizePath = (pathname: string, locale: Locale): string => {
  const base = pathname.replace(/^\/en(?=\/|$)/u, "") || "/";

  if (locale === defaultLocale) {
    return base;
  }

  return base === "/" ? "/en" : `/en${base}`;
};

/** The id of a `pages` entry in `locale`: a translation sits in a directory named after its language. */
export const localizedEntryId = (id: string, locale: Locale): string =>
  locale === defaultLocale ? id : `${locale}/${id}`;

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
  openPreferences: "表示設定を開く",
  opensInNewTab: "新しいタブで開く",
  blogDescription: "Keisuke Hayashiのブログ",
  toc: "目次",
  relatedPosts: "こちらもおすすめ",
  draft: "下書き",
  noPosts: "ブログ記事がありません。",
  pagination: "ページネーション",
  previousPage: "前のページ",
  nextPage: "次のページ",
  footnoteBack: "戻る",
  zoomImage: "画像を拡大表示",
  zoomedImage: "画像の拡大表示",
  previousImage: "前の画像",
  nextImage: "次の画像",
  close: "閉じる",
  searchPosts: "記事を検索",
  searchQuery: "検索キーワード",
  searchResults: "検索結果",
  showMore: "さらに表示",
  filterByCategory: "カテゴリで絞り込み",
  allCategories: "すべて",
  notFound: "見つかりませんでした",
  toolsDescription: "仕事と暮らしで使っているソフトウェアの一覧です。",
  photosDescription: "日付を添えた写真の記録です。",
  photoArchive: "月別アーカイブ",
  adjacentMonths: "前後の月",
  artDescription: "描いた絵とファッションデザインの作品集です。",
  adjacentWorks: "前後の作品",
  notFoundArt: "ゆるやかに流れる線の模様。ポインタを避けて割れ、クリックで波紋が広がる",
};

const en: Record<keyof typeof ja, string> = {
  siteDescription: "Keisuke Hayashi's personal site",
  titleSeparator: " | ",
  skipLink: "Skip to content",
  siteNav: "Site navigation",
  siteMenu: "Site menu",
  openSiteMenu: "Open the site menu",
  openPreferences: "Open the display settings",
  opensInNewTab: "opens in a new tab",
  blogDescription: "Keisuke Hayashi's blog",
  toc: "Table of contents",
  relatedPosts: "You might also like",
  draft: "Draft",
  noPosts: "No posts yet.",
  pagination: "Pagination",
  previousPage: "Previous page",
  nextPage: "Next page",
  footnoteBack: "Back to the text",
  zoomImage: "Zoom in on the image",
  zoomedImage: "Zoomed image",
  previousImage: "Previous image",
  nextImage: "Next image",
  close: "Close",
  searchPosts: "Search posts",
  searchQuery: "Search query",
  searchResults: "Search results",
  showMore: "Show more",
  filterByCategory: "Filter by category",
  allCategories: "All",
  notFound: "Not found",
  toolsDescription: "The software I use for work and everyday life.",
  photosDescription: "Photographs, each with the date it was taken.",
  photoArchive: "Archive by month",
  adjacentMonths: "Newer and older months",
  artDescription: "My drawings and fashion designs.",
  adjacentWorks: "Previous and next pieces",
  notFoundArt:
    "A pattern of slowly flowing lines. It parts around the pointer, and a click sends out ripples",
};

const ui = { ja, en } satisfies Record<Locale, typeof ja>;

export const t = (locale: Locale): (typeof ui)[Locale] => ui[locale];

export const pageStatus = {
  ja: (current: number, last: number) => `${last} ページ中 ${current} ページ目。ページを選ぶ`,
  en: (current: number, last: number) => `Page ${current} of ${last}. Choose a page`,
} as const satisfies Record<Locale, (current: number, last: number) => string>;

export const zoomLabel = {
  ja: (alt: string) => `拡大表示: ${alt}`,
  en: (alt: string) => `Zoom in: ${alt}`,
} as const satisfies Record<Locale, (alt: string) => string>;

export const coverImageAlt = {
  ja: (title: string) => `${title}のカバー画像`,
  en: (title: string) => `Cover image of ${title}`,
} as const satisfies Record<Locale, (title: string) => string>;

export const workDescription = {
  ja: (title: string, year: number) => `${title}（${year}年）。Keisuke Hayashiの作品です。`,
  en: (title: string, year: number) => `${title} (${year}). A work by Keisuke Hayashi.`,
} as const satisfies Record<Locale, (title: string, year: number) => string>;

export const sheetDescription = {
  ja: (title: string, sheet: string, year: number) =>
    `${title}のシート${sheet}（${year}年）。Keisuke Hayashiのファッションデザインです。`,
  en: (title: string, sheet: string, year: number) =>
    `Sheet ${sheet} of ${title} (${year}). A fashion design by Keisuke Hayashi.`,
} as const satisfies Record<Locale, (title: string, sheet: string, year: number) => string>;

export const languageTags = {
  ja: "ja-JP",
  en: "en-US",
} as const satisfies Record<Locale, string>;
