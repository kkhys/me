import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { findGradientNames, gradientImage, gradientPath } from "./og-gradient";

/**
 * Writes into the build at `dir` every gradient its pages refer to, and
 * returns how many. The pages are read, not the routes: a page is the one
 * that knows its address, and so its gradient.
 */
export const writeGradients = async (dir: URL): Promise<number> => {
  const root = fileURLToPath(dir);
  const names = new Set<string>();

  for (const file of await readdir(root, { recursive: true })) {
    if (file.endsWith(".html")) {
      for (const name of findGradientNames(await readFile(join(root, file), "utf8"))) {
        names.add(name);
      }
    }
  }

  await Promise.all(
    [...names].map(async (name) => {
      const file = join(root, gradientPath(name));
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, await gradientImage(name));
    }),
  );

  return names.size;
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
      logger.info(`Wrote ${await writeGradients(dir)} OG gradients.`);
    },
  },
});
