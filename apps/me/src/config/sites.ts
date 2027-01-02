import { me } from "#/config/site";

export interface SatelliteSite {
  label: string;
  href: string;
  description: string;
  descriptionEn: string;
}

// Display order for /about and llms.txt: personal/creative sites first,
// tooling last.
export const sites = [
  {
    label: "Trends",
    href: me.trends,
    description: "国内外で話題になった技術記事を1日1回まとめるダイジェスト",
    descriptionEn: "A daily digest of the tech articles people are talking about, in Japanese",
  },
  {
    label: "LGTM",
    href: me.lgtm,
    description: "GitHubのPRレビューで使うLGTM画像",
    descriptionEn: "LGTM images for GitHub pull request reviews",
  },
] as const satisfies SatelliteSite[];
