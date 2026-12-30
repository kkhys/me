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

// The self-hosted Umami instance. The website id is public: it ships in the
// tracker tag of every page.
export const analytics = {
  host: "https://analytics.kkhys.me",
  websiteId: "80a06017-d3fc-4362-ae8a-d5de251c3ef5",
} as const;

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
  lgtm: "https://lgtm.kkhys.me",
  trends: "https://trends.kkhys.me",
  zenn: {
    url: "https://zenn.dev/kkhys",
    feed: "https://zenn.dev/kkhys/feed",
  },
} as const;
