import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gradientName, ogImagePath } from "#/lib/og-gradient";
import { ogGradients, writeGradients } from "#/lib/og-gradient-files";

const page = (pathname: string) =>
  `<meta property="og:image" content="https://example.com${ogImagePath(pathname)}">`;

type Hook = (options: never) => unknown;
const hook = (name: string) =>
  (ogGradients().hooks as Record<string, Hook | undefined>)[name] as (options: unknown) => unknown;

describe("og-gradient-files", () => {
  let root: string;
  let dir: URL;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "og-gradients-"));
    dir = pathToFileURL(`${root}/`);
    await mkdir(join(root, "notes/tags"), { recursive: true });
    await writeFile(join(root, "index.html"), page("/"));
    await writeFile(join(root, "about.html"), page("/about"));
    await writeFile(join(root, "notes/tags/C#.html"), page("/notes/tags/C#"));
    await writeFile(join(root, "notes/tags/again.html"), page("/about"));
    await writeFile(join(root, "feed.xml"), page("/feed"));
  });

  afterEach(async () => {
    await rm(root, { recursive: true });
  });

  describe("writeGradients", () => {
    it("writes one image for every gradient the pages refer to", async () => {
      const count = await writeGradients(dir);
      const files = await readdir(join(root, "api/gradient"));

      expect(count).toBe(3);
      expect(files.toSorted()).toEqual(
        ["home", gradientName("/about"), gradientName("/notes/tags/C#")]
          .map((name) => `${name}.jpg`)
          .toSorted(),
      );
    });

    it("writes the image the page's address stands for", async () => {
      await writeGradients(dir);
      const { format, width, height } = await sharp(join(root, ogImagePath("/about"))).metadata();

      expect([format, width, height]).toEqual(["jpeg", 1200, 630]);
    });
  });

  describe("ogGradients", () => {
    it("writes the gradients once a build has its pages", async () => {
      const info = vi.fn<(message: string) => void>();

      await hook("astro:build:done")({ dir, logger: { info } });

      expect(await readdir(join(root, "api/gradient"))).toHaveLength(3);
      expect(info).toHaveBeenCalledExactlyOnceWith("Wrote 3 OG gradients.");
    });

    describe("on the dev server", () => {
      type Middleware = (
        request: { url?: string },
        response: {
          statusCode?: number;
          setHeader: (name: string, value: string) => void;
          end: (body?: Buffer) => void;
        },
        next: () => void,
      ) => void;

      const middleware = () => {
        const use = vi.fn<(middleware: Middleware) => void>();
        hook("astro:server:setup")({ server: { middlewares: { use } } });
        return use.mock.calls[0]![0];
      };

      it("draws a gradient when it is asked for", async () => {
        const setHeader = vi.fn<(name: string, value: string) => void>();
        const next = vi.fn<() => void>();
        const end = vi.fn<(body?: Buffer) => void>();

        middleware()({ url: ogImagePath("/about") }, { setHeader, end }, next);
        await vi.waitFor(() => {
          expect(end).toHaveBeenCalledOnce();
        });
        const body = end.mock.calls[0]![0]!;

        expect(setHeader).toHaveBeenCalledExactlyOnceWith("Content-Type", "image/jpeg");
        expect((await sharp(body).metadata()).format).toBe("jpeg");
        expect(next).not.toHaveBeenCalled();
      });

      it("answers 500 when the image cannot be sent", async () => {
        const response = {
          statusCode: 200,
          setHeader: () => {
            throw new Error("headers already sent");
          },
          end: vi.fn<(body?: Buffer) => void>(),
        };

        middleware()({ url: ogImagePath("/about") }, response, vi.fn<() => void>());
        await vi.waitFor(() => {
          expect(response.end).toHaveBeenCalledExactlyOnceWith();
        });

        expect(response.statusCode).toBe(500);
      });

      it("leaves every other request to the server", () => {
        const end = vi.fn<(body?: Buffer) => void>();
        const next = vi.fn<() => void>();
        const response = { setHeader: vi.fn<(name: string, value: string) => void>(), end };

        middleware()({ url: "/about" }, response, next);
        middleware()({}, response, next);

        expect(next).toHaveBeenCalledTimes(2);
        expect(end).not.toHaveBeenCalled();
      });
    });
  });
});
