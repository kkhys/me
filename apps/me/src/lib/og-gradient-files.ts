import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { findGradientNames, GRADIENT_DIRECTORY, gradientImage, gradientPath } from "./og-gradient";

const WRITE_CONCURRENCY = 16;

const findReferencedGradients = async (root: string): Promise<string[]> => {
  const files = await readdir(root, { recursive: true });
  const pages = files.filter((file) => file.endsWith(".html"));
  const names = new Set<string>();
  for (const page of pages) {
    for (const name of findGradientNames(await readFile(join(root, page), "utf8"))) {
      names.add(name);
    }
  }
  return [...names];
};

const writeGradients = async (root: string, names: string[]): Promise<void> => {
  // One iterator for every worker: each takes the next name nobody has taken.
  const queue = names.values();
  const worker = async (): Promise<void> => {
    for (const name of queue) {
      await writeFile(join(root, gradientPath(name)), await gradientImage(name));
    }
  };
  await mkdir(join(root, GRADIENT_DIRECTORY), { recursive: true });
  await Promise.all(Array.from({ length: WRITE_CONCURRENCY }, worker));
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
      const root = fileURLToPath(dir);
      const names = await findReferencedGradients(root);
      await writeGradients(root, names);
      logger.info(`Wrote ${names.length} OG gradients.`);
    },
  },
});
