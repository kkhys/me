/**
 * Resolves the link-card metadata for every note and writes it to
 * `notes-content/data/link-metadata.json`.
 *
 * A host that blocks the build's requests or answers slowly leaves a card with
 * nothing but the hostname, so the build reads this file before fetching
 * anything itself, and a card that resolved once stays resolved. Already-cached
 * URLs are left alone unless `--force` is passed, and URLs no longer referenced
 * by any note drop out.
 *
 * Usage: `pnpm --filter @kkhys/me notes:link-metadata [--force]`
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { unified } from "@astrojs/markdown-remark";
import { createMetadataFetcher } from "@kkhys/ui/link-metadata";
import type { Metadata } from "@kkhys/ui/link-metadata";
import {
  LINK_METADATA_PATH,
  readLinkMetadata,
  writeLinkMetadata,
} from "../src/features/notes/lib/link-metadata-cache";
import { remarkEscapeSyntax } from "../src/features/notes/lib/remark-escape-syntax";
import { remarkExtractLink } from "../src/features/notes/lib/remark-extract-link";

const NOTE_DIR = fileURLToPath(new URL("../notes-content/notes", import.meta.url));

const FRONTMATTER = /^---\r?\n(?<frontmatter>[\s\S]*?)\r?\n---\r?\n?/u;
const HIDE_LINK_CARD = /^hideLinkCard:\s*true\s*$/mu;

// Same plugins the build runs ahead of link extraction, so a note whose body
// only gets its link once the escaping pass is done resolves identically here.
const processor = await unified({
  remarkPlugins: [remarkEscapeSyntax, remarkExtractLink],
}).createRenderer({});

const firstExternalLink = async (body: string): Promise<string | undefined> => {
  const { metadata } = await processor.render(body);
  const link: unknown = metadata.frontmatter.firstExternalLink;
  return typeof link === "string" ? link : undefined;
};

const readNote = (directoryName: string): string | undefined => {
  try {
    return readFileSync(join(NOTE_DIR, directoryName, "index.md"), "utf8");
  } catch {
    return undefined;
  }
};

const noteLinks = async (): Promise<Set<string>> => {
  const links = new Set<string>();

  for (const entry of readdirSync(NOTE_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }

    const source = readNote(entry.name);
    if (source === undefined) {
      continue;
    }

    const match = FRONTMATTER.exec(source);
    if (match && HIDE_LINK_CARD.test(match.groups?.frontmatter ?? "")) {
      continue;
    }

    const link = await firstExternalLink(match ? source.slice(match[0].length) : source);
    if (link !== undefined && link !== "") {
      links.add(link);
    }
  }

  return links;
};

// A failed fetch has to be distinguishable from a real result, and the shared
// fetcher signals failure by returning whatever `notFound` is: an entry with no
// title is dropped rather than committed.
const fetchMetadata = createMetadataFetcher({
  enabled: true,
  notFound: { title: undefined, description: undefined, image: undefined, icon: undefined },
});

const force = process.argv.includes("--force");
const cached = force ? {} : readLinkMetadata();

const resolved: Record<string, Metadata> = {};
const unresolved: string[] = [];
let added = 0;

for (const url of [...(await noteLinks())].toSorted()) {
  const hit = cached[url];
  if (hit) {
    resolved[url] = hit;
    continue;
  }

  const metadata = await fetchMetadata(url);
  if (metadata.title !== undefined && metadata.title !== "") {
    resolved[url] = metadata;
    added += 1;
  } else {
    unresolved.push(url);
  }
}

writeLinkMetadata(resolved, LINK_METADATA_PATH);

console.log(`${Object.keys(resolved).length} entries written (${added} new)`);
if (unresolved.length > 0) {
  console.warn(`could not resolve:\n${unresolved.map((url) => `  ${url}`).join("\n")}`);
}
