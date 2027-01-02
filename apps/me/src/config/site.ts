import { defaultLocale, t } from "#/config/i18n";
import type { Locale } from "#/config/i18n";

export const siteConfig = {
  title: "Keisuke Hayashi",
  description: t(defaultLocale).siteDescription,
  github: {
    me: "https://github.com/kkhys/me",
    content: "https://github.com/kkhys/content",
  },
} as const;

// Single source for how page titles/descriptions resolve, so <title> and
// og:title can never drift apart.
export const resolveTitle = (title?: string, locale: Locale = defaultLocale): string =>
  title === undefined || title === ""
    ? siteConfig.title
    : `${title}${t(locale).titleSeparator}${siteConfig.title}`;

export const resolveDescription = (description?: string, locale: Locale = defaultLocale): string =>
  description ?? t(locale).siteDescription;

export const me = {
  name: "Keisuke Hayashi",
  email: "hi@kkhys.me",
  github: {
    id: "kkhys",
    url: "https://github.com/kkhys",
  },
  twitter: "@kkhys_",
  youtube: "https://www.youtube.com/@keisuke_life",
  youtubeChannelId: "UCr1mcI5fiXmfQFXeWbLN6Rw",
  playlist: {
    title: "Heads Down",
    url: "https://music.apple.com/jp/playlist/heads-down-build/pl.u-vxy697MIWx0lGdG",
  },
  lgtm: "https://lgtm.kkhys.me",
  trends: "https://trends.kkhys.me",
  zenn: {
    url: "https://zenn.dev/kkhys",
    feed: "https://zenn.dev/kkhys/feed",
  },
} as const;
