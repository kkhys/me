# CLAUDE.md

`@kkhys/search` — the Pagefind search dialog shared by me (the blog's dialog and the one on
/notes), design, and trends, consumed as source (no build step). Workspace deps:
`@kkhys/seo` (`normalizePathname` in `src/query.ts`) and `@kkhys/ui` (the
search icon in `src/dialog.astro`).

- `dialog.astro` — the command-palette shell: field, close button, status
  line, results list with the さらに表示 button under it (both inside one
  scroller, so the button follows the last row and scrolling to it loads
  the next page), and the shared CSS
  (open/close transitions, light dismiss look). Props: `id`, `label`,
  `placeholder`, `labels` for a page in another language (all four of
  the field / close button / results / more labels, Japanese by default:
  検索キーワード / 閉じる / 検索結果 / さらに表示), and `class` for an app
  that restyles the dialog's ground: it does so through four custom
  properties, each falling back to the shared look (`--search-dialog-bg`,
  `--search-dialog-backdrop`, `--search-dialog-border`, and
  `--search-dialog-rim`, shadows laid over the dialog's own: me's
  `.glass--panel` sets them, trends and design pass no class). Slots: `filters`
  (optional chips under the field) and `template` (the app's
  `<template class="search-result-template">` for one result row).
- `dialog-setup` (`src/dialog-setup.ts`) —
  `setupSearchDialog(dialog, options)` wires Pagefind loading and warm-up,
  the runner, the さらに表示 button (shown while hits remain; a click
  appends the next page and, when focus came through the button, moves it
  onto the first row added; an IntersectionObserver over the scroller
  presses it when it comes within 100px of view, so scrolling alone grows
  the list and the button is the fallback and the visible end), keyboard
  handling (⌘K / Ctrl+K, arrows over the rows and then the button, Enter for
  the first result of the query as typed, Escape, IME composition), closing
  on a result within the current page, invoker and light-dismiss fallbacks
  on a `<dialog>` element you already hold;
  `mountSearchDialog(id, options)` looks the dialog up by id and calls it
  (logs and returns `undefined` on a miss). The app supplies
  `renderResult(fragment, template)` and, optionally, `searchOptions()`
  for filters and `onShortcutOpen()`, called when ⌘K / Ctrl+K opens the
  dialog (not when it closes it) — me counts those opens with it, since
  the package itself knows nothing about analytics; it gets back
  `{ input, runSearch, openDialog }`.
  `requireElement` / `isHTMLElement` / `renderExcerpt` are exported for
  renderers. All four apps use `mountSearchDialog`.
- `loader` — `loadPagefind(bundlePath, options)`: imports
  `${bundlePath}pagefind.js`, applies the index options and runs `init()`,
  once per URL per page (the promise is memoised, rejections included). A
  module without `options` / `init` / `search` / `debouncedSearch` rejects
  as "not a Pagefind bundle".
  `pagefind.init()` reloads the entry, metadata and WASM on every call, so
  anything else on a page that searches — trends' AI dialog — goes through
  this and shares the dialog's load.
- `runner` — `createSearchRunner(deps, { pageSize, debounceMs, noun })`
  returns `{ search, loadMore }`: `search` renders the first `pageSize`
  hits (10 in every app) and `loadMore` appends the next page of the same
  search, one batch in flight at a time. Stale-request discarding, partial
  fragment failures (counted across pages in the status line), and the
  status strings (`noun` is 記事 / ノート / ページ) live here. A page in
  another language passes `formatStatus` / `errorStatus` in place of the
  Japanese ones (me's English pages); `setupSearchDialog` hands them on.
- `sub-result` — `pickSubResult(fragment, prefer?)`: the heaviest
  `sub_results` entry (Pagefind returns them in document order), chosen
  among the sections `prefer` accepts when any of them matched (trends
  prefers the h4 item rows over the h1 headline), `undefined` when the page
  has no heading ids. design and trends render one row per page out of it,
  "page / section"; `toSectionHref` in `query` keeps the `#heading` of its
  URL while dropping `.html`.
- `verify-index` — `verifyPagefindIndex({ noun, countPages })`, the Astro
  integration registered after `pagefind()` in every app: astro-pagefind
  logs an indexing failure and returns, so this hook reads
  `dist/pagefind/pagefind-entry.json` and fails the build unless it is an
  entry file (`languages.<lang>.page_count`) and the index covers exactly
  the pages `countPages(dir)` reports (the ones carrying
  `data-pagefind-body`). `countFiles(dir, isPage)` is the readdir helper the
  apps pass; `countIndexedPages` / `assertIndexCoversPages` are the pure
  pieces.
- `excerpt` — `parseExcerpt` (text + `<mark>` parts) and
  `stripLeadingText(parts, heading)`, which drops the heading a section
  excerpt opens with (Pagefind joins blocks with ". ") when the row already
  shows it; `renderExcerptParts` in `dialog-setup` renders the parts and
  `renderExcerpt` is the string shortcut.
- `keyboard`, `query`, `types` — the pure helpers and the hand-written
  Pagefind browser types.

App-local pieces: me and trends keep them in `src/features/search/` —
`config.ts` (dialog id, bundle path, meta keys, `pageSize`), `utils/meta.ts`
(data-pagefind-* attribute builders), me's `buildSearchOptions` (category
filter) and `utils/track.ts` (the Umami `search-open` event of a shortcut
open, shared by both of me's dialogs), the result-row markup + CSS, and
the `verify-index.ts` wrapper
that names the indexable pages (me: `/blog/posts/*.html` and
`/notes/posts/*.html`; trends: `/<YYYY-MM-DD>.html`). me's second dialog,
the note one, keeps its own config, meta builders and result row in
`src/features/notes/`; both read one index and each filters to its own
pages. design has no `features/` dir: the dialog is
`src/components/search-dialog.astro`, config lives in `src/utils/search.ts`,
and the wrapper is `src/integrations/verify-pagefind-index.ts` over
`src/utils/pagefind-index.ts` (`isDocPage`). `vp test run` covers runner /
loader / keyboard / excerpt / query / sub-result / verify-index, and the
dialog's Enter and result clicks on a stand-in for the DOM.
