import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { loadPagefind } from "../loader";

/* A `/pagefind/pagefind.js` stand-in: `import()` of a data URL runs the
   module source, so each test writes the module it wants loaded. */
const moduleUrl = (source: string): string =>
  `data:text/javascript;charset=utf-8,${encodeURIComponent(source)}`;

const counting = `
  export const calls = { options: [], init: 0 };
  export const options = async (o) => { calls.options.push(o); };
  export const init = async () => { calls.init += 1; };
  export const search = async () => ({ results: [] });
  export const debouncedSearch = async () => null;
`;

describe("loadPagefind", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("imports, configures and initialises the bundle once per path", async () => {
    const bundlePath = `${moduleUrl(counting)}#`;
    const url = `${bundlePath}pagefind.js`;

    const first = loadPagefind(bundlePath, { excerptLength: 24 });
    const second = loadPagefind(bundlePath, { excerptLength: 99 });
    const pagefind = await first;

    expect(second).toBe(first);
    await expect(second).resolves.toBe(pagefind);
    expect(Reflect.get(pagefind, "calls")).toStrictEqual({
      options: [{ excerptLength: 24 }],
      init: 1,
    });
    expect(url.endsWith("pagefind.js")).toBe(true);
  });

  it("keeps a rejected load, as the module map would", async () => {
    const bundlePath = `${moduleUrl("throw new Error('no index')")}#`;

    const first = loadPagefind(bundlePath);

    await expect(first).rejects.toThrow("no index");
    expect(loadPagefind(bundlePath)).toBe(first);
  });

  it("rejects a module that is not a Pagefind bundle", async () => {
    const bundlePath = `${moduleUrl("export const init = async () => {};")}#`;

    await expect(loadPagefind(bundlePath)).rejects.toThrow("is not a Pagefind bundle");
  });
});
