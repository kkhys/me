# CLAUDE.md

Personal blog (kkhys.me), the `@kkhys/me` app of the kkhys monorepo. Astro 7 static site on Cloudflare Pages. TypeScript strictest mode. Vanilla CSS (kiso.css reset + uchu.css OKLCH palette via `@kkhys/styles`). React is server-side only (Satori OG images via `@kkhys/og`). Path alias: `#/*` → `./src/*`.

## Project Map

- `src/features/` — Self-contained feature modules (blog, pages, search, things)
- `src/lib/` — remark/rehype plugins, API wrappers (`api/`), content loaders (`loaders/zenn.ts`), JSON-LD builders (`json-ld.ts`), Expressive Code options (`expressive-code.ts`)
- `src/utils/` — Pure helpers (date, hash, font-loader, base-url, extract-description, image-alt, image-zoom)
- `src/content/` — Repo-side content: `pages/*.mdx` and `external-posts/data.yaml` (not part of the submodule)
- `src/styles/` — Global CSS with light-dark() theme switching
- `src/__tests__/` — Vitest unit tests mirroring source structure
- `me-content/` — Blog MDX, bucket-list YAML, and things YAML (Git submodule)

## Shared Packages

Consumed as source (no build step); this app supplies its own config via thin wrappers.

- `@kkhys/styles` — uchu.css OKLCH palette + shared semantic tokens / base styles; me keeps only prose- and code-specific tokens local
- `@kkhys/seo` — BaseSEO / OpenGraph / TwitterCard primitives, wrapped in `src/components/seo/`
- `@kkhys/og` — Satori OG image + favicon generators, wired in `src/pages/api/`
- `@kkhys/ui` — shared Astro components and the helpers behind them; me uses head-meta, skip-link, blur-load / blur-load-noscript, link-card + link-metadata, favicon, toc-observer (`src/features/blog/components/ui/toc.astro`), the SVG icons under `@kkhys/ui/icons/` (10 in use), and the cached BudouX parser (`src/lib/rehype-budoux.ts`, OG image titles)
- `@kkhys/search` — Pagefind dialog shell, runner, and query helpers, wrapped in `src/features/search/` (see Search below)
- `@kkhys/analytics` — Umami tracker, mounted in `src/layouts/base-layout.astro`

## Content System

6 collections in `src/content.config.ts`: blog (MDX in `me-content/blog/`), pages (MDX in `src/content/pages/`), bucketList (YAML in `me-content/`), things (YAML in `me-content/things/`), externalPost (YAML in `src/content/external-posts/`), zennPost (auto-imported at build time from the Zenn RSS feed `me.zenn.feed` in `src/config/site.ts` by `src/lib/loaders/zenn.ts`). Blog frontmatter requires `title`, `emoji`, `category`, `publishedAt`. Slugs are Bech32m hashed (7 chars) via `src/utils/hash.ts`.

zennPost entries carry no category or tags, so `siteName` is fixed to Zenn and `category` to Tech; to override one article, add a manual externalPost with the same URL (it takes precedence in `getPublicListEntries`). The loader keeps the previous `Last-Modified` in the loader meta store for conditional requests, and a fetch/parse failure logs and keeps the previously loaded entries instead of failing the build.

`USE_FIXTURE_DATA=true` points blog, bucketList, and things at `src/__fixtures__/content` instead of `me-content`. It is the only switch CI uses; plain `pnpm dev` without the submodule reads an empty `me-content`. The Zenn loader has no fixture mode and still fetches the feed.

things (`/things`, the catalogue of things in use) is one YAML list; each item's `id` doubles as the URL fragment that opens it and as a view-transition-name, and `image` is a path relative to the data file, so an item can point at a blog post's photo (`../blog/2026-06-20/03.jpg`). Its categories live in `src/features/things/config/category.ts`. The grid filter, the viewer dialog, and the fragment routing are wired by the script in `src/pages/_things.astro`; the index arithmetic it uses is unit-tested in `src/features/things/utils/gallery.ts`.

Content images (`src/components/ui/image/image.astro`) open a zoomed view on click: the picture sits in a `<button data-zoom>`, and the component's script builds one `<dialog>` on first use. The zoomed size stops where one source pixel would exceed one device pixel (`natural width / devicePixelRatio`, never below the inline size), and the file is picked by hand from `data-zoom-srcset` — the inline widths plus 1920 / 2560 / 3840 and the source's own width — because `srcset` selection may settle for a file below the display density. That arithmetic lives in `src/utils/image-zoom.ts` (unit-tested). SVGs zoom to the viewport; remote images and `zoom={false}` (the about avatar) get no button.

Link cards (a URL alone in its paragraph, `src/lib/remark-link-card.ts`) scrape their target at build time. A card to one of this site's own posts is the exception: `getOwnPostMetadata` (`src/features/blog/utils/own-post.ts`) builds it from the blog collection, because the deployed site answers 404 for a post published in the same build. Only its og:image still comes from the deployed site, so a card to a brand-new post has no image until the next build. What those cards render feeds the linking page's `cacheKey` (`getPostCacheKey`), so the incremental build renders the page again when it changes. A scraped external card is not part of the key: a failed scrape stays in the cached page until the post is edited or `astro build --force` runs.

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
- `src/features/blog/config/` — Category and tag definitions
- `../../.oxlintrc.json` / `../../.oxfmtrc.json` — Linter / formatter configuration (shared across the monorepo)

## Gotchas

- `exactOptionalPropertyTypes: true` — optional props need `| undefined`, not just `?:`
- `.astro` files can't be imported from `.ts` (tsc doesn't resolve them)
- Type placement: inline `interface Props` in `.astro`; co-locate in `.ts`; extract to `types.ts` at 3+ consumers; `as const satisfies` for config
