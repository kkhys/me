import { existsSync } from "node:fs";
import { readdir, rm, stat } from "node:fs/promises";
import { join, parse } from "node:path";
import { $ } from "bun";

const LGTM_DIR = "./lgtm-content/lgtm";
const TARGET_WIDTH = 2400;
const FPS = 12;
const DEFAULT_DURATION = 4;
const BYTES_PER_KB = 1024;

const args = process.argv.slice(2);
const flagIndex = args.findIndex((a) => a === "-d" || a === "--duration");
const durationArg = flagIndex === -1 ? undefined : args[flagIndex + 1];
const duration =
  durationArg !== undefined && durationArg !== "" ? Number(durationArg) : DEFAULT_DURATION;

const convertAll = async (): Promise<void> => {
  if (!Number.isFinite(duration) || duration <= 0) {
    console.error(`Error: invalid duration: ${durationArg}`);
    process.exitCode = 1;
    return;
  }

  if (!existsSync(LGTM_DIR)) {
    console.error(`Error: ${LGTM_DIR} not found. Run 'git submodule update --init' first.`);
    process.exitCode = 1;
    return;
  }

  const entryIds = await readdir(LGTM_DIR);
  let converted = 0;
  let failed = 0;

  for (const entryId of entryIds) {
    const entryDir = join(LGTM_DIR, entryId);
    const entryStat = await stat(entryDir);
    if (!entryStat.isDirectory()) {
      continue;
    }

    const files = await readdir(entryDir);
    const movs = files.filter((file) => /\.mov$/iu.test(file));
    if (movs.length === 0) {
      continue;
    }

    for (const mov of movs) {
      const movPath = join(entryDir, mov);
      const baseName = parse(mov).name;
      const webpName = `${baseName}.webp`;
      const webpPath = join(entryDir, webpName);

      console.log(`[convert] ${entryId}/${mov} → ${webpName} (max ${duration}s)`);

      try {
        // Clamp width with min() so a sub-2400 source is not upscaled.
        const vf = `fps=${FPS},scale='min(${TARGET_WIDTH},iw)':-2:flags=lanczos`;
        await $`ffmpeg -hide_banner -loglevel error -i ${movPath} -t ${duration} -vcodec libwebp -lossless 0 -compression_level 6 -q:v 75 -loop 0 -an -fps_mode passthrough -vf ${vf} -y ${webpPath}`;
      } catch (error) {
        console.error(
          `           ffmpeg failed: ${error instanceof Error ? error.message : String(error)}`,
        );
        failed += 1;
        continue;
      }

      const sizeKB = Bun.file(webpPath).size / BYTES_PER_KB;
      console.log(`           ${sizeKB.toFixed(1)} KB`);

      await rm(movPath);
      console.log(`           removed ${mov}`);
      converted += 1;
    }
  }

  console.log(`\n[done] converted ${converted}, failed ${failed}`);
  if (failed > 0) {
    process.exitCode = 1;
  }
};

await convertAll();
