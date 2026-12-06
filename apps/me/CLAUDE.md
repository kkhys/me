# CLAUDE.md

Personal blog (kkhys.me) with the artwork and fashion design gallery under `/art` and the photo diary under `/diary`, the `@kkhys/me` app of the kkhys monorepo. Astro 7 static site on Cloudflare Pages. TypeScript strictest mode. Vanilla CSS (kiso.css reset + uchu.css OKLCH palette via `@kkhys/styles`). React is server-side only (Satori OG images via `@kkhys/og`). Path alias: `#/*` → `./src/*`; `#art-images` → one of the gallery's two image trees (see Art Gallery).

## Project Map

- `src/features/` — Self-contained feature modules (art, blog, diary, pages, search, things)
- `src/lib/` — remark/rehype plugins, API wrappers (`api/`), content loaders (`loaders/zenn.ts`), JSON-LD builders (`json-ld.ts`), Expressive Code options (`expressive-code.ts`), the photo OG image builder (`photo-og-image.ts`)
- `src/utils/` — Pure helpers (date, hash, font-loader, base-url, extract-description, image-alt, image-zoom)
- `src/content/` — Repo-side content: `pages/*.mdx` and `external-posts/data.yaml` (not part of the submodule)
- `src/styles/` — Global CSS with light-dark() theme switching
- `src/__tests__/` — Vitest unit tests mirroring source structure
- `me-content/` — Blog MDX, bucket-list YAML, and things YAML (Git submodule)
- `art-content/` — `/art` captions and images (private Git submodule) — see its README for layout and `pnpm ingest`
- `diary-content/` — `/diary` photos at `diary/<YYYY-MM-DD>/<n>.jpg` (private Git submodule)

## Shared Packages

Consumed as source (no build step); this app supplies its own config via thin wrappers.

- `@kkhys/styles` — uchu.css OKLCH palette + shared semantic tokens / base styles; me keeps only prose- and code-specific tokens local
- `@kkhys/seo` — BaseSEO / OpenGraph / TwitterCard primitives, wrapped in `src/components/seo/` (`photo-seo.astro` for the pages whose OG image is one of their own photos: /art and /diary)
- `@kkhys/og` — Satori OG image + favicon generators, wired in `src/pages/api/`
- `@kkhys/ui` — shared Astro components and the helpers behind them; me uses head-meta, skip-link, blur-load / blur-load-noscript, blur-placeholder (the inlined 20px placeholder of content images and memo cards), link-card + link-metadata, favicon, toc-observer (`src/features/blog/components/ui/toc.astro`), the SVG icons under `@kkhys/ui/icons/` (10 in use), and the cached BudouX parser (`src/lib/rehype-budoux.ts`, OG image titles)
- `@kkhys/search` — Pagefind dialog shell, runner, and query helpers, wrapped in `src/features/search/` (see Search below)
- `@kkhys/analytics` — Umami tracker, mounted in `src/layouts/base-layout.astro`

## Content System

8 collections in `src/content.config.ts`: blog (MDX in `me-content/blog/`), pages (MDX in `src/content/pages/`), bucketList (YAML in `me-content/`), things (YAML in `me-content/things/`), externalPost (YAML in `src/content/external-posts/`), zennPost (auto-imported at build time from the Zenn RSS feed `me.zenn.feed` in `src/config/site.ts` by `src/lib/loaders/zenn.ts`), artWorks / artFashion (caption YAML in `art-content/`, see Art Gallery). Blog frontmatter requires `title`, `emoji`, `category`, `publishedAt`. Slugs are Bech32m hashed (7 chars) via `src/utils/hash.ts`.

zennPost entries carry no category or tags, so `siteName` is fixed to Zenn and `category` to Tech; to override one article, add a manual externalPost with the same URL (it takes precedence in `getPublicListEntries`). The loader keeps the previous `Last-Modified` in the loader meta store for conditional requests, and a fetch/parse failure logs and keeps the previously loaded entries instead of failing the build.

`USE_FIXTURE_DATA=true` points blog, bucketList, and things at `src/__fixtures__/content` instead of `me-content`, and the gallery at `src/__fixtures__/art` instead of `art-content`. It is the only switch CI uses; plain `pnpm dev` without the submodules reads an empty `me-content` but fails on a missing `art-content` (see Art Gallery). The diary has no fixtures (see Diary). The Zenn loader has no fixture mode and still fetches the feed.

things (`/things`, the catalogue of things in use) is one YAML list; each item's `id` doubles as the URL fragment that opens it and as a view-transition-name, and `image` is a path relative to the data file, so an item can point at a blog post's photo (`../blog/2026-06-20/03.jpg`). Its categories live in `src/features/things/config/category.ts`. The grid filter, the viewer dialog, and the fragment routing are wired by the script in `src/pages/_things.astro`; the index arithmetic it uses is unit-tested in `src/features/things/utils/gallery.ts`.

Content images (`src/components/ui/image/image.astro`) open a zoomed view on click: the picture sits in a `<button data-zoom>`, and the script in `image-zoom.astro` (rendered by every component that has a `[data-zoom]` trigger — content images, the gallery's `art-figure.astro`, and the diary's `diary-image.astro`) builds one `<dialog>` on first use. The zoomed size stops where one source pixel would exceed one device pixel (`natural width / devicePixelRatio`, never below the inline size), and the file is picked by hand from `data-zoom-srcset` — the inline widths plus 1920 / 2560 / 3840 and the source's own width — because `srcset` selection may settle for a file below the display density. That arithmetic lives in `src/utils/image-zoom.ts` (unit-tested). SVGs zoom to the viewport; remote images and `zoom={false}` (the about avatar) get no button.

Link cards (a URL alone in its paragraph, `src/lib/remark-link-card.ts`) scrape their target at build time. A card to one of this site's own posts is the exception: `getOwnPostMetadata` (`src/features/blog/utils/own-post.ts`) builds it from the blog collection, because the deployed site answers 404 for a post published in the same build. Only its og:image still comes from the deployed site, so a card to a brand-new post has no image until the next build. What those cards render feeds the linking page's `cacheKey` (`getPostCacheKey`), so the incremental build renders the page again when it changes. A scraped external card is not part of the key: a failed scrape stays in the cached page until the post is edited or `astro build --force` runs.

## Art Gallery

`/art` (`src/pages/art/`, `src/features/art/`, `src/layouts/art-layout.astro`) shows two collections from the `art-content` submodule as thumbnail grids — titled works (landscape) and fashion design series (portrait sheets) — and each image has its own detail page: `/art/works/<slug>` and `/art/fashion/<series>/<NN>` (paths built in `features/art/utils/routes.ts`). prev/next on fashion pages run through every sheet in order, crossing series boundaries.

- `art-content/works/works.yaml` — array of `{ slug, title, year }`; the image is `works/<slug>.jpg`. `art-content/fashion/fashion.yaml` — the same per series; images are `fashion/<slug>/NN.jpg`, shown in numeric order. YAML order is display order: the `file()` loader's parser (`features/art/lib/caption-file.ts`) records each item's position as `order` because the data store returns entries sorted by id, and `sortByOrder` restores it (and drops `order`) on load.
- Authoring mistakes fail the build instead of silently dropping a work: `buildWorks` / `buildFashionSeries` throw `ContentMismatchError` for a caption without an image, an image without a caption, or a file in a series directory that is not `NN.jpg`; two files that resolve to the same sheet number (`1.jpg` and `01.jpg`) throw too. The caption files are read and validated once at content-config load (`readCaptionFile`) because Astro's `file()` loader swallows parser errors into an empty collection — that check is what rejects a non-array, an empty file, a duplicate slug, or a missing file (uninitialised submodule) with a message that names the cause.
- `import.meta.glob` patterns must be literals, so the two image trees are separate modules (`features/art/lib/images/art-content.ts` / `fixtures.ts`) and the `#art-images` alias picks one: `astro.config.ts` by `USE_FIXTURE_DATA`, `vitest.config.ts` always the fixtures, `tsconfig.json` the submodule tree.
- Images are pre-sized by `art-content`'s `pnpm ingest` (2400px long edge, sRGB, metadata stripped). Sources are often Adobe RGB; because ingest strips metadata, which would take the embedded profile with it, it converts to sRGB first and re-embeds the sRGB profile. Astro's sharp service honours an embedded profile but cannot recover a stripped one.
- Thumbnails morph into the detail image through CSS-only cross-document view transitions: a `view-transition-name` shared between thumbnail and detail (`utils/routes.ts`), the `@view-transition { navigation: auto }` opt-in, and `<link rel="expect" href="#main" blocking="render">` so the morph target is parsed before the new page is snapshotted — both emitted by `art-layout.astro` only, so the rest of the site navigates without transitions. The root is left out (`:root { view-transition-name: none }`): only the image is snapshotted and animated, and the page around it changes at once. With the root's cross-fade in, the chrome and the title drifted during the transition. Likewise only an image present on both pages animates (`:only-child` rules stop the entry / exit fades), which leaves one animation: a thumbnail and its detail image morphing into each other. A detail page's back link goes to its own thumbnail (`thumbnailPath`; the grid item's `id` is the transition name — on the `<li>`, not the link, which would take a focus ring as the fragment target), and an inline `pagereveal` script on the index scrolls there before the first frame — the browser's own fragment scroll comes after it — and, for the length of the transition, drops the transition name of every thumbnail but the one of the piece we came from (found by matching the thumbnail link against `navigation.activation.from`), and of that one too when it is outside the viewport. So the image never flies off screen (the site nav's Art link, a traversal to another scroll position), and no other thumbnail — each would be a layer of its own in the transition — paints over it as it lands. The opt-in must be inline: with it only in the bundled stylesheet, Chromium ran fresh forward navigations without a transition (back/forward from cache still worked). Browsers without cross-document support (Firefox, as of 2026-08) just navigate. Speculation-rules prerendering was tried and removed: with it present Chromium skipped every transition.
- The pages sit in the site chrome (`base-layout.astro`) and stay inside the 42rem body column, in the site's own vocabulary: prose-style section headings, `--radius-md` framed thumbnails, a `--radius-lg` framed detail image under a post-style title. One component (`features/art/components/art-figure.astro`) renders both kinds of detail page; `fitHeight` caps a portrait sheet at 60% of the viewport height, so the sheet and its pager fit on one screen: `block-size: min(60dvh, calc(100cqi / var(--ratio)))`, where the second term is the sheet's height at the column's width (`.stage` is the size container). Both terms are definite, so the box exists before the image decodes, and `sizes` mirrors the cap (`min(48vh, 42rem, 100vw)` for a 4:5 sheet). The rule doubles its class (`.frame.frame--fit-height img`) to outrank BlurImage's own `img { width: 100%; height: auto }`: at equal specificity the bundle order decides, and dev and build order the two differently — in a build the sheet had no size until its image loaded.
- No library of its own, and two small scripts on the detail pages: the shared image zoom (`image-zoom.astro`; a transparent `<button>` over the image is the trigger, since the picture's block markup cannot sit inside a button), and an inline script in `pager.astro` that carries the scroll position across prev / next, so stepping through the pieces never jumps back to the top. It restores synchronously while `<main>` is still being parsed, holding the page tall enough with a temporary `min-height` on `<html>`: the first frame arrives before the footer is parsed, so waiting for `pagereveal` or `DOMContentLoaded` showed a frame at the wrong position first. The work pages also reserve the tallest work's aspect ratio (`tallestAspectRatio`) so the pager stays at one height. The rest is plain CSS on top of the shared chrome. `yaml` is the one dependency it brings, and only at build time (the caption parser).
- The OG image is the work itself as a variable-height JPEG (`src/lib/photo-og-image.ts`), so `art-layout.astro` renders `components/seo/photo-seo.astro`, which calls the `@kkhys/seo` OpenGraph / TwitterCard primitives directly instead of the app's PNG-card wrappers.
- Detail images have `alt=""`: the figcaption already carries the title, and an alt would be read twice.
- oxlint's `no-map-spread` rejects `{ ...x }` inside `.map` callbacks; that is why the caption parser uses `Object.assign` and `pairCaptionsWithImages` takes a combine callback instead of returning pairs.

## Diary

`/diary` (`src/pages/diary/[...month].astro`, `src/features/diary/`) shows dated photos from the `diary-content` submodule, newest first, one month per page, in the site chrome and the 42rem column like the gallery.

- The page globs `diary-content/diary/**/*.jpg` itself; `buildEntries` (`features/diary/utils/entries.ts`) turns the paths into entries sorted by date, then by file number, and numbers them chronologically, so a photo keeps its number as new ones are added.
- One page per month, so a page stays light however long the diary runs: every month is `/diary/<YYYY-MM>` (`groupByMonth`), an address that never moves, and `/diary` shows the newest month too (the same photos as that month's own page; both are self-canonical).
- `features/diary/components/diary-archive.astro` is the way to a past month: a mono index under the title, one row per year, listing only the months that have photos (a day calendar would be mostly empty). A newer / older pager closes the page.
- No fixture tree and no collection: without the submodule (CI, or a fresh clone) the glob is empty and `/diary` alone builds, with no photos, no archive and no OG image. A fixture build on a machine that has the submodule still renders the real photos.
- `features/diary/components/diary-image.astro` frames each photo like a gallery detail image (`--radius-lg`, hairline, the shared image zoom behind a transparent button) with the date and number as a mono caption; the alt is that same date and number. The caption links to the photo's own address, `/diary/<YYYY-MM>#<number>`: the number never changes, so it is the anchor.
- A page's newest photo is eager / high-priority and supplies its OG image through `photo-seo.astro`.

## Feature Flags

`getFeatures(isDev)` in `src/config/feature.ts` is the one place flags are defined; a flag set to `isDev` is on under `astro dev` and off in every build. Runtime code calls it with `import.meta.env.DEV`, `astro.config.ts` with `command === "dev"`. A flagged page is `_`-prefixed in `src/pages/` so file-based routing skips it, and the `featureRoutes` integration in `astro.config.ts` injects its route only while the flag is on — a build then has no page, sitemap entry, or assets for it. things is behind `things`: to release it, rename `_things.astro` back to `things.astro`, drop its `injectRoute`, and delete the flag with its checks (`src/pages/llms.txt.ts`).

4 categories (Tech, Life, Object, DIY) in `src/features/blog/config/category.ts`. Tags scoped per category in `src/features/blog/config/tag.ts`, validated via `z.enum`.

## How to Work

- Dev tools are managed by the Nix Flake at the repo root (`flake.nix`). Run `direnv allow` once.
- Run scripts from this directory, or from the repo root via `pnpm --filter @kkhys/me <script>`.
- CI: lint → test → type check → build, against fixtures (`USE_FIXTURE_DATA=true`). Add the `skip-ci` label to PRs to skip.
- Deploy: built and shipped locally via `pnpm deploy`; me is not deployed from CI.
- Lint/format: runs automatically via Stop hook (oxlint + oxfmt auto-fix). Fix remaining errors before completing.
- Search: `astro-pagefind` indexes `dist` after `astro build`; only elements marked `data-pagefind-body` (blog post title + body in `src/layouts/blog-layout.astro`) are indexed. The dev server serves `/pagefind/` from `dist`, so run `pnpm build` once before `pnpm dev` to try search locally. The dialog lives in `src/features/search/` as a thin wrapper over `@kkhys/search` (shell, runner, keyboard handling); only the category filter, the result-row template, and the Pagefind meta keys are app-local. No CSP is configured today; adding one needs `script-src` for the dynamic `import()` of `/pagefind/pagefind.js`, `wasm-unsafe-eval` for the Pagefind WASM, and `connect-src 'self'` for fragment fetches.

## Key Context Files

Read these when your task involves their domain:

- `astro.config.ts` — Markdown plugins, integrations (incl. Pagefind and flagged routes), env schema, experimental features
- `src/config/feature.ts` — Feature flags
- `src/content.config.ts` — Collection schemas and validation rules
- `src/features/art/utils/` — Gallery caption pairing, sheet numbering, routes
- `src/features/blog/config/` — Category and tag definitions
- `../../.oxlintrc.json` / `../../.oxfmtrc.json` — Linter / formatter configuration (shared across the monorepo)

## Gotchas

- `exactOptionalPropertyTypes: true` — optional props need `| undefined`, not just `?:`
- `.astro` files can't be imported from `.ts` (tsc doesn't resolve them)
- `art-content/` is excluded from `tsconfig.json` (its `ingest.ts` targets Bun) and from oxlint/oxfmt via the `**/*-content/**` ignore pattern
- Type placement: inline `interface Props` in `.astro`; co-locate in `.ts`; extract to `types.ts` at 3+ consumers; `as const satisfies` for config
