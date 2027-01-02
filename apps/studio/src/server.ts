/**
 * Local-only dev server for composing notes.
 *
 * Serves the studio UI (bundled by Bun's HTML import) and a JSON API that
 * reads/writes the notes-content submodule directly. Never deployed; binds to
 * localhost only.
 */

import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { $ } from "bun";
import type { BunRequest } from "bun";
import homepage from "./index.html";
import { jsonField } from "./note-format";
import { createNote, listNotes, NoteValidationError } from "./note-store";
import type { NoteImageInput } from "./note-store";
import { isAllowedRequest } from "./request-guard";

const REPO_ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const ME_DIR_ROOT = fileURLToPath(new URL("../../me", import.meta.url));
const CONTENT_DIR = fileURLToPath(new URL("../../me/notes-content", import.meta.url));
const NOTE_DIR = join(CONTENT_DIR, "notes");
const DEFAULT_PORT = 5757;
const PORT = Number(process.env.PORT ?? DEFAULT_PORT);

const ALLOWED_HOSTS: ReadonlySet<string> = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);

const guarded =
  <T extends string>(handler: (req: BunRequest<T>) => Response | Promise<Response>) =>
  (req: BunRequest<T>): Response | Promise<Response> =>
    isAllowedRequest(req, ALLOWED_HOSTS)
      ? handler(req)
      : new Response("Forbidden", { status: 403 });

const DIR_NAME_PATTERN = /^\d{8}_\d{6}$/u;
const IMAGE_NAME_PATTERN = /^\d{2}\.(?:jpg|png)$/u;

const IMAGE_EXT_BY_MIME: Record<string, NoteImageInput["ext"]> = {
  "image/jpeg": "jpg",
  "image/png": "png",
};

const BAD_REQUEST = 400;
const SERVER_ERROR = 500;

const errorResponse = (error: unknown, status = BAD_REQUEST): Response =>
  Response.json({ error: error instanceof Error ? error.message : String(error) }, { status });

const formField = (form: FormData, name: string): string | undefined => {
  const value = form.get(name);
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
};

// Link-card metadata is resolved here rather than at build time, where a
// failed or bot-gated fetch would bake an empty card into the page. The
// refreshed file is part of what the commit pushes.
const refreshLinkMetadata = async (): Promise<string | undefined> => {
  try {
    await $`bun run scripts/refresh-notes-link-metadata.ts`.cwd(ME_DIR_ROOT).quiet();
    return undefined;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

// The deploy ships the working tree of the whole site, not just the notes, so
// it only runs from main with nothing uncommitted: a half-finished change on a
// branch would otherwise go live along with the note. The content submodules
// are left out of the check; their checkouts are what a deploy is meant to
// publish.
const deployBlocker = async (): Promise<string | undefined> => {
  const branchOutput = await $`git -C ${REPO_ROOT} branch --show-current`.text();
  const branch = branchOutput.trim();
  if (branch !== "main") {
    return `the repository is on ${branch || "a detached HEAD"}, not main`;
  }
  const changes = await $`git -C ${REPO_ROOT} status --porcelain --ignore-submodules=all`.text();
  return changes.trim() ? "the repository has uncommitted changes" : undefined;
};

const FAILURE_REASON_CHARS = 500;

/** The end of a failed command's stderr, where the cause usually is. */
const failureReason = (error: unknown): string => {
  if (error instanceof $.ShellError) {
    const stderr = error.stderr.toString().trim();
    if (stderr) {
      return stderr.slice(-FAILURE_REASON_CHARS);
    }
  }
  return error instanceof Error ? error.message : String(error);
};

const syncTimestamp = (): string =>
  new Date()
    .toLocaleString("ja-JP", {
      timeZone: "Asia/Tokyo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    })
    .replaceAll("/", "-");

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: PORT,
  development: true,
  routes: {
    "/": homepage,

    "/api/notes": {
      GET: guarded(() => Response.json({ notes: listNotes(NOTE_DIR) })),

      POST: guarded(async (req) => {
        try {
          const form = await req.formData();

          const files = form
            .getAll("images")
            .filter((value): value is File => value instanceof File && value.size > 0);
          const alts = form
            .getAll("imageAlts")
            .map((value) => (typeof value === "string" ? value : ""));
          if (alts.length !== files.length) {
            return errorResponse(`Expected ${files.length} imageAlts, got ${alts.length}`);
          }

          const images: NoteImageInput[] = [];
          for (const [index, file] of files.entries()) {
            const ext = IMAGE_EXT_BY_MIME[file.type];
            if (!ext) {
              return errorResponse(`Unsupported image type: ${file.type || "unknown"}`);
            }
            images.push({
              data: new Uint8Array(await file.arrayBuffer()),
              ext,
              alt: alts[index] ?? "",
            });
          }

          const note = createNote(NOTE_DIR, {
            body: formField(form, "body") ?? "",
            createdAt: formField(form, "createdAt"),
            tag: formField(form, "tag"),
            comment: formField(form, "comment"),
            quote: formField(form, "quote"),
            isDraft: form.get("isDraft") === "true",
            hideLinkCard: form.get("hideLinkCard") === "true",
            images,
          });

          return Response.json({ note }, { status: 201 });
        } catch (error) {
          // Validation problems are the client's fault; anything else (disk
          // errors, bugs) should surface as a server failure.
          return errorResponse(
            error,
            error instanceof NoteValidationError ? BAD_REQUEST : SERVER_ERROR,
          );
        }
      }),
    },

    "/api/images/:dirName/:file": guarded(async (req) => {
      const { dirName, file } = req.params;
      if (!DIR_NAME_PATTERN.test(dirName) || !IMAGE_NAME_PATTERN.test(file)) {
        return new Response("Not Found", { status: 404 });
      }

      const image = Bun.file(join(NOTE_DIR, dirName, file));
      if (!(await image.exists())) {
        return new Response("Not Found", { status: 404 });
      }

      return new Response(image);
    }),

    "/api/status": guarded(async () => {
      try {
        const status = await $`git -C ${CONTENT_DIR} status --porcelain`.text();
        return Response.json({ changes: status.split("\n").filter(Boolean).length });
      } catch (error) {
        return errorResponse(error, SERVER_ERROR);
      }
    }),

    "/api/sync": {
      POST: guarded(async (req) => {
        const deploy = await req
          .json()
          .then((body: unknown) => jsonField(body, "deploy") === true)
          .catch(() => false);

        // Before the status check: a refresh can be the only change to commit.
        const metadataError = await refreshLinkMetadata();
        const note = (message: string): string =>
          metadataError !== undefined && metadataError !== ""
            ? `${message} (link metadata refresh failed: ${metadataError})`
            : message;

        try {
          const status = await $`git -C ${CONTENT_DIR} status --porcelain`.text();
          if (!status.trim()) {
            return Response.json({ synced: false, message: note("No changes to commit") });
          }

          await $`git -C ${CONTENT_DIR} add -A`;
          await $`git -C ${CONTENT_DIR} commit -m ${`feat: update notes ${syncTimestamp()}`}`;
          await $`git -C ${CONTENT_DIR} push`;
        } catch (error) {
          return errorResponse(error, SERVER_ERROR);
        }

        if (!deploy) {
          return Response.json({ synced: true, message: note("Synced successfully") });
        }

        // The notes are part of kkhys.me, which is built and deployed from
        // this machine: a full build and an upload, far longer than the
        // server's idle timeout.
        server.timeout(req, 0);
        try {
          const blocker = await deployBlocker();
          if (blocker !== undefined) {
            return Response.json({
              synced: true,
              message: note(`Synced, but not deployed: ${blocker}`),
            });
          }
          await $`pnpm --filter @kkhys/me run deploy`.cwd(REPO_ROOT).quiet();
          return Response.json({ synced: true, message: note("Synced and deployed") });
        } catch (error) {
          return Response.json({
            synced: true,
            message: note(`Synced, but deploy failed: ${failureReason(error)}`),
          });
        }
      }),
    },
  },

  fetch: () => new Response("Not Found", { status: 404 }),
});

console.log(`studio running at ${server.url}`);
