# CLAUDE.md

Local-only browser app for composing memos into `apps/me/memo-content`. Never deployed — it runs on the developer's machine (`pnpm dev:studio`, binds to 127.0.0.1:5757; the port follows the `PORT` env var, and the allowed Host list in `server.ts` follows it) and writes directly to the memo-content submodule.

## Codebase Map

```
src/
├── server.ts        # Bun.serve: serves the UI (HTML import) + JSON API, git status/sync
├── memo-store.ts    # Pure Node module: list/create memos, frontmatter, validation
├── memo-format.ts   # Shared by memo-store.ts and client.ts: MAX_BODY_LENGTH (500), MAX_IMAGES (4), countMemoChars, toCreatedAt, MemoSummary; fs/DOM-free
├── memo-filter.ts   # Pure Node module: free-text feed filtering (AND terms)
├── request-guard.ts # Pure Node module: Host/Origin validation for all API routes
├── index.html       # Single-page UI (bundled by Bun with client.ts / styles.css)
├── client.ts        # Frontend: compose form, image attach, reply/quote, search, feed, sync
├── styles.css       # Vanilla CSS on top of @kkhys/styles (uchu.css)
└── __tests__/       # Vitest tests for the pure modules (run on Node — no Bun APIs there)
```

## API

All API routes are guarded by a Host/Origin check (`request-guard.ts`) against DNS rebinding and cross-origin POSTs; non-localhost requests get 403.

- `GET /api/memos` — all memos, newest first
- `POST /api/memos` — multipart: `body`, `createdAt?`, `tag?`, `comment?`, `quote?`, `isDraft?`, `hideLinkCard?`, `images` (≤4, JPG/PNG) with one `imageAlts` entry per image (may be blank; non-blank ones are written to the memo's `images[].alt` frontmatter)
- `GET /api/images/:dirName/:file` — serve memo images for the feed
- `GET /api/status` — uncommitted change count in memo-content
- `POST /api/sync` — refreshes the link-card metadata cache, then git add/commit/push of memo-content (same message format as memo-content's sync.ts). With JSON body `{"deploy": true}` (the header's Deploy checkbox, off by default) it then runs `pnpm --filter @kkhys/me run deploy` from the repo root: the memos are part of kkhys.me, which is built and deployed from this machine, so the request stays open for the length of a build and an upload (the idle timeout is lifted for it). The deploy ships the whole working tree, so it is skipped, with the reason in the response message, unless the repository is on `main` with nothing uncommitted (submodule checkouts aside). The refresh runs `apps/me/scripts/refresh-memo-link-metadata.ts` before the status check, since a refreshed `memo-content/data/link-metadata.json` can be the only thing to commit; a failure there is reported in the response message but does not stop the sync

## Constraints

- Writes must follow memo conventions: dir `YYYYMMDD_HHMMSS`, ULID lowercased and derived from `createdAt`, images numbered `01.jpg`…, each with an `images[].alt` frontmatter entry only when alt text was entered; body ≤500 chars counted like remark-word-limit (rendered text, not raw markdown — `countMemoChars` in `memo-format.ts`, tested in `__tests__/memo-format.test.ts`)
- `memo-store.ts` stays Bun-free so CI (Node + vitest) can test it; Bun APIs live in `server.ts` only
- EXIF stripping is handled by memo-content's lefthook pre-commit hook, not here
