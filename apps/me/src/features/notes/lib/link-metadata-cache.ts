import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Metadata } from "@kkhys/ui/link-metadata";
import { isRecord } from "#/utils/is-record";

/**
 * Link-card metadata resolved ahead of the build and committed next to the
 * notes.
 *
 * A host that blocks the build's requests or answers slowly leaves a card
 * carrying nothing but the hostname, and that result is then baked into a
 * static page. The build reads whatever was resolved here before falling back
 * to its own fetch, so a card that resolved once stays resolved.
 */
// Relative to the app root (the cwd of astro build, vitest, the refresh script
// and studio's sync), like note-loader's OSS_PROJECTS_PATH. Not import.meta.url:
// astro build bundles this module into dist/, where the relative path missed the
// file and the build silently fell back to fetching.
export const LINK_METADATA_PATH = resolve("notes-content/data/link-metadata.json");

/** JSON shape: absent keys instead of nulls, so the file stays small. */
interface StoredEntry {
  title: string;
  description?: string;
  icon?: string;
  /** og:image URL, already verified as one sharp can decode. */
  image?: string;
}

const text = (value: unknown): string | undefined => {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
};

const toMetadata = (entry: unknown): Metadata | undefined => {
  if (!isRecord(entry)) {
    return undefined;
  }

  const title = text(entry.title);
  // A titleless entry is the blank card this cache exists to prevent; let the
  // build retry over the network instead of pinning the empty result.
  if (title === undefined) {
    return undefined;
  }

  const src = text(entry.image);
  return {
    title,
    description: text(entry.description),
    icon: text(entry.icon),
    image:
      src === undefined ? undefined : { src, width: undefined, height: undefined, alt: undefined },
  };
};

const toStored = (metadata: Metadata): StoredEntry | undefined => {
  const title = text(metadata.title);
  if (title === undefined) {
    return undefined;
  }

  const description = text(metadata.description);
  const icon = text(metadata.icon);
  const image = text(metadata.image?.src);
  return {
    title,
    ...(description !== undefined && { description }),
    ...(icon !== undefined && { icon }),
    ...(image !== undefined && { image }),
  };
};

const readJson = (path: string): unknown => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return undefined;
  }
};

/**
 * Missing file, unreadable JSON and malformed entries all degrade to "nothing
 * cached": fixture builds skip the submodule entirely, and a half-written file
 * must not take the build down.
 */
export const readLinkMetadata = (path: string = LINK_METADATA_PATH): Record<string, Metadata> => {
  const parsed = readJson(path);
  if (!isRecord(parsed)) {
    return {};
  }

  const entries: Record<string, Metadata> = {};
  for (const [url, value] of Object.entries(parsed)) {
    const metadata = toMetadata(value);
    if (metadata) {
      entries[url] = metadata;
    }
  }
  return entries;
};

/** Sorted by URL so re-running the refresh produces a reviewable diff. */
export const writeLinkMetadata = (
  entries: Readonly<Record<string, Metadata>>,
  path: string = LINK_METADATA_PATH,
): void => {
  const stored: Record<string, StoredEntry> = {};
  for (const url of Object.keys(entries).toSorted()) {
    const metadata = entries[url];
    const entry = metadata && toStored(metadata);
    if (entry) {
      stored[url] = entry;
    }
  }
  writeFileSync(path, `${JSON.stringify(stored, null, 2)}\n`, "utf8");
};
