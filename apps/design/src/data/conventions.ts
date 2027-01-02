/* Conventions recovered from the apps' own CSS and templates — patterns
   that recur across two or more apps (or the shared packages) but were
   never written down. Rendered by pages/conventions.astro. */

export interface Evidence {
  /** Repo-relative path. */
  path: string;
  line: number;
}

export interface Convention {
  /** The rule in one line. */
  rule: string;
  /** Why / how, in one or two sentences. */
  detail?: string | undefined;
  /** Concrete values the rule fixes (durations, offsets, selectors). */
  values?: string[] | undefined;
  /** Where the rule is visible; needs two or more apps or a shared package. */
  evidence: Evidence[];
  /** Known departures from the rule and where they are. */
  deviation?: string | undefined;
}

export interface ConventionGroup {
  id: string;
  title: string;
  items: Convention[];
}

const REPO = "https://github.com/kkhys/me/blob/main";

export const sourceUrl = (path: string, line: number): string => `${REPO}/${path}#L${line}`;

export const at = (path: string, line: number): Evidence => ({ path, line });

export const CONVENTION_GROUPS: ConventionGroup[] = [
  {
    id: "motion",
    title: "Motion",
    items: [
      {
        rule: "transition の duration は 0.15s か 0.2s の二値。easing は書かない(既定の ease)",
        detail:
          "色・背景色の変化は 0.2s、アイコンや戻るボタンなど小さな chrome は 0.15s。0.18s や 0.1s は例外扱い。",
        values: ["color 0.2s", "background-color 0.2s", "transform 0.15s ease"],
        evidence: [
          at("packages/styles/components.css", 15),
          at("packages/ui/src/site-header.astro", 111),
          at("apps/me/src/components/ui/site-nav.astro", 107),
          at("apps/me/src/features/notes/components/note-header.astro", 52),
          at("apps/trends/src/components/source-toc.astro", 159),
        ],
        deviation:
          "me のトップページのタイルは、ページを開いたときに 0.5s の @keyframes で順に現れる。状態の変化ではなく登場の演出で、transition では書けない(apps/me/src/features/home/components/bento-tile.astro:99)。pointer を乗せたタイルの icon と cover は 0.32s、行き過ぎて戻る easing で動き、画像だけのタイルの写真は 0.6s かけて拡大する(apps/me/src/features/home/components/bento-icon.astro:35)。Tools のタイルは 3 つのアイコンを片側へずらした札の山のように重ね、pointer を乗せると同じ easing で広がる(apps/me/src/features/home/components/bento-tools.astro:70)。",
      },
      {
        rule: "blur-up の解除は例外なく filter 250ms ease-in-out",
        detail:
          "5 アプリと共有パッケージで同一の値。プレースホルダは幅 20px、ぼかしは blur(36px)。",
        values: ["transition: filter 250ms ease-in-out", "filter: blur(36px)", "width: 20"],
        evidence: [
          at("packages/ui/src/link-card.astro", 268),
          at("apps/me/src/components/ui/image/image.astro", 181),
          at("packages/ui/src/blur-image.astro", 102),
          at("apps/lgtm/src/pages/[...page].astro", 227),
        ],
      },
      {
        rule: ":active は押し込みのスケール。要素が大きいほど縮小率は小さい",
        detail: "カード 0.99、タイルやチップ 0.98、ボタン 0.95、アイコンボタン 0.9。",
        values: ["scale(0.99)", "scale(0.98)", "scale(0.95)", "scale(0.9)"],
        evidence: [
          at("packages/styles/components.css", 33),
          at("packages/ui/src/link-card.astro", 161),
          at("apps/me/src/features/blog/components/ui/tag-cloud.astro", 59),
          at("apps/lgtm/src/pages/[...page].astro", 150),
          at("apps/lgtm/src/pages/[id].astro", 224),
        ],
      },
      {
        rule: "hover は彩度ではなく明度で示す。--c-sub から --c-text へ",
        detail:
          "opacity を下げる hover は使わない。既定色が --c-text のブランドリンク(共有ヘッダーのタイトル)は逆向きに --c-sub へ。",
        values: ["color: var(--c-sub)", "&:hover { color: var(--c-text) }"],
        evidence: [
          at("apps/me/src/components/ui/site-nav.astro", 111),
          at("apps/me/src/components/ui/site-footer.astro", 77),
          at("apps/trends/src/components/site-header.astro", 68),
          at("apps/me/src/features/art/components/pager.astro", 89),
        ],
      },
      {
        rule: "リスト行・カードの hover 背景は --c-surface の 50% 透過で固定",
        detail:
          "8 箇所で完全一致。ベタ塗りの --c-surface はメニュー項目など「明確に選択する」要素だけに使う。",
        values: ["background-color: oklch(from var(--c-surface) l c h / 50%)"],
        evidence: [
          at("packages/ui/src/link-card.astro", 180),
          at("apps/me/src/features/blog/components/ui/entry-list.astro", 116),
          at("apps/me/src/features/notes/components/search-dialog.astro", 58),
          at("apps/trends/src/pages/archive.astro", 72),
        ],
        deviation:
          "me のトップページのタイルのうち地色を持つものは、hover で同じ色相を濃くする。無彩色の --c-surface を重ねると地色が濁るため(apps/me/src/features/home/components/bento-tile.astro:166)。",
      },
      {
        rule: "popover / dialog の開閉は入り口と出口の両端を必ず対で宣言する",
        detail:
          "@starting-style と :not([open]) / :not(:popover-open) を組にし、display と overlay を allow-discrete で 0.2s。移動量は popover 4px、dialog 8px。",
        values: [
          "@starting-style",
          "transition-behavior: allow-discrete",
          "translate: 0 4px",
          "translate: 0 8px",
        ],
        evidence: [
          at("packages/search/src/dialog.astro", 112),
          at("apps/me/src/components/ui/site-nav.astro", 180),
          at("apps/me/src/features/blog/components/ui/pagination.astro", 272),
        ],
      },
      {
        rule: "ループするアニメーションはスピナーの回転だけ",
        detail: "1s linear infinite。装飾目的の無限アニメーションは持たない。",
        values: ["animation: spin 1s linear infinite"],
        evidence: [at("packages/ui/src/spinner.astro", 35)],
        deviation:
          "me のトップページは、動き続けるタイルを持つ。地図の現在地の印と天気の絵、写真が入れ替わる Photos、流れ続ける Notes、Playlist の level meter。どれも prefers-reduced-motion では止まる(apps/me/src/features/home/components/bento-map.astro:114)。",
      },
      {
        rule: "スクロール駆動アニメーションは端フェードのマスクにだけ使う",
        detail: "時間ベースの演出には使わない。横スクロールするテーブルとカテゴリナビの 2 箇所。",
        evidence: [
          at("apps/me/src/styles/prose.css", 199),
          at("apps/me/src/features/blog/components/ui/category-navigation.astro", 38),
        ],
      },
      {
        rule: "prefers-reduced-motion では transition を潰し、animation-duration は触らない",
        detail:
          "共有 base.css で一括。唯一の @keyframes はスクロール駆動のマスクなので animation は残す。装飾アニメは局所で opt-in する(me の /art の view transition)。",
        values: ["transition-duration: 0.01ms !important", "scroll-behavior: auto !important"],
        evidence: [
          at("packages/styles/base.css", 126),
          at("apps/me/src/layouts/art-layout.astro", 22),
          at("apps/me/src/layouts/art-layout.astro", 22),
        ],
        deviation:
          "me のギャラリーとズームは、ドラッグを離した後の移動を CSS の transition でも scroll-behavior でもなく、手の速度から始まるバネでフレームごとにスクロールする。base.css の一括指定が届かないので、自分で prefers-reduced-motion を見て即座に移動する(apps/me/src/utils/glide.ts:82)。",
      },
    ],
  },
  {
    id: "links",
    title: "Links",
    items: [
      {
        rule: "chrome(ナビ・フッター・メタ)のリンクは既定で下線なし。hover で下線か色変化",
        values: ["a { color: inherit; text-decoration: none }"],
        evidence: [
          at("packages/ui/src/site-footer.astro", 63),
          at("apps/trends/src/styles/global.css", 33),
          at("apps/me/src/components/ui/site-brand.astro", 37),
          at("apps/me/src/features/notes/components/tag-link.astro", 25),
        ],
      },
      {
        rule: "本文リンクは色付き + text-underline-offset。下線の太さは 1px",
        detail: "prose は --c-link。",
        values: ["text-decoration-thickness: 1px", "text-underline-offset: 4px"],
        evidence: [
          at("apps/me/src/styles/prose.css", 103),
          at("apps/trends/src/pages/about.astro", 190),
        ],
      },
      {
        rule: "外部リンクは target=_blank + rel=noreferrer",
        detail: "noreferrer は noopener を含意するので、rel はこの一語で足りる。",
        values: ['target="_blank" rel="noreferrer"'],
        evidence: [
          at("apps/me/src/features/blog/components/link-handler.astro", 25),
          at("apps/trends/src/components/item-row.astro", 38),
        ],
        deviation:
          "自分のサイトどうし(kkhys.me と *.kkhys.me)のリンクは rel=noopener。noreferrer だと referrer が空になり、着地側の Umami に流入元が残らない(packages/ui/src/site-footer.astro:28、apps/me/src/features/pages/components/site-list.astro:26、apps/trends/src/pages/about.astro:78)。",
      },
      {
        rule: "visited 色を変えるのは prose 本文だけ",
        detail:
          "--c-link-visited の利用箇所は prose.css のみ。それ以外は visited でも色を据え置く。",
        values: ["--c-link-visited"],
        evidence: [at("packages/styles/tokens.css", 55), at("apps/me/src/styles/prose.css", 114)],
      },
      {
        rule: "外部リンクは末尾に move-up-right アイコンをインラインで添える",
        detail: "0.625〜0.75rem、vertical-align -0.05em。",
        values: ["width: 0.625rem", "vertical-align: -0.05em"],
        evidence: [
          at("apps/me/src/features/things/components/thing-viewer.astro", 355),
          at("apps/me/src/features/blog/components/ui/entry-list.astro", 149),
        ],
        deviation:
          "me の /tools はアイコンと名前だけの格子で、全項目が外部リンクなので矢印を付けない。新しいタブで開くことは sr-only の文言で伝える(apps/me/src/pages/tools.astro:39)。",
      },
    ],
  },
  {
    id: "typography",
    title: "Typography",
    items: [
      {
        rule: "見出しは共有 base で palt + text-wrap: balance。本文側の palt は .palt で明示付与",
        values: ['font-feature-settings: "palt"', "text-wrap: balance", ".palt"],
        evidence: [
          at("packages/styles/base.css", 47),
          at("packages/styles/base.css", 76),
          at("apps/me/src/layouts/blog-layout.astro", 135),
          at("apps/trends/src/components/item-row.astro", 37),
        ],
      },
      {
        rule: "文字サイズは小さい側に寄せる。本文は --fs-sm、--fs-base 以上は滅多に使わない",
        detail:
          "--fs-xs 約 60 箇所、--fs-sm 約 43 箇所、--fs-2xs 約 24 箇所に対し、--fs-base 以上は 5 箇所。",
        values: ["--fs-sm", "--fs-xs", "--fs-2xs"],
        evidence: [
          at("packages/styles/tokens.css", 6),
          at("apps/me/src/styles/prose.css", 2),
          at("apps/me/src/features/notes/components/thread-post.astro", 243),
        ],
      },
      {
        rule: "数字が並ぶ箇所は tabular-nums を付ける",
        detail: "日付・件数・ランク・年号・ページ番号。全アプリに分布。日付の書式は YYYY.MM.DD。",
        values: ["font-variant-numeric: tabular-nums", "YYYY.MM.DD"],
        evidence: [
          at("apps/me/src/features/blog/components/ui/entry-list.astro", 136),
          at("apps/me/src/features/notes/components/post-header.astro", 91),
          at("apps/trends/src/components/item-row.astro", 129),
          at("apps/me/src/features/art/components/art-figure.astro", 91),
          at("apps/me/src/features/photos/components/photo-image.astro", 91),
          at("apps/lgtm/src/components/legal-layout.astro", 104),
        ],
      },
      {
        rule: "日付・キャプション・ページャの数値・トークン名は --font-mono",
        values: ["font-family: var(--font-mono)"],
        evidence: [
          at("packages/styles/tokens.css", 36),
          at("apps/me/src/features/photos/components/photo-image.astro", 89),
          at("apps/me/src/features/blog/components/ui/pagination.astro", 198),
        ],
      },
      {
        rule: "日本語の改行は BudouX。CSS 側は .budoux の 2 プロパティと和欧間の補正だけ",
        detail:
          "<Budoux> でラップするか、me のように rehype で本文へ自動適用する。和欧間は kiso.css の text-autospace に任せ、原稿にスペースは書かない。<wbr> をまたぐと空かなくなるので、budouxProcess が直前の 1 文字を .budoux-autospace で包み、1/8em を字間で補う。",
        values: ["word-break: keep-all", "overflow-wrap: anywhere", "letter-spacing: 0.125em"],
        evidence: [
          at("packages/styles/base.css", 57),
          at("apps/me/src/features/blog/components/ui/entry-list.astro", 43),
          at("apps/trends/src/components/digest-hero.astro", 16),
          at("apps/me/src/lib/rehype-budoux.ts", 14),
          at("packages/styles/base.css", 72),
          at("packages/ui/src/budoux.ts", 58),
        ],
      },
      {
        rule: "text-wrap: pretty は使わない",
        detail: "長い CJK 本文で Chrome のレンダラが落ちるため、prose では明示的に回避している。",
        evidence: [at("apps/me/src/styles/prose.css", 11)],
      },
      {
        rule: "letter-spacing は原則 0。例外は mono キャプションの 0.02em",
        values: ["letter-spacing: 0.02em"],
        evidence: [at("apps/me/src/features/photos/components/photo-image.astro", 94)],
      },
      {
        rule: "行送りは UI が --lh-sm、読み物が --lh-base、prose 本文だけ 2",
        values: ["--lh-sm: 1.5", "--lh-base: 1.75", "line-height: 2"],
        evidence: [
          at("packages/styles/tokens.css", 18),
          at("apps/me/src/features/notes/components/thread-post.astro", 244),
          at("apps/me/src/styles/prose.css", 17),
        ],
      },
    ],
  },
  {
    id: "layout",
    title: "Spacing & shell",
    items: [
      {
        rule: "body グリッドの行名は [top] auto [main-start] 1fr [main-end] auto [bottom]",
        detail: "共有ヘッダー・フッターはこの行名に自分を配置する。",
        values: ["grid-template-rows: [top] auto [main-start] 1fr [main-end] auto [bottom]"],
        evidence: [
          at("apps/lgtm/src/styles/global.css", 32),
          at("packages/ui/src/site-header.astro", 74),
          at("packages/ui/src/site-footer.astro", 41),
        ],
      },
      {
        rule: "本文カラムは 640px 未満で padding-inline 1rem、640px 以上で 0",
        detail: "42rem をフルに使う。",
        values: ["padding-inline: 1rem", "@media (width >= 640px) { padding-inline: 0 }"],
        evidence: [
          at("apps/me/src/layouts/base-layout.astro", 130),
          at("apps/me/src/components/ui/site-footer.astro", 56),
          at("apps/trends/src/components/digest-view.astro", 108),
        ],
      },
      {
        rule: "ブレークポイントは 640 / 768 / 1280px の 3 段。range syntax で書く",
        values: ["(width >= 640px)", "(width >= 768px)", "(width >= 1280px)"],
        evidence: [
          at("apps/me/src/layouts/base-layout.astro", 136),
          at("apps/me/src/pages/art/index.astro", 191),
        ],
      },
      {
        rule: "右サイドバー(目次)は 1280px 以上でのみ fixed で出す",
        values: ["position: fixed", "top: 13rem", "right: 2rem"],
        evidence: [
          at("apps/me/src/layouts/blog-layout.astro", 207),
          at("apps/trends/src/components/digest-view.astro", 90),
          at("apps/me/src/features/blog/components/ui/toc.astro", 43),
        ],
      },
      {
        rule: "縦リズムは --space-1 / 2 / 3 を最小単位に、セクション間は --space-8〜12",
        detail:
          "margin / padding / gap でトークンと一致する値は var(--space-*) で書く。0.125rem や 2.5rem のようにトークンのない値だけ生 rem。",
        values: ["--space-1: 0.25rem", "--space-3: 0.75rem", "--space-8: 2rem", "--space-12: 3rem"],
        evidence: [
          at("apps/me/src/layouts/blog-layout.astro", 347),
          at("apps/me/src/features/notes/components/thread-post.astro", 262),
        ],
      },
      {
        rule: "幅の上限は用途別に 2 種: 読み物 42rem、ドキュメント 84rem",
        values: ["--content-width: 42rem", "--site-width: 84rem"],
        evidence: [
          at("packages/styles/tokens.css", 41),
          at("apps/design/src/styles/global.css", 28),
        ],
      },
      {
        rule: "コンテナクエリは局所レイアウトにだけ使う",
        detail:
          "メディアクエリの代替ではない。alert ブロック、design のステージ列、link-card の画像幅の上限(cqi)と狭いカードの行高。",
        evidence: [
          at("apps/me/src/features/blog/components/ui/blocks/alert-block.astro", 39),
          at("packages/ui/src/link-card.astro", 153),
        ],
      },
    ],
  },
  {
    id: "images",
    title: "Images",
    items: [
      {
        rule: "blur-up は 20px のプレースホルダを data URI で背景に敷き、.image-loaded で blur(36px) を解く",
        detail:
          "HTML に埋め込むので初回描画から出る。URL 参照だと届くまで枠が空になり、ダークモードでは黒い画像に見える。",
        values: ["blurDataUri(path)", "filter: blur(36px)"],
        evidence: [
          at("packages/ui/src/blur-placeholder.ts", 28),
          at("packages/ui/src/blur-image.astro", 50),
          at("apps/me/src/components/ui/image/image.astro", 43),
          at("apps/lgtm/src/pages/[...page].astro", 34),
        ],
        deviation:
          "link-card の og:image はリモートで、ビルド中に取得しないため URL 参照のまま: packages/ui/src/link-card.astro:62",
      },
      {
        rule: "解除ハンドラは onload と onerror の両方をインライン属性で付ける",
        detail: "共有ヘルパ blurLoadHandlers を使う。",
        values: ['blurLoadHandlers(".blur-load")'],
        evidence: [
          at("packages/ui/src/blur-load.ts", 11),
          at("packages/ui/src/blur-image.astro", 83),
          at("apps/me/src/components/ui/image/image.astro", 53),
        ],
      },
      {
        rule: "JS 無効時は noscript でブラーを解く。全レイアウトが BlurLoadNoscript を置く",
        evidence: [
          at("packages/ui/src/blur-load-noscript.astro", 8),
          at("apps/me/src/layouts/base-layout.astro", 78),
        ],
      },
      {
        rule: "配信形式は avif、quality 80、widths + 明示 sizes。フォールバックは元形式の 1 枚だけ",
        detail:
          "Astro の <Picture> は全幅をフォールバック形式でも書き出す。AVIF 非対応のブラウザしか取りに来ないファイルがビルド出力の 3 割を占め、Cloudflare Pages の上限 20,000 ファイルを超えたので、AvifPicture(@kkhys/ui)で <picture> を組む。",
        values: ['format="avif"', "quality={80}", "widths={[...]}", 'sizes="..."'],
        evidence: [
          at("packages/ui/src/picture-sources.ts", 35),
          at("apps/me/src/components/ui/image/image.astro", 32),
          at("apps/me/src/features/photos/components/photo-image.astro", 40),
          at("apps/me/src/features/art/components/art-figure.astro", 62),
          at("packages/ui/src/link-card.astro", 133),
        ],
      },
      {
        rule: "遅延読み込みは loading=lazy と decoding=async を対で。優先画像は eager + fetchpriority=high",
        values: ['loading="lazy" decoding="async"', 'loading="eager" fetchpriority="high"'],
        evidence: [
          at("packages/ui/src/link-card.astro", 99),
          at("apps/lgtm/src/pages/[...page].astro", 91),
          at("packages/ui/src/blur-image.astro", 81),
        ],
      },
      {
        rule: "CLS 回避のため aspect-ratio を CSS 変数で流し込む",
        values: ["aspect-ratio: var(--aspect-ratio)"],
        evidence: [
          at("apps/me/src/components/ui/image/image.astro", 151),
          at("packages/ui/src/link-card.astro", 253),
        ],
      },
      {
        rule: "装飾画像と、キャプションが本文を持つ画像は alt を空にする",
        detail:
          "二重読み上げを避ける。me の図版はキャプションと alt が同文のときだけ空にする(figureAlt)。",
        values: ['alt=""'],
        evidence: [
          at("apps/me/src/features/art/components/art-figure.astro", 57),
          at("packages/ui/src/link-card.astro", 87),
          at("apps/me/src/utils/image-alt.ts", 6),
        ],
      },
      {
        rule: "アバターは円形 + 内側 1px の outline",
        values: [
          "border-radius: 50%",
          "outline: 1px solid var(--c-border)",
          "outline-offset: -0.5px",
        ],
        evidence: [
          at("apps/me/src/features/notes/components/avatar.astro", 25),
          at("apps/me/src/features/notes/components/search-dialog.astro", 74),
        ],
      },
    ],
  },
  {
    id: "interaction",
    title: "Interaction & focus",
    items: [
      {
        rule: "フォーカスリングは 1 種。クリップされる要素だけ負の offset で内側に描く",
        detail: "full-bleed な行やカードなど 7 箇所で同じ意図。",
        values: ["outline-offset: calc(-1 * var(--ring-width))"],
        evidence: [
          at("packages/styles/base.css", 8),
          at("apps/me/src/features/blog/components/ui/entry-list.astro", 120),
          at("apps/me/src/features/notes/components/search-dialog.astro", 64),
          at("apps/trends/src/pages/archive.astro", 77),
        ],
        deviation:
          "lgtm の一覧は、内側に描いたリングが filter 付きの画像の下に隠れるので、リンクではなくタイルが外側に描く(apps/lgtm/src/pages/[...page].astro:154)。",
      },
      {
        rule: "スクロールバーはページ 8px、内側スクローラ 3px + --c-sub。Firefox は @supports で分岐",
        values: ["::-webkit-scrollbar { width: 3px }", "@supports (-moz-appearance: none)"],
        evidence: [
          at("packages/styles/base.css", 24),
          at("apps/me/src/features/blog/components/ui/toc.astro", 26),
          at("packages/styles/base.css", 96),
          at("apps/trends/src/components/source-toc.astro", 84),
        ],
      },
      {
        rule: "モーダルとメニューは JS を書かず popover / dialog + invoker commands で開く",
        values: ['command="show-modal"', "commandfor", "popovertarget", 'closedby="any"'],
        evidence: [
          at("apps/me/src/features/search/components/search-button.astro", 17),
          at("packages/search/src/dialog.astro", 30),
          at("apps/me/src/components/ui/site-nav.astro", 37),
          at("apps/me/src/features/blog/components/ui/pagination.astro", 66),
        ],
        deviation:
          "me の画像ズームはスクリプトで開く。拡大サイズと読み込むファイルを画面の devicePixelRatio から決める必要があり、dialog 自体も初回クリックで生成する(apps/me/src/components/ui/image/image-zoom.astro:592)。",
      },
      {
        rule: "モーダル dialog の ::backdrop は 30% の yin スクリムに blur(8px) を重ねる",
        detail:
          "ダークテーマでは暗いスクリムだけだと背景との差が出ないので、ぼかしで手前と奥を分ける。",
        values: ["background: oklch(var(--uchu-yin-raw) / 30%)", "backdrop-filter: blur(8px)"],
        evidence: [
          at("packages/search/src/dialog.astro", 127),
          at("apps/trends/src/features/ask/components/ask-dialog.astro", 170),
          at("apps/me/src/components/ui/image/image-zoom.astro", 58),
        ],
        deviation:
          "me の things ビューアは全画面の dialog 自体を 85% の --c-bg と blur(40px) にし、::backdrop は透明のまま(apps/me/src/features/things/components/thing-viewer.astro:151)。",
      },
      {
        rule: "アンカーポジショニングには必ず @supports not のフォールバックを添える",
        values: ["@supports not (anchor-name: --x)", "@position-try"],
        evidence: [
          at("apps/me/src/components/ui/site-nav.astro", 138),
          at("apps/me/src/features/blog/components/ui/pagination.astro", 203),
          at("apps/me/src/layouts/blog-layout.astro", 279),
        ],
      },
      {
        rule: "テキスト入力は 16px 未満にしない",
        detail: "iOS がフォーカス時にズームするのを防ぐ。",
        values: ["font-size: max(16px, var(--fs-base))"],
        evidence: [at("packages/search/src/dialog.astro", 185)],
      },
      {
        rule: "内側スクローラには overscroll-behavior: contain を付ける",
        values: ["overscroll-behavior: contain"],
        evidence: [
          at("apps/me/src/features/blog/components/ui/toc.astro", 113),
          at("packages/search/src/dialog.astro", 277),
          at("apps/trends/src/components/source-toc.astro", 121),
        ],
      },
      {
        rule: "クリック可能なカードは user-select: none",
        evidence: [
          at("packages/ui/src/link-card.astro", 154),
          at("apps/me/src/components/ui/image/image.astro", 131),
        ],
      },
      {
        rule: "ボタンは共有 .btn と 3 つの variant。個別実装は chrome の丸アイコンボタンだけ",
        values: ["height: 2.25rem", "--radius-md", "--fs-sm", "--fw-medium", "1.5rem の丸ボタン"],
        evidence: [
          at("packages/styles/components.css", 5),
          at("packages/ui/src/site-header.astro", 101),
          at("apps/me/src/features/search/components/search-button.astro", 29),
        ],
      },
      {
        rule: "無効状態は opacity + pointer-events: none",
        values: ["opacity: 0.5", "opacity: 0.25", "pointer-events: none"],
        evidence: [
          at("packages/styles/components.css", 37),
          at("apps/me/src/features/blog/components/ui/pagination.astro", 181),
        ],
      },
    ],
  },
  {
    id: "icons",
    title: "Icons",
    items: [
      {
        rule: "アイコンは Lucide 由来の線画。属性は定型",
        values: [
          'viewBox="0 0 24 24"',
          'fill="none"',
          'stroke="currentColor"',
          'stroke-width="2"',
          'stroke-linecap="round"',
        ],
        evidence: [
          at("packages/ui/src/icons/globe.svg", 1),
          at("packages/ui/src/site-header.astro", 40),
          at("packages/ui/src/icons/search.svg", 1),
          at("packages/ui/src/icons/copy.svg", 1),
        ],
      },
      {
        rule: "ブランドアイコンだけ fill=currentColor + 独自 viewBox",
        evidence: [at("apps/me/src/components/icons/zenn.svg", 1)],
      },
      {
        rule: "表示サイズは 0.875rem / 1rem / 1.125rem の 3 段",
        evidence: [
          at("packages/ui/src/site-header.astro", 40),
          at("packages/styles/components.css", 51),
          at("apps/me/src/features/search/components/search-button.astro", 51),
        ],
        deviation:
          "me の /tools のアプリアイコンは UI の記号ではなく内容そのものなので 3.5rem で出す。SVG のロゴは macOS のアイコン本体と同じ大きさの板に載せて揃える(apps/me/src/pages/tools.astro:40)。",
      },
      {
        rule: "装飾アイコンは aria-hidden、意味を持つものは親に aria-label",
        evidence: [
          at("apps/me/src/features/notes/components/thread-post.astro", 82),
          at("apps/me/src/components/ui/site-nav.astro", 40),
          at("apps/me/src/features/blog/components/ui/blocks/alert-block.astro", 30),
        ],
      },
    ],
  },
  {
    id: "feedback",
    title: "Feedback & loading",
    items: [
      {
        rule: "検索の状態表示は p[role=status]。空のときも sr-only で残し、ライブリージョンを外さない",
        evidence: [at("packages/search/src/dialog.astro", 58)],
      },
      {
        rule: "検索結果の文言は共有 runner で全アプリ同一",
        values: ["「{query}」に一致する〜はありません", "{total} 件中 {shown} 件を表示"],
        evidence: [at("packages/search/src/runner.ts", 62)],
      },
      {
        rule: "検索結果は 10 件ずつ。一覧の末尾の「さらに表示」が見えたら次の 10 件を自動で足す",
        detail:
          "ボタンは残す: 押しても足せる、↓ で届く、全件出ると消えて終わりが分かる。IntersectionObserver の root はダイアログ内のスクロール領域、rootMargin は 2 行ぶんの 100px。ボタン経由のフォーカスは足した先頭行へ移す。ヒット数分の fragment を一度に読まない。",
        values: ["pageSize: 10", "さらに表示", "rootMargin: 0px 0px 100px 0px"],
        evidence: [
          at("packages/search/src/dialog.astro", 61),
          at("packages/search/src/runner.ts", 208),
          at("packages/search/src/dialog-setup.ts", 116),
          at("packages/search/src/dialog-setup.ts", 144),
        ],
      },
      {
        rule: "見出しで節に分かれるページの検索結果は、重みが最大の sub_result を 1 件選び「ページ名 / 節の見出し」で出す",
        detail:
          "Pagefind は sub_results を文書順で返すので pickSubResult が選び直す。節に当たらないヒットはページ自身として扱い、ページ名だけを出す。",
        values: ["pickSubResult", "toSectionHref"],
        evidence: [
          at("packages/search/src/sub-result.ts", 15),
          at("apps/design/src/components/search-dialog.astro", 129),
          at("apps/trends/src/features/search/components/search-dialog.astro", 225),
        ],
      },
      {
        rule: "無限スクロールは IntersectionObserver + rootMargin 200px。スピナーは最低 500ms 出す",
        detail: "終端と失敗はテキストで告知する。",
        values: ['rootMargin: "200px"', "500ms"],
        evidence: [
          at("packages/ui/src/infinite-scroll.ts", 149),
          at("packages/ui/src/infinite-scroll.ts", 9),
          at("apps/lgtm/src/pages/[...page].astro", 113),
        ],
      },
      {
        rule: "ローディング枠は grid 中央寄せ、padding 2rem、--fs-xs",
        evidence: [at("packages/ui/src/infinite-scroll.astro", 43)],
      },
      {
        rule: "空状態は 1 行のテキストだけ(ページの言語で)。イラストやアイコンは置かない",
        evidence: [
          at("apps/me/src/features/blog/components/ui/entry-list.astro", 90),
          at("apps/trends/src/components/service-card.astro", 31),
        ],
      },
    ],
  },
  {
    id: "head",
    title: "Head & meta",
    items: [
      {
        rule: "meta color-scheme を CSS より先に置く",
        detail:
          "ダーク環境での白フラッシュ防止。同じコメントが 4 アプリにある。lang は文書の言語に合わせる(lgtm は en)。",
        values: ['<meta name="color-scheme" content="light dark">'],
        evidence: [
          at("apps/me/src/layouts/base-layout.astro", 47),
          at("apps/lgtm/src/layouts/layout.astro", 27),
          at("apps/trends/src/layouts/base-layout.astro", 25),
        ],
      },
      {
        rule: "favicon は 4 点セット",
        values: [
          'favicon.ico sizes="32x32"',
          "icon.svg",
          "apple-touch-icon.png",
          "manifest.webmanifest",
        ],
        evidence: [
          at("apps/me/src/layouts/base-layout.astro", 47),
          at("apps/trends/src/layouts/base-layout.astro", 25),
        ],
      },
      {
        rule: "Web フォントは読まない。本文は system-ui、フォントファイルは Satori が描く画像専用",
        values: ["font-family: system-ui, sans-serif"],
        evidence: [
          at("packages/styles/base.css", 17),
          at("apps/me/src/components/emoji-svg.tsx", 18),
          at("apps/lgtm/src/components/seo/opengraph-image.tsx", 10),
        ],
      },
      {
        rule: "OG 画像は 1200×630。中身はアプリごとに決める",
        detail:
          "me はページのアドレスから描く文字のないグラデーション。正方形に切り抜かれても欠けるものがない。lgtm は LGTM の文字を中央に置くカード。",
        evidence: [
          at("packages/seo/src/open-graph.astro", 47),
          at("apps/me/src/lib/og-gradient.ts", 7),
          at("apps/lgtm/src/components/seo/opengraph-image.tsx", 38),
        ],
      },
      {
        rule: "description は 200 字に切る。既定値をどのアプリも上書きしない",
        values: ["truncateDescription"],
        evidence: [
          at("packages/seo/src/base-seo.astro", 25),
          at("packages/seo/src/open-graph.astro", 51),
        ],
      },
      {
        rule: "Umami は websiteId と domains を対で渡す。イベント名は kebab-case、プロパティは data-umami-event-* で渡す",
        detail:
          "計測対象はナビ、検索、記事内の導線、外部リンク。検索語のような自由入力は送らない。",
        values: ["data-umami-event", "data-umami-event-*"],
        evidence: [
          at("apps/me/src/layouts/base-layout.astro", 71),
          at("apps/me/src/components/ui/site-nav.astro", 24),
        ],
      },
      {
        rule: "JSON-LD は script[is:inline][type=application/ld+json] に set:html で流す",
        evidence: [
          at("apps/me/src/components/seo/json-ld.astro", 9),
          at("packages/seo/src/json-ld.astro", 23),
        ],
      },
    ],
  },
  {
    id: "dark",
    title: "Dark mode",
    items: [
      {
        rule: "ダークの境界線は色ではなく不透明度で作る。ライトはグレーの実色",
        values: ["oklch(var(--uchu-yang-raw) / 10%)"],
        evidence: [
          at("packages/styles/tokens.css", 46),
          at("apps/me/src/styles/global.css", 57),
          at("apps/me/src/styles/prose.css", 235),
        ],
      },
      {
        rule: "影とグローはダークでだけ効かせ、ライトでは透明に落とす",
        evidence: [
          at("apps/me/src/features/blog/components/ui/toc.astro", 96),
          at("apps/me/src/components/ui/image/image.astro", 137),
        ],
      },
      {
        rule: "外部由来の画像(favicon)はダークでもライト地を敷く",
        evidence: [at("packages/ui/src/link-card.astro", 231)],
      },
      {
        rule: "配色は OS に従うのが既定。読み手が選べるアプリは、選択を localStorage に置き、:root の color-scheme を固定する",
        detail:
          "色はすべて light-dark() のトークンなので、切替は color-scheme の 1 行で済む。保存した選択は <head> の inline script が最初の描画より前に当てる。",
        values: ["color-scheme: light dark", "color-scheme: dark", "localStorage"],
        evidence: [
          at("apps/design/src/styles/global.css", 21),
          at("apps/design/src/components/theme-init.astro", 14),
          at("apps/me/src/styles/global.css", 23),
          at("apps/me/src/utils/color-scheme.ts", 18),
        ],
        deviation:
          "me は :root の属性ではなく color-scheme の meta に選択を書き、CSS は :has() で meta に従う(apps/me/src/styles/global.css:23)。meta は、stylesheet が届く前の canvas の色と、ブラウザが描く UI の配色も決める。配色ごとに別の画像は 2 枚とも描いて .scheme-light / .scheme-dark で片方だけ見せる(apps/me/src/styles/global.css:226)。<source media> は OS の設定しか見ないため。切り替えは root の view transition で、押した segment から円で開く(apps/me/src/components/ui/site-preferences.astro:344)。lgtm と trends は切替を持たない。",
      },
      {
        rule: "box-shadow は原則 --shadow-sm だけ。多層の落ち影はモーダルと、me のガラスの部品に限る",
        values: ["0 14px 28px -6px", "0 2px 4px -1px", "--shadow-glass"],
        evidence: [
          at("packages/styles/tokens.css", 39),
          at("packages/search/src/dialog.astro", 96),
          at("apps/me/src/styles/global.css", 73),
        ],
        deviation:
          "me は、content の上に浮く部品を .glass にしている(apps/me/src/styles/global.css:251)。画像の上の label、gallery の件数と送りボタン、拡大表示の操作、popover、固定の検索ボタンとメニューボタン、目次の panel がそれで、hairline と --shadow-sm の代わりに縁の光(--c-glass-rim)と 2 層の影(--shadow-glass)を持ち、後ろを backdrop-filter でぼかす。検索ダイアログは @kkhys/search の custom property から同じ地を受け取り、影は自分のものを保つ(apps/me/src/styles/global.css:272)。SVG filter を backdrop に描ける Chromium では、縁で背景を屈折させる(apps/me/src/utils/liquid-glass.ts:197)。タイルや本文のような content はガラスにせず、ガラスの上にガラスも重ねない。画像の上の label は、後ろになる画像の明るさを build 時に測り、label だけ color-scheme を切り替える(apps/me/src/features/home/utils/tone.ts:86)。prefers-reduced-transparency では 92% の面に、prefers-contrast: more では不透明の面と枠に戻す(apps/me/src/styles/global.css:293)。",
      },
    ],
  },
  {
    id: "misc",
    title: "Other patterns",
    items: [
      {
        rule: "リセットは kiso.css を @layer reset で読む。import 4 行の順序は全アプリ共通",
        evidence: [
          at("apps/me/src/styles/global.css", 1),
          at("apps/lgtm/src/styles/global.css", 1),
        ],
      },
      {
        rule: "アプリ固有の色は @layer tokens 内で --c-* を追加する",
        detail: "コンポーネントから --uchu-* を直接使わない。",
        values: ["--c-star", "--c-faint", "--c-bg-gray", "--c-codeblock-bg"],
        evidence: [
          at("apps/trends/src/styles/global.css", 17),
          at("apps/lgtm/src/styles/global.css", 14),
          at("apps/me/src/styles/global.css", 27),
        ],
      },
      {
        rule: "アンカーの飛び先には scroll-margin を置く",
        values: ["scroll-margin: 3rem", "scroll-margin-top: 1.25rem"],
        evidence: [
          at("apps/me/src/features/blog/components/ui/blocks/heading.astro", 28),
          at("apps/trends/src/components/source-card.astro", 63),
          at("apps/me/src/pages/art/index.astro", 179),
        ],
      },
      {
        rule: "サーフェスに載せる小アイコンは 2〜2.5rem 角、--radius-md、--c-surface、--shadow-sm",
        evidence: [
          at("apps/me/src/components/ui/emoji-eye-catch.astro", 21),
          at("apps/me/src/features/blog/components/ui/site-icon.astro", 28),
        ],
      },
      {
        rule: "行数を切るときは text-overflow ではなく -webkit-line-clamp",
        values: ["-webkit-line-clamp: 2", "-webkit-line-clamp: 1"],
        evidence: [
          at("packages/ui/src/link-card.astro", 202),
          at("apps/me/src/features/blog/components/ui/toc.astro", 182),
          at("apps/trends/src/components/source-toc.astro", 180),
        ],
      },
    ],
  },
];
