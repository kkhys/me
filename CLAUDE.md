# CLAUDE.md

pnpm monorepo for kkhys's personal sites: five apps (four Astro static sites deployed on Cloudflare Pages, plus studio, which is local-only) and shared packages. TypeScript strictest mode throughout. Dev tools are managed by a Nix Flake (`flake.nix`) — run `direnv allow` to autoload Node.js, pnpm, and Bun. Lint, format, and tests run through Vite+ (`vp`), a devDependency the flake puts on `PATH`.

## Workspace

Apps:

- `apps/me` — `@kkhys/me`, the blog at kkhys.me, with the short threaded notes under `/notes`, the artwork and fashion design gallery under `/art` and the dated photos under `/photos`. See `apps/me/CLAUDE.md`.
- `apps/lgtm` — `@kkhys/lgtm`, LGTM images for GitHub PRs at lgtm.kkhys.me. See `apps/lgtm/CLAUDE.md`.
- `apps/trends` — `@kkhys/trends`, daily tech trend digest at trends.kkhys.me. See `apps/trends/CLAUDE.md`.
- `apps/design` — `@kkhys/design`, design system docs at design.kkhys.me. See `apps/design/CLAUDE.md`.
- `apps/studio` — `@kkhys/studio`, local-only note composer (never deployed). See `apps/studio/CLAUDE.md`.

Packages:

- `packages/styles` — `@kkhys/styles`, uchu.css OKLCH palette + shared semantic tokens (`tokens.css`), base styles (`base.css`), component classes (`components.css`: `.btn` and its modifiers), and Satori hex mirrors (`colors`).
- `packages/seo` — `@kkhys/seo`, BaseSEO / OpenGraph / TwitterCard Astro primitives.
- `packages/og` — `@kkhys/og`, Satori OG image + favicon generators.
- `packages/ui` — `@kkhys/ui`, shared Astro components: site header / footer chrome, head meta, skip link, blur-up images, link card, infinite scroll + paginated guard, TOC scrollspy, link-metadata fetcher, Lucide icons, and the BudouX wrapper + cached parser.
- `packages/analytics` — `@kkhys/analytics`, self-hosted Umami tracker component.
- `packages/search` — `@kkhys/search`, the Pagefind search dialog shell, setup script, runner, memoised bundle loader, and helpers shared by me, design, and trends.
- `packages/release` — `@kkhys/release`, date-based release tagging used by `scripts/release.ts`.

Shared packages are consumed as source (no build step); each app supplies its own config via thin wrappers. Dependency versions are centralized in the `catalog:` of `pnpm-workspace.yaml`.

## Commands

Run from the repo root:

- `pnpm build` / `pnpm test` / `pnpm check` — workspace-wide via `pnpm -r`
- `pnpm coverage` — the test suite with coverage thresholds enforced; this is what CI runs instead of `pnpm test`
- `pnpm lint` / `pnpm lint:fix` — `vp lint` + `vp fmt` (oxlint + oxfmt) over the whole repo, configured in the `lint` / `fmt` blocks of the root `vite.config.ts`. It first generates each Astro app's types (`astro sync`) when they are missing or older than `astro.config.ts` / `src/content.config.ts`: the type-aware rules read them. So, like `pnpm check`, it needs the content submodules or `USE_FIXTURE_DATA=true`. Both end with `knip` (it only reports, also under `lint:fix`), which fails on a file, an export or a dependency nothing uses; `knip.config.ts` lists what it cannot see (a file a config names by a path, a program run through `pnpm exec`) with the reason beside each, and teaches it to follow the `@import`s of a stylesheet
- `pnpm dev:me` / `pnpm build:me` / `pnpm deploy:me` — me shortcuts (`:lgtm` / `:trends` / `:design` variants too)
- `pnpm dev:studio` — start studio at 127.0.0.1:5757; it has no build or deploy shortcut
- `pnpm --filter @kkhys/lgtm <script>` — target a single app
- `pnpm release` — tag a repo-wide release (the apps ship independently; one tag for the repo)

## CI / Deploy

- `.github/workflows/ci.yml` — runs on PRs. Lint → test with coverage thresholds → type check → build across the workspace against fixtures (all apps read `USE_FIXTURE_DATA`); content submodules are skipped. There is no opt-out label: a skipped required check counts as passing.
- CodeQL runs through GitHub's default setup (no workflow file) on every PR and push to main; the `main` ruleset requires its results, so an error-level or high-severity alert blocks the merge.
- `.github/workflows/update-behind-prs.yml` — on every push to main, merges main into each open, auto-merge-armed, non-Renovate PR that fell behind, so its checks re-run against the new main. Needed because the ruleset requires an up-to-date branch and auto-merge never updates a branch itself. Uses `SUBMODULE_TOKEN`, since a branch updated with `GITHUB_TOKEN` triggers no workflows.
- `.github/workflows/verify-lockfile.yml` — runs `gh actions-lock --verify` on PRs and weekly. Every `uses:` is a version tag; the commit it resolves to is pinned in `.github/workflows/actions.lock`, which is machine-generated (never edit by hand). After adding a workflow or changing any `uses:` (including `.github/actions/*/action.yml`), run `gh actions-lock` and commit the lockfile with the change. Same-repo actions are referenced as `$/.github/actions/...`, which runs at the workflow's own commit. Renovate regenerates the lockfile when it bumps an action.
- `.github/workflows/sync-labels.yml` — syncs the repo's labels from `.github/labels.yml` and the shared base config in `kkhys/.github`, on pushes to main that touch the config or the workflow, weekly, and on demand. It prunes: a label declared in neither place is deleted, so add labels in the config, not in the GitHub UI.
- Nothing deploys from CI: me, lgtm, trends, and design are built and deployed locally (`pnpm deploy:me` / `pnpm deploy:lgtm` / `pnpm deploy:trends` / `pnpm deploy:design`). `pnpm deploy:me` also uploads me's raster images to the R2 bucket behind assets.kkhys.me and leaves them out of the Pages upload (see `apps/me/CLAUDE.md`, Image Host); it needs the R2 credentials in `apps/me/.env`. The notes are part of me, so a new note goes live with `pnpm deploy:me`; studio's Deploy checkbox runs it after a sync. trends is normally published end-to-end by the `creating-trend-digest` skill in `.claude/skills/` (data commit → deploy → push).
- PRs land through GitHub auto-merge: the `main` ruleset requires the CI check, `Verify actions.lock`, CodeQL results, and an up-to-date branch (a merge queue is unavailable on user-owned repositories), and two skills in `.claude/skills/` follow `creating-pr`: `labeling-pr` gives the PR its `type: *` label as soon as it opens, then `enabling-auto-merge` marks it ready and enables auto-merge with a merge commit as the last step.
- The daily trends digest is the one direct push to main (the `creating-trend-digest` skill); the ruleset's admin bypass exists for that, so keep `bypass_mode` at `always`.

## Gotchas

- `exactOptionalPropertyTypes: true` — optional props need `| undefined`, not just `?:`
- `.astro` files can't be imported from `.ts` (tsc doesn't resolve them)
- Vite+ owns the versions of Vite, Vitest, oxlint, and oxfmt: bump `vite-plus` (and `vite` beside it in the catalog), never those tools on their own. Tests import from `vite-plus/test` and configs from `vite-plus`, not from `vitest`; the `vite-plus/prefer-vite-plus-imports` lint rule enforces it. `@vitest/coverage-v8` must stay on the exact Vitest version Vite+ bundles. Renovate groups these bumps into one PR and leaves it for a manual merge, since CI does not catch `vitest` or `vite` drifting from that version.
- `vp dev` / `vp build` start plain Vite, not Astro: keep using the `pnpm dev:*` / `pnpm build:*` scripts. Type checking is still `astro check && tsc --noEmit`.
- Lint is strict by default: every oxlint category is on, with type-aware rules and type checking (`typeAware` / `typeCheck`), so `vite.config.ts` lists only the rules that are off, each with its reason. Fix a finding in the code. Do not add a disable comment, and do not turn a rule off unless the reason holds for the whole repo and is written beside it. The type-aware rules do not see `.astro` files, so logic that needs them belongs in a `.ts` module.
- Coverage thresholds in every `vitest.config.ts` ratchet: `autoUpdate` rewrites them when coverage improves, so commit the bumped values with the change; a drop fails `pnpm coverage` and therefore CI. Lower a threshold by hand only when the drop is deliberate.
- A worktree needs `scripts/setup-worktree.sh` before a dev server shows anything: it installs dependencies and fills the content submodule directories. Orca runs it on creation through `orca.yaml`; in any other worktree run it by hand. The content it puts there is a copy of the primary checkout's files, not a submodule checkout — author and commit content in the primary checkout.
- `sed` in the dev shell is GNU sed (the Nix flake's), not macOS's: `sed -i ''` fails there. Edit in place with `sed -i` alone or `perl -pi -e`.
- Right after a Playwright bump its bundled Chromium is not installed yet and `launch` fails. Either run `pnpm --filter @kkhys/me exec playwright install chromium` (the root has no Playwright), or, for a one-off measurement, use the installed Chrome: `chromium.launch({ channel: "chrome" })`.
- Per-app specifics (content schemas, blog/notes conventions) live in each app's `CLAUDE.md` — read those first when working inside an app.
- UI changes (`.astro` / `.css` / `.tsx` under `apps/*/src`, `packages/ui`, `packages/styles`) follow the design system in `apps/design` (design.kkhys.me). `.claude/rules/design-system.md` loads for those files and names the sources to read — consult it first when a task is UI work, even before opening a file.
