# CLAUDE.md

`@kkhys/ui` — shared Astro UI components, consumed as source (no build
step).

- `spinner.astro` — loading spinner. Rendered inside `infinite-scroll.astro`
  (me's /notes and lgtm never import it directly); the design demo imports
  it on its own. Colors via the shared `--c-*` tokens from `@kkhys/styles`.
  `role="status"` with a `label` prop (default "Loading"; me's /notes passes
  読み込み中 through `loadingLabel`).
- `budoux.astro` — wraps its slot and inserts `<wbr>` at Japanese phrase
  boundaries (me / trends / design demo). A `<wbr>` between Japanese and
  Latin text suppresses `text-autospace`, so the character before it is
  wrapped in `.budoux-autospace` (styled in `@kkhys/styles` base.css):
  write copy without spaces around Latin words.
- `budoux` (`src/budoux.ts`) — cached BudouX HTML parser behind the
  component; also used directly for OG image titles, me's rehype plugin,
  and design's prose helper.
- `site-header.astro` / `site-footer.astro` — the centered small-site
  chrome. Header: lgtm (`layouts/layout.astro`); design renders it only in
  its component demo. Footer: lgtm, plus the design demo. me, trends, and the
  design shell keep their own header / footer. Both expect the consumer's
  body grid to define the `[top]` / `[main-start]` / `[main-end]` /
  `[bottom]` row names. Header props: `title` (required), `href` (renders
  the title as a link — lgtm), `showBack` + `backLabel` (a back-to-home
  button on subpages),
  `historyBackLabel` (opts the back button into `history.back()`
  for a visitor who came from the same site, so the bfcache brings an
  infinite-scroll feed back where they left it; the value replaces the
  accessible name then. Behaviour in `history-back.ts`, a plain home
  link otherwise),
  `heading` (renders the title as the page's `<h1>` — lgtm), and the
  `actions` slot that pins controls to the right edge. Footer props: `author` (required),
  `authorUrl` (the author's own site, kkhys.me; linked with `rel="noopener"`
  and not `noreferrer`, so that site's analytics sees which sister site the
  visit came from), `links`, and `navLabel` (names the footer nav in the
  page's language).
- `skip-link.astro` — the "skip to content" link placed first in `<body>`;
  hidden until keyboard focus, targets `#main` (every layout gives its
  `<main>` that id). `label` is required, in the page's language. Rendered
  by me / lgtm / trends / design.
- `history-back` (`src/history-back.ts`) — `initHistoryBack()`, the
  behaviour behind the header's `historyBackLabel`: it upgrades any
  `a[data-history-back-label]`, so me's /notes wires its own back button
  (`features/notes/components/note-header.astro`) to it.
- `blur-load-noscript.astro` — the no-JS fallback for blur-up images;
  `selector` prop defaults to `.blur-load`.
- `link-card.astro` — display-only compact OG link card (me's blog and
  /notes, design demo): a two-line title over the favicon + hostname row, and the og:image
  flush with the right edge at the row's height. The image keeps its own
  ratio (1.91:1, 16:9, square), so it is never cropped short of half the
  card's width: `inferRemoteSize` reads it at build time, and where that
  cannot run (a `hotlinkImage` card, the demo's local path) the inline
  `onload` adopts the loaded image's ratio. `hotlinkImage` links the
  og:image straight from its origin, with no measuring, placeholder or
  optimised copy: me's note cards pass it, because their metadata is
  resolved ahead of the build and Astro fails a build on a remote image
  that has since gone. One row at
  every width; the card is a size container, and under 24rem the row gets
  shorter instead of stacking. No description: the scraped one is not
  shown. Metadata fetching stays in each app's data layer. Props extend
  `HTMLAttributes<"a">`: `href` required, `title` / `imageSrc` / `favicon` /
  `external` optional; it does the blur-up + responsive image work.
- `favicon` (`src/favicon.ts`) — resolves a declared icon URL into the
  card's `favicon` prop at build time (raster → Astro image pipeline,
  ICO/SVG → data URI, anything dubious → the globe fallback), cached per
  URL.
- `remote-image-store` (`src/remote-image-store.ts`) — what keeps one slow
  host from failing a build. Astro fetches a remote image a second time
  when it generates the optimised files, and a failure there has no
  fallback. So `downloadImage` (15s timeout) is the only network attempt:
  `favicon` and `link-metadata` validate with it, a failure renders the
  card without that image, and a success is kept on disk
  (`node_modules/.cache/remote-images` of the app, or
  `REMOTE_IMAGE_STORE_DIR`). `installRemoteImageFetch` wraps
  `globalThis.fetch` so a GET for a stored URL is answered from the store
  (ETag / 304, so Astro's own cache keeps working); `keepForImageStep`
  stores and installs in one call. When a host cannot be reached, the copy
  an earlier build stored is used. Vitest configs point the store at a
  temp directory.
- `image-signature` (`src/image-signature.ts`) — byte-signature sniffing
  behind that validation; me's metadata layer uses it for og:image too,
  because content-type headers lie.
- `blur-load` (`src/blur-load.ts`) — inline load/error handlers that
  clear a blur-up placeholder; used by me's content images (`image.astro`) and lgtm's feed (`pages/[...page].astro`).
- `blur-placeholder` (`src/blur-placeholder.ts`) — `blurDataUri(source)`:
  the 20px placeholder as a WebP data URI, rendered with sharp from a file
  path (cached per path) or from bytes. Inlined so the blur is there on the
  first paint: behind a URL the placeholder is one more request, and until
  it lands the reserved box is empty (a black image, in dark mode).
  `sourcePath(image)` reads the path Astro keeps on an imported image's
  private `fsPath`; it is undefined for a remote URL, and the caller then
  keeps a `getImage` URL. Used by `blur-image.astro`, me's `image.astro`
  (SVGs excepted), and lgtm's two pages. `link-card.astro` still points at a URL: its og:image
  is remote and is not fetched while rendering.
- `avif-picture.astro` — a `<picture>` for a local raster image: an avif
  `<source>` with every width, and one fallback `<img>` in the source's own
  format, without a `srcset`. Use it instead of Astro's `<Picture>`, which
  writes every width in the fallback format too: files only a browser
  without AVIF requests, and a third of me's build output when it passed
  the 20,000 files Cloudflare Pages accepts. Props: `src` (ImageMetadata) /
  `widths` / `sizes`, plus anything `getImage` takes (`width`, `quality`)
  and `<img>` attributes. The attributes come from `pictureSources`
  (`src/picture-sources.ts`). Rendered by `blur-image.astro` and me's
  `image.astro`; it has no demo of its own, the BlurImage one shows it.
- `blur-image.astro` — the blur-up `<picture>` itself (me's things page, /art
  gallery, /photos and /notes, design demo): 20px inlined placeholder behind a `blur(36px)`, aspect ratio
  reserved. Required: `src` (ImageMetadata) / `alt` / `widths` / `sizes`;
  optional: `width` / `quality` / `priority` /
  `transitionName` / `framed` / `radius` / `aspectRatio` (crops to that
  ratio with a centered cover instead of reserving the source's own — me's
  things grid) / `class`. me's `image.astro`
  keeps its own wrapper (figure, wide breakout).
- `head-meta.astro` — charset, viewport, the color-scheme meta (must come
  before any stylesheet), the @kkhys/og favicon set, and the sitemap link;
  rendered first in `<head>` by all four apps. `colorScheme="light"` for
  a light-only app (none passes it today), `icons={false}` for design, `sitemap={false}` for an app
  without `@astrojs/sitemap` (none passes it today).
- `infinite-scroll.astro` / `paginated-guard.astro` — append-next-page
  scrolling for the /notes (me) and lgtm feeds (container carries `data-current-page`
  / `data-total-pages` / `data-base-path`) and the redirect that bounces
  direct visits to non-first pages. `endMessage` / `errorMessage` /
  `loadingLabel` carry the announced text; the defaults are English, so
  Japanese apps pass their own. The behaviour lives in `infinite-scroll.ts`
  (`initInfiniteScroll(root?)`, unit-tested with linkedom); the component's
  script only calls it. Pass a root to wire markup inserted after load —
  the design site's demo restores its first page and calls it again.
- `toc-active` / `toc-observer` — scrollspy: `pickActiveId` (pure) and
  `observeActiveHeading` (IntersectionObserver over the headings, calls
  back with the active link) for me's TOC and trends' source TOC.
- `link-metadata` —
  `createMetadataFetcher({ enabled, placeholder, notFound, preloaded })`:
  `fetch-site-metadata` plus the repairs link cards have needed (garbled
  legacy charsets, og:* meta the streaming parse never reaches, SVG /
  undecodable og:images, http-only image hosts), memoized per URL. me wraps
  it twice, for the blog's cards and for the notes', behind one production
  check. `fetch-site-metadata`
  parses whatever body comes back without checking the status, so a
  scrape starts by reading the page itself: a non-2xx answer fails the
  fetch — a host that blocks the build's IPs would otherwise become a
  card titled "403" — and the bytes it read are what the repairs below
  re-parse, so the check costs no extra request. `preloaded` is metadata
  resolved ahead of the build and keyed by URL; a hit skips the network
  entirely (me's note cards pass what
  `notes-content/data/link-metadata.json` holds). YouTube video URLs (`youtu.be`, `watch` / `shorts` / `embed` /
  `live`, the `m.` and `music.` hosts) skip the scraper and read oEmbed
  instead: YouTube serves clients it treats as automated a watch page with
  no video metadata, which is what a build on CI gets. oEmbed has no
  description, so the channel name fills that slot, and the thumbnail is
  `maxresdefault` where it exists, else the one oEmbed returns. A channel
  URL has no oEmbed endpoint and carries its og:* meta some 50KB past
  `</head>`, where `fetch-site-metadata` has already stopped parsing — a
  scrape that comes back with no title is retried by re-reading the whole
  document with linkedom, which also covers the charset repair.
- `icons/*.svg` — the 18 Lucide glyphs shared by the apps: `arrow-left`,
  `check`, `copy`, `globe`, `info`, `lightbulb`, `link`,
  `message-square-warning`, `monitor`, `moon`, `move-up-right`,
  `octagon-alert`, `search`, `settings-2`, `sparkles`, `sun`,
  `triangle-alert`, `x`. Import as `@kkhys/ui/icons/<name>.svg` and pass
  `width` / `height` / `class`. `globe` is only used by `link-card.astro`.
  Brand icons stay in the app that uses them.

`.astro` exports can only be imported from `.astro` files (tsc doesn't
resolve them); `./budoux` is the plain-TS entry for `.ts` / `.tsx`
consumers. `vp test run` covers `src/__tests__/`: `blur-load` (selector
targeting, reveal on error), `blur-placeholder` (20px WebP data URI, EXIF
orientation applied, per-path cache, undecodable source rejected, `fsPath`
lookup), `picture-sources` (avif widths on the source, a single fallback
file in the source's format, img attributes passed through),
`budoux` (cached parser, `<wbr>` insertion,
tags preserved, autospace markers), `favicon` (data-URI inlining, rejections, per-URL cache),
`remote-image-store` (store round trip, timeout and error-status handling,
stale copy on an unreachable host, 200 / 304 answers from the store,
pass-through of everything else),
`history-back` (same-origin referrer check, label swap, modified clicks
left to the browser),
`infinite-scroll` (trigger margin, page append, spinner minimum, end /
error announcements, empty or missing paging attributes read as their
defaults, re-init on replaced markup), `link-metadata`
(disabled placeholder, caching, failure retry, an error page refused by
its status, SVG og:image dropped,
YouTube oEmbed routing and thumbnail fallback, a malformed oEmbed answer
left to the scraper, `preloaded` hits bypassing
the network, whole-document re-read when the stream yielded no title),
and `toc-active`
(`pickActiveId`).
