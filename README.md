# kkhys

A pnpm monorepo for kkhys's personal sites, built with [Astro](https://astro.build/) and deployed on [Cloudflare Pages](https://pages.cloudflare.com/).

## Architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/architecture/architecture-dark.svg">
  <img alt="System architecture of the kkhys monorepo: content submodules feed the Astro apps in the pnpm workspace, which a developer machine deploys to Cloudflare Pages, with the images of me on Cloudflare R2" src="./docs/architecture/architecture-light.svg">
</picture>

<!-- The diagram is generated with [Archify](https://github.com/tt-a1i/archify) from [`docs/architecture/kkhys-monorepo.architecture.json`](./docs/architecture/kkhys-monorepo.architecture.json). To update it, edit the JSON, run `archify deliver architecture <json> <html> --quality showcase`, and re-export the light and dark SVGs from the viewer's Export menu. -->

## Workspace

### Apps

| Package                          | Site                                       | Description                                        |
| -------------------------------- | ------------------------------------------ | -------------------------------------------------- |
| [`@kkhys/me`](./apps/me)         | [kkhys.me](https://kkhys.me)               | Personal website, blog, notes, gallery, and photos |
| [`@kkhys/lgtm`](./apps/lgtm)     | [lgtm.kkhys.me](https://lgtm.kkhys.me)     | LGTM images for GitHub Pull Requests               |
| [`@kkhys/trends`](./apps/trends) | [trends.kkhys.me](https://trends.kkhys.me) | Daily tech trend digest                            |
| [`@kkhys/design`](./apps/design) | [design.kkhys.me](https://design.kkhys.me) | Design system docs                                 |
| [`@kkhys/studio`](./apps/studio) | (local only)                               | Note composer for notes-content                    |

### Packages

| Package            | Description                                                                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@kkhys/styles`    | uchu.css OKLCH palette + semantic tokens (`tokens.css`), base styles (`base.css`), component classes (`components.css`), Satori hex mirrors (`colors`) |
| `@kkhys/seo`       | BaseSEO / OpenGraph / TwitterCard Astro primitives                                                                                                     |
| `@kkhys/og`        | Satori OG image + favicon generators                                                                                                                   |
| `@kkhys/ui`        | Shared Astro components + cached BudouX parser                                                                                                         |
| `@kkhys/analytics` | Self-hosted Umami tracker component                                                                                                                    |
| `@kkhys/search`    | Pagefind search dialog shell, runner, and helpers (used by me / design / trends)                                                                       |
| `@kkhys/release`   | Date-based release tagging                                                                                                                             |

<!-- Shared packages are consumed as source (no build step); each app applies its own config via thin wrappers. Dependency versions are centralized in the `catalog:` of `pnpm-workspace.yaml`. -->

## Tech Stack

- [Astro](https://astro.build/) — Static site generator
- [React](https://react.dev/) — Server-side OG image generation (via Satori)
- [Vanilla CSS](https://developer.mozilla.org/en-US/docs/Web/CSS) — [kiso.css](https://github.com/build-trust/kiso.css) reset + [uchu.css](https://github.com/kkhys/uchu.css) palette (OKLCH)
- [TypeScript](https://www.typescriptlang.org/) — Strictest mode type safety
- [Vitest](https://vitest.dev/) — Unit testing
- [oxlint](https://oxc.rs/docs/guide/usage/linter.html) + [oxfmt](https://oxc.rs/docs/guide/usage/formatter.html) — Linting and formatting
- [Vite+](https://viteplus.dev/) — One toolchain (`vp`) that runs Vitest, oxlint and oxfmt
- [pnpm](https://pnpm.io/) workspaces — Monorepo management
- [Cloudflare Pages](https://pages.cloudflare.com/) — Hosting and deployment

## Getting Started

### Prerequisites

- [Nix](https://nixos.org/) with Flakes enabled
- [direnv](https://direnv.net/) with [nix-direnv](https://github.com/nix-community/nix-direnv)

### Setup

```bash
direnv allow   # Loads Node.js, pnpm, Bun via Nix Flake
pnpm install
pnpm dev:me    # or: pnpm --filter @kkhys/lgtm dev
```

## Scripts

Run from the repo root:

| Command                                            | Description                                        |
| -------------------------------------------------- | -------------------------------------------------- |
| `pnpm build`                                       | Build every app and package (`pnpm -r`)            |
| `pnpm test`                                        | Run unit tests across the workspace                |
| `pnpm coverage`                                    | Run unit tests with coverage thresholds (CI)       |
| `pnpm check`                                       | Type check across the workspace                    |
| `pnpm lint` / `pnpm lint:fix`                      | Check / auto-fix with oxlint + oxfmt               |
| `pnpm dev:me` / `pnpm build:me` / `pnpm deploy:me` | me shortcuts (`:lgtm` / `:trends` / `:design` too) |
| `pnpm dev:studio`                                  | Start studio, the local-only note composer         |
| `pnpm --filter @kkhys/lgtm <script>`               | Target a single app                                |
| `pnpm release`                                     | Tag a repo-wide release                            |

Per-app commands are documented in each app's README ([me](./apps/me/README.md), [lgtm](./apps/lgtm/README.md), [trends](./apps/trends/README.md), [design](./apps/design/README.md), [studio](./apps/studio/README.md)).

## CI / Deploy

- `.github/workflows/ci.yml` — runs on pull requests: lint, test, type check, and build across the workspace against fixtures.
- me, lgtm, trends, and design are built and deployed locally via `pnpm deploy:me` / `pnpm deploy:lgtm` / `pnpm deploy:trends` / `pnpm deploy:design`. trends is normally published end-to-end by the `creating-trend-digest` Claude Code skill in `.claude/skills/` (data commit → deploy → push). Nothing deploys from CI: the notes at kkhys.me/notes ship with `pnpm deploy:me`, which studio can run after a sync.
- `pnpm deploy:me` also uploads the raster images of me to the R2 bucket behind assets.kkhys.me and leaves them out of the Pages upload. It needs the R2 credentials in `apps/me/.env`.

## License

Code is licensed under [MIT](./LICENSE.md). Content and images are licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
