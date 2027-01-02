import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { findGradientNames, GRADIENT_DIRECTORY, gradientImage, gradientPath } from "./og-gradient";

// Every image written at once would hold a file open and a JPEG in memory for
// each page of the site.
const WRITE_CONCURRENCY = 16;

/**
 * Writes into the build at `root` every gradient its pages refer to, and
 * returns how many. The pages are read, not the routes: a page is the one
 * that knows its address, and so its gradient. An image that is already there
 * is written again, since a build can keep the files of the one before it and
 * the drawing may have changed since.
 */
const writeGradients = async (root: string): Promise<number> => {
  const pages = (await readdir(root, { recursive: true })).filter((file) => file.endsWith(".html"));
  const found = new Set<string>();
  for (const page of pages) {
    for (const name of findGradientNames(await readFile(join(root, page), "utf8"))) {
      found.add(name);
    }
  }

  const names = [...found];
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < names.length) {
      const name = names[next++]!;
      await writeFile(join(root, gradientPath(name)), await gradientImage(name));
    }
  };
  await mkdir(join(root, GRADIENT_DIRECTORY), { recursive: true });
  await Promise.all(Array.from({ length: WRITE_CONCURRENCY }, worker));

  return names.length;
};

// The middleware cannot await, so a failure is answered here, not thrown.
const send = async (name: string, response: ServerResponse): Promise<void> => {
  try {
    const image = await gradientImage(name);
    response.setHeader("Content-Type", "image/jpeg");
    response.end(image);
  } catch {
    response.statusCode = 500;
    response.end();
  }
};

/**
 * A page's OG image is a gradient drawn from its address, so there is no
 * route that could list them. A build writes the ones its pages refer to once
 * the pages exist; the dev server draws one when it is asked for.
 */
export const ogGradients = (): AstroIntegration => ({
  name: "og-gradients",
  hooks: {
    "astro:server:setup": ({ server }) => {
      server.middlewares.use((request, response, next) => {
        const [name] = findGradientNames(request.url ?? "");
        if (name === undefined) {
          next();
          return;
        }

        void send(name, response);
      });
    },
    "astro:build:done": async ({ dir, logger }) => {
      logger.info(`Wrote ${await writeGradients(fileURLToPath(dir))} OG gradients.`);
    },
  },
});
