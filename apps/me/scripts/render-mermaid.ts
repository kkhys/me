import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { glob } from "node:fs/promises";
import { join } from "node:path";
import { createMermaidRenderer } from "mermaid-isomorphic";
import { rehypeMermaidOptions } from "../src/lib/rehype-mermaid-options";

// Resolve relative to this script so the cache lives under apps/me regardless
// of the working directory the script is invoked from.
const CACHE_DIR = join(import.meta.dirname, "..", ".cache", "mermaid");

// A translation may relabel a diagram, which makes it another diagram to render.
const POST_FILES = ["me-content/blog/**/index.mdx", "me-content/blog/**/index.en.mdx"];

const getMermaidHash = (source: string): string =>
  createHash("sha256").update(source).digest("hex").slice(0, 16);

const extractMermaidBlocks = (content: string): string[] => {
  const blocks: string[] = [];
  const regex = /```mermaid\n(?<source>[\s\S]*?)```/gu;
  for (const match of content.matchAll(regex)) {
    const source = match.groups?.source;
    if (source !== undefined && source !== "") {
      blocks.push(source.trim());
    }
  }
  return blocks;
};

const main = async (): Promise<void> => {
  mkdirSync(CACHE_DIR, { recursive: true });

  const mdxFiles: string[] = [];
  for await (const file of glob(POST_FILES)) {
    mdxFiles.push(file);
  }

  const allBlocks: { source: string; hash: string }[] = [];

  for (const file of mdxFiles) {
    const content = readFileSync(file, "utf8");
    const blocks = extractMermaidBlocks(content);
    for (const source of blocks) {
      const hash = getMermaidHash(source);
      allBlocks.push({ source, hash });
    }
  }

  // Deduplicate by hash
  const uniqueBlocks = new Map<string, string>();
  for (const { hash, source } of allBlocks) {
    if (!uniqueBlocks.has(hash)) {
      uniqueBlocks.set(hash, source);
    }
  }

  console.log(
    `Found ${allBlocks.length} mermaid blocks (${uniqueBlocks.size} unique) across ${mdxFiles.length} files`,
  );

  // Remove stale cache files
  if (existsSync(CACHE_DIR)) {
    const cachedFiles = readdirSync(CACHE_DIR);
    for (const file of cachedFiles) {
      const hash = file.replace(/-(?:light|dark)\.svg$/u, "");
      if (!uniqueBlocks.has(hash)) {
        unlinkSync(`${CACHE_DIR}/${file}`);
        console.log(`  Removed stale cache: ${file}`);
      }
    }
  }

  const toRender = [...uniqueBlocks.entries()]
    .filter(([hash]) => {
      const lightPath = `${CACHE_DIR}/${hash}-light.svg`;
      const darkPath = `${CACHE_DIR}/${hash}-dark.svg`;
      return !existsSync(lightPath) || !existsSync(darkPath);
    })
    .map(([hash, source]) => ({ hash, source }));

  if (toRender.length === 0) {
    console.log("All mermaid blocks are already cached. Nothing to render.");
    return;
  }

  console.log(`Rendering ${toRender.length} new mermaid blocks...`);

  const render = createMermaidRenderer();
  const sources = toRender.map(({ source }) => source);

  const lightConfig = {
    theme: rehypeMermaidOptions.mermaidConfig.theme ?? "base",
    fontFamily: rehypeMermaidOptions.mermaidConfig.fontFamily ?? "monospace",
    themeVariables: rehypeMermaidOptions.mermaidConfig.themeVariables ?? {},
  };

  const darkConfig = {
    theme: rehypeMermaidOptions.dark.theme ?? "base",
    fontFamily: rehypeMermaidOptions.dark.fontFamily ?? "monospace",
    themeVariables: rehypeMermaidOptions.dark.themeVariables ?? {},
  };

  console.log("  Rendering light theme (batch)...");
  const lightResults = await render(sources, { mermaidConfig: lightConfig });

  console.log("  Rendering dark theme (batch)...");
  const darkResults = await render(sources, { mermaidConfig: darkConfig });

  for (let i = 0; i < toRender.length; i += 1) {
    const block = toRender[i];
    const lightResult = lightResults[i];
    const darkResult = darkResults[i];

    if (!block || !lightResult || !darkResult) {
      continue;
    }

    if (lightResult.status === "rejected" || darkResult.status === "rejected") {
      console.error(`  Failed to render ${block.hash}`);
      if (lightResult.status === "rejected") {
        console.error("    Light render failed:", lightResult.reason);
      }
      if (darkResult.status === "rejected") {
        console.error("    Dark render failed:", darkResult.reason);
      }
      continue;
    }

    writeFileSync(`${CACHE_DIR}/${block.hash}-light.svg`, lightResult.value.svg);
    writeFileSync(`${CACHE_DIR}/${block.hash}-dark.svg`, darkResult.value.svg);
    console.log(`  Cached ${block.hash}`);
  }

  console.log("Done!");
};

try {
  await main();
} catch (error) {
  console.error("Failed to render mermaid blocks:", error);
  process.exit(1);
}
