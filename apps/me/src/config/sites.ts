import { me } from "#/config/site";

export type SatelliteSite = {
  label: string;
  href: string;
  description: string;
};

// Display order for /about and llms.txt: personal/creative sites first,
// tooling last.
export const sites = [
  {
    label: "Trends",
    href: me.trends,
    description: "国内外で話題になった技術記事を1日1回まとめるダイジェスト",
  },
  {
    label: "LGTM",
    href: me.lgtm,
    description: "GitHubのPRレビューで使うLGTM画像",
  },
] as const satisfies SatelliteSite[];
