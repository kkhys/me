# kkhys.me

Source code for [kkhys.me](https://kkhys.me) — a personal website, blog, short notes (`/notes`), artwork gallery (`/art`), and dated photos (`/photos`) built with Astro. The `@kkhys/me` app of the [kkhys monorepo](../../README.md).

## Tech Stack

- [Astro](https://astro.build/) — Static site generator
- [React](https://react.dev/) — Server-side OG image generation (via Satori, `@kkhys/og`)
- [Vanilla CSS](https://developer.mozilla.org/en-US/docs/Web/CSS) — [kiso.css](https://github.com/build-trust/kiso.css) reset + [uchu.css](https://github.com/kkhys/uchu.css) palette (`@kkhys/styles`)
- [TypeScript](https://www.typescriptlang.org/) — Strictest mode type safety
- [Pagefind](https://pagefind.app/) — Full-text search over blog posts and notes (`astro-pagefind`, indexed after `astro build`)
- [Vitest](https://vitest.dev/) — Unit testing
- [oxlint](https://oxc.rs/docs/guide/usage/linter.html) + [oxfmt](https://oxc.rs/docs/guide/usage/formatter.html) — Linting and formatting
- [Cloudflare Pages](https://pages.cloudflare.com/) — Hosting and deployment

## Getting Started

From the monorepo root:

```bash
direnv allow   # Loads Node.js, pnpm, Bun via Nix Flake
pnpm install
pnpm dev:me    # or: pnpm --filter @kkhys/me dev
```

Open [http://localhost:4321](http://localhost:4321) to view the site.

### Content

Blog content lives in the `me-content` Git submodule. Without it, set `USE_FIXTURE_DATA=true` to read the fixtures in `src/__fixtures__/content` (CI does this automatically); plain `pnpm dev` without the submodule sees an empty `me-content`. A production build needs the submodule:

```bash
git submodule update --init apps/me/me-content apps/me/notes-content apps/me/art-content apps/me/photos-content apps/me/things-content
```

The `/art` gallery reads its captions and images from the private `art-content` submodule. Unlike the blog, a build without it (and without `USE_FIXTURE_DATA=true`) fails at content-config load instead of rendering an empty gallery.

The `/notes` pages read notes (`notes/<YYYYMMDD_HHMMSS>/index.md` + numbered images) and their authors from the private `notes-content` submodule, or from `src/__fixtures__/notes/content` with `USE_FIXTURE_DATA=true`. Notes are composed locally with [`@kkhys/studio`](../studio).

The `/photos` photos come from the private `photos-content` submodule (`photos/<YYYY-MM-DD>/<n>.jpg`). It has no fixtures: without the submodule the page builds with no photos.

The `/things` catalogue (behind a dev-only flag) reads one YAML list and a square photo per item from the private `things-content` submodule (`things/data.yaml`, `things/<id>.jpg`), or from `src/__fixtures__/content/things` with `USE_FIXTURE_DATA=true`.

## Scripts

Run from this directory, or prefix with `pnpm --filter @kkhys/me`:

| Command                       | Description                                 |
| ----------------------------- | ------------------------------------------- |
| `pnpm dev`                    | Start development server                    |
| `pnpm build`                  | Production build (static)                   |
| `pnpm preview`                | Preview production build locally            |
| `pnpm check`                  | Astro check + `tsc --noEmit`                |
| `pnpm lint` / `pnpm lint:fix` | Check / auto-fix with oxlint + oxfmt        |
| `pnpm test` / `pnpm coverage` | Run unit tests / with coverage              |
| `pnpm all`                    | build + check + lint:fix + test + coverage  |
| `pnpm astro`                  | Run the Astro CLI directly                  |
| `pnpm playwright-install`     | Install Chromium for Mermaid rendering      |
| `pnpm render:mermaid`         | Pre-render Mermaid diagrams to SVG cache    |
| `pnpm create:entry`           | Scaffold a new blog post                    |
| `pnpm notes:link-metadata`    | Resolve note link-card metadata into cache  |
| `pnpm deploy`                 | Build, upload images to R2, deploy to Pages |

## Project Structure

```
apps/me/
├── src/
│   ├── components/       # Shared UI components + SEO wrappers
│   ├── config/           # Site configuration
│   ├── content/          # Repo-side content: pages/*.mdx, external-posts/data.yaml
│   ├── features/         # Feature modules (art, blog, notes, pages, photos, search, things)
│   ├── layouts/          # Page layouts
│   ├── lib/              # remark/rehype plugins, API wrappers, loaders/zenn.ts, json-ld.ts, expressive-code.ts
│   ├── pages/            # File-based routing
│   ├── styles/           # Global styles (global.css, prose.css)
│   ├── utils/            # Pure helper functions
│   └── content.config.ts # Content schema definitions
├── me-content/           # Blog MDX + bucket-list YAML (Git submodule)
├── notes-content/         # /notes notes + author and link-card data (private Git submodule)
├── art-content/          # /art captions (YAML) + images (private Git submodule)
├── photos-content/        # /photos photos (private Git submodule)
├── things-content/        # /things list (YAML) + square photos (private Git submodule)
└── scripts/              # create-entry, render-mermaid, refresh-notes-link-metadata
```

For detailed architecture, see [CLAUDE.md](./CLAUDE.md).

## Content

Blog posts are organized by date (`me-content/blog/YYYY-MM-DD/index.mdx`) and categorized into 4 groups:

- Tech — Technology and programming
- Life — Daily life and experiences
- Object — Product reviews and things
- DIY — Do-it-yourself projects

## Deployment

Built and deployed locally to [Cloudflare Pages](https://pages.cloudflare.com/) via `pnpm deploy`; me is not deployed from CI. Raster images go to an R2 bucket served at assets.kkhys.me (a Pages site holds 20,000 files), which needs `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` in `apps/me/.env`. A note composed in studio goes live with the same deploy, which studio runs when its Deploy checkbox is on.

## License

Code is licensed under [MIT](../../LICENSE.md). Content and images are licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
