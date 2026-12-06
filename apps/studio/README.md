# Studio

Local-only browser app for composing notes into `apps/me/notes-content`.
Never deployed: it runs on the developer's machine and writes directly to
the content submodule.

## Usage

```bash
pnpm dev:studio   # from the repo root; binds to 127.0.0.1:5757
```

The UI provides a compose form (body, created-at datetime, tag,
reply/quote, draft flag, "No link card" toggle, images with an optional
alt text input per image), a searchable feed of existing notes, and a
sync button that commits and pushes notes-content (optionally building
and deploying kkhys.me from this machine afterwards).

Body length is validated like the note pages do (rendered text ≤ 500 chars),
and all API routes are guarded against DNS rebinding / cross-origin
requests.

See [CLAUDE.md](./CLAUDE.md) for the codebase map and API details.
