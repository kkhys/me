/* Foreground static server for dist/. `astro preview` daemonizes when run
   without a TTY, which breaks Playwright's webServer lifecycle management. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const DEFAULT_PORT = 4381;
const PORT = Number(process.argv[2] ?? DEFAULT_PORT);
const ROOT = new URL("../dist", import.meta.url).pathname;
const OK = 200;
const NOT_FOUND = 404;

const TYPES = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css"],
  [".js", "text/javascript"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".ico", "image/x-icon"],
  [".webmanifest", "application/manifest+json"],
  [".xml", "application/xml"],
  [".txt", "text/plain"],
]);

/**
 * @param {import("node:http").IncomingMessage} req
 * @param {import("node:http").ServerResponse} res
 */
const respond = async (req, res) => {
  const path = normalize(new URL(req.url ?? "/", "http://localhost").pathname);
  /* Cloudflare Pages resolves extensionless URLs to `.html`; mirror that so
     in-page links and the preview iframes work against dist/ too. */
  let file = path;
  if (path.endsWith("/")) {
    file = `${path}index.html`;
  } else if (extname(path) === "") {
    file = `${path}.html`;
  }
  try {
    const body = await readFile(join(ROOT, file));
    res.writeHead(OK, { "content-type": TYPES.get(extname(file)) ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(NOT_FOUND, { "content-type": "text/plain" });
    res.end("not found");
  }
};

createServer((req, res) => {
  void respond(req, res);
}).listen(PORT);
