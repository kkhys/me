import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { setupSearchDialog } from "../dialog-setup";
import { loadPagefind } from "../loader";
import type {
  PagefindIndexesSearchResults,
  PagefindSearchFragment,
  PagefindSearchResult,
} from "../types";

vi.mock("../loader", () => ({ loadPagefind: vi.fn<typeof loadPagefind>() }));

class FakeElement extends EventTarget {
  rows: FakeElement[] = [];
  href: string;
  hash: string;
  click = vi.fn<() => void>();
  constructor(url = "/") {
    super();
    const { href, hash } = new URL(url, "https://example.com");
    this.href = href;
    this.hash = hash;
  }
  closest() {
    return this;
  }
  querySelector() {
    return this.rows[0];
  }
  replaceChildren(...rows: FakeElement[]) {
    this.rows = rows;
  }
}

// The DOM classes are stubbed with FakeElement (see `beforeEach`), so a fake
// passes the same `instanceof` the shell runs and narrows to the real type.
const stubbed = <T>(fake: FakeElement, type: new () => T): T => {
  if (!(fake instanceof type)) throw new TypeError(`${type.name} is not stubbed with FakeElement`);
  return fake;
};

const fragment = (url: string): PagefindSearchFragment => ({
  url,
  raw_url: url,
  content: "",
  excerpt: "",
  word_count: 0,
  meta: {},
  filters: {},
  sub_results: [],
});

const response = (results: PagefindSearchResult[]): PagefindIndexesSearchResults => ({
  results,
  unfilteredResultCount: results.length,
  filters: {},
  totalFilters: {},
  timings: { preload: 0, search: 0, total: 0 },
});

const respondWith = (urlByQuery: Record<string, Promise<string>>) => {
  const debouncedSearch = async (query: string) => {
    const url = await urlByQuery[query];
    if (url === undefined) throw new Error(`no response set for "${query}"`);
    return response([{ id: url, score: 1, words: [], data: () => Promise.resolve(fragment(url)) }]);
  };
  vi.mocked(loadPagefind).mockResolvedValue({
    options: () => Promise.resolve(),
    init: () => Promise.resolve(),
    search: () => Promise.resolve(response([])),
    debouncedSearch,
  });
};

const setup = () => {
  const list = new FakeElement();
  const parts: Record<string, FakeElement> = {
    ".search-input": new FakeElement(),
    ".search-form": new FakeElement(),
    ".search-results": list,
  };
  const dialog = Object.assign(new FakeElement(), {
    id: "search-dialog",
    open: true,
    querySelector: (selector: string) => parts[selector] ?? new FakeElement(),
    close: vi.fn<() => void>(() => {
      dialog.open = false;
      dialog.dispatchEvent(new Event("close"));
    }),
  });
  const { input, runSearch } = setupSearchDialog(stubbed(dialog, HTMLDialogElement), {
    bundlePath: "/pagefind/",
    excerptLength: 30,
    pageSize: 10,
    debounceMs: 0,
    noun: "記事",
    renderResult: ({ url }) => stubbed(new FakeElement(url), Node),
  });
  return {
    dialog,
    list,
    type: (query: string) => {
      input.value = query;
      runSearch();
    },
    startComposing: () => parts[".search-input"]?.dispatchEvent(new Event("compositionstart")),
    pressEnter: () => parts[".search-form"]?.dispatchEvent(new Event("submit")),
  };
};

const flush = () =>
  new Promise((resolve) => {
    setTimeout(resolve);
  });

const clickOn = (list: FakeElement, url: string, modifiers: { metaKey?: boolean } = {}) => {
  const event = Object.assign(new Event("click"), modifiers);
  Object.defineProperty(event, "target", { value: new FakeElement(url) });
  list.dispatchEvent(event);
};

beforeEach(() => {
  for (const name of [
    "Node",
    "Element",
    "HTMLElement",
    "HTMLInputElement",
    "HTMLFormElement",
    "HTMLTemplateElement",
    "HTMLButtonElement",
    "HTMLDialogElement",
  ]) {
    vi.stubGlobal(name, FakeElement);
  }
  vi.stubGlobal("window", {});
  vi.stubGlobal("document", Object.assign(new EventTarget(), { querySelectorAll: () => [] }));
  vi.stubGlobal("location", new URL("https://example.com/components#links"));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Enter in the field", () => {
  it("follows the first result of the query as typed, not of the previous one", async () => {
    const next = Promise.withResolvers<string>();
    respondWith({ old: Promise.resolve("/old"), new: next.promise });
    const { list, type, pressEnter } = setup();
    type("old");
    await vi.waitFor(() => {
      expect(list.rows).toHaveLength(1);
    });
    const [stale] = list.rows;

    type("new");
    pressEnter();
    next.resolve("/new");
    await vi.waitFor(() => {
      expect(list.rows[0]?.click).toHaveBeenCalledTimes(1);
    });
    expect(list.rows[0]?.href).toBe("https://example.com/new");
    expect(stale?.click).not.toHaveBeenCalled();
  });

  it.each([
    [
      "the dialog closed",
      ({ dialog }: ReturnType<typeof setup>) => {
        dialog.close();
      },
    ],
    [
      "the dialog closed and opened again",
      ({ dialog }: ReturnType<typeof setup>) => {
        dialog.close();
        dialog.open = true;
      },
    ],
    [
      "an IME started composing",
      ({ startComposing }: ReturnType<typeof setup>) => {
        startComposing();
      },
    ],
  ])("follows nothing when %s before the results arrive", async (_, interrupt) => {
    const next = Promise.withResolvers<string>();
    respondWith({ q: next.promise });
    const search = setup();
    search.type("q");
    search.pressEnter();
    interrupt(search);
    next.resolve("/a");
    await vi.waitFor(() => {
      expect(search.list.rows).toHaveLength(1);
    });
    await flush();
    expect(search.list.rows[0]?.click).not.toHaveBeenCalled();
  });

  it("follows nothing once the query changed", async () => {
    const old = Promise.withResolvers<string>();
    respondWith({ old: old.promise, new: Promise.resolve("/new") });
    const { list, type, pressEnter } = setup();
    type("old");
    pressEnter();
    type("new");
    await vi.waitFor(() => {
      expect(list.rows).toHaveLength(1);
    });
    old.resolve("/old");
    await flush();
    expect(list.rows[0]?.click).not.toHaveBeenCalled();
  });
});

describe("a click on a result", () => {
  it("closes the dialog for a section of the current page", () => {
    const { dialog, list } = setup();
    clickOn(list, "/components#cards");
    expect(dialog.close).toHaveBeenCalledTimes(1);
  });

  it("leaves the dialog alone for another page or another tab", () => {
    const { dialog, list } = setup();
    clickOn(list, "/colors#cards");
    clickOn(list, "/components#cards", { metaKey: true });
    expect(dialog.close).not.toHaveBeenCalled();
  });
});
