export const siteConfig = {
  title: "Keisuke Hayashi",
  description: "Keisuke Hayashiの個人サイト",
  github: {
    me: "https://github.com/kkhys/me",
    content: "https://github.com/kkhys/content",
  },
} as const;

// Single source for how page titles/descriptions resolve, so <title> and
// og:title can never drift apart.
export const resolveTitle = (title?: string | undefined): string =>
  title ? `${title}｜${siteConfig.title}` : siteConfig.title;

export const resolveDescription = (description?: string | undefined): string =>
  description ?? siteConfig.description;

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
  // A stand-in until there is a playlist to link: the name is made up, and
  // the address is Apple Music itself.
  playlist: { title: "Working Late", url: "https://music.apple.com/" },
  lgtm: "https://lgtm.kkhys.me",
  trends: "https://trends.kkhys.me",
  zenn: {
    url: "https://zenn.dev/kkhys",
    feed: "https://zenn.dev/kkhys/feed",
  },
} as const;
