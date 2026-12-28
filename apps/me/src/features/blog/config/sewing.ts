export type SewingSection = { title: string; ids: readonly string[] };

// Reading order of the sewing hub (/blog/sewing). A Sewing post missing here
// still shows up on the page, in its last section.
export const sewingSections = [
  {
    title: "はじめに",
    ids: ["b1kz3cx", "b18h0sv"],
  },
  {
    title: "ストライプジャケットの製作日記",
    ids: [
      "b1m5dqt",
      "b1f6hrt",
      "b1unnjz",
      "b1een2s",
      "b1xyhak",
      "b1ppa5c",
      "b18hx9f",
      "b15hxth",
      "b1u6guf",
    ],
  },
  {
    title: "オーダーメイドパーカーの製作日記",
    ids: ["b1ksd56", "b1ucke3"],
  },
  {
    title: "シャツ",
    ids: ["b19rznx", "b1sn7j4", "b1xaghk"],
  },
  {
    title: "ジャケットとアウター",
    ids: ["b1ppzqs", "b1pvzx9", "b1qfpj3", "b1mdrmc"],
  },
  {
    title: "スーツ",
    ids: ["b17hxr4", "b1vx358", "b1xulje", "b1sejve", "b1ludyf", "b1x0vx7"],
  },
  {
    title: "小物",
    ids: ["b1kqs2h", "b1w6ulw"],
  },
] as const satisfies readonly SewingSection[];
