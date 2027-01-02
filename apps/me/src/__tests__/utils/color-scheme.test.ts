import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  applyChoice,
  COLOR_SCHEME_EVENT,
  COLOR_SCHEME_KEY,
  colorSchemeBootScript,
  currentChoice,
  isDarkScheme,
  readChoice,
  revealRadius,
  storeChoice,
  toChoice,
  toMetaContent,
} from "#/utils/color-scheme";

const refuse = (): never => {
  throw new Error("The operation is insecure.");
};

interface Page {
  meta: { content: string };
  store: Map<string, string>;
  dispatchEvent: ReturnType<typeof vi.fn<(event: Event) => boolean>>;
  globals: { document: object; localStorage: object };
}

// The tests run without a DOM: the page is a meta and a storage.
const stubPage = ({
  content = "light dark",
  stored,
  blocked = false,
  systemDark = false,
}: {
  content?: string;
  stored?: string;
  blocked?: boolean;
  systemDark?: boolean;
} = {}): Page => {
  const meta = { content };
  const store = new Map(stored === undefined ? [] : [[COLOR_SCHEME_KEY, stored]]);
  const dispatchEvent = vi.fn<(event: Event) => boolean>();
  const globals = {
    document: {
      querySelector: (selector: string) => (selector === 'meta[name="color-scheme"]' ? meta : null),
      dispatchEvent,
    },
    localStorage: {
      getItem: blocked ? refuse : (key: string) => store.get(key) ?? null,
      setItem: blocked ? refuse : (key: string, value: string) => store.set(key, value),
      removeItem: blocked ? refuse : (key: string) => store.delete(key),
    },
  };

  vi.stubGlobal("document", globals.document);
  vi.stubGlobal("localStorage", globals.localStorage);
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(prefers-color-scheme: dark)" && systemDark,
  }));

  return { meta, store, dispatchEvent, globals };
};

// The inlined source, run as the page would run it.
const boot = ({ globals }: Page): void => {
  runInNewContext(colorSchemeBootScript, globals);
};

describe("color scheme", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("toChoice", () => {
    it("keeps a pinned scheme and reads anything else as auto", () => {
      expect(toChoice("light")).toBe("light");
      expect(toChoice("dark")).toBe("dark");
      expect(toChoice("light dark")).toBe("auto");
      expect(toChoice("sepia")).toBe("auto");
      expect(toChoice(null)).toBe("auto");
      expect(toChoice(undefined)).toBe("auto");
    });
  });

  describe("toMetaContent", () => {
    it("offers both schemes for auto and one for a pinned scheme", () => {
      expect(toMetaContent("auto")).toBe("light dark");
      expect(toMetaContent("light")).toBe("light");
      expect(toMetaContent("dark")).toBe("dark");
    });
  });

  describe("colorSchemeBootScript", () => {
    it("puts a stored scheme into the meta", () => {
      const page = stubPage({ stored: "dark" });

      boot(page);

      expect(page.meta.content).toBe("dark");
    });

    it("leaves the meta alone without a stored scheme or with an unknown one", () => {
      const unset = stubPage();
      boot(unset);

      expect(unset.meta.content).toBe("light dark");

      const unknown = stubPage({ stored: "sepia" });
      boot(unknown);

      expect(unknown.meta.content).toBe("light dark");
    });

    it("follows the system where storage is blocked", () => {
      const page = stubPage({ blocked: true });

      expect(() => {
        boot(page);
      }).not.toThrow();
      expect(page.meta.content).toBe("light dark");
    });
  });

  describe("currentChoice", () => {
    it("reads the choice in effect off the meta", () => {
      stubPage({ content: "dark" });

      expect(currentChoice()).toBe("dark");
    });
  });

  describe("readChoice", () => {
    it("reads the stored choice", () => {
      stubPage({ stored: "light" });

      expect(readChoice()).toBe("light");
    });

    it("is auto when nothing is stored", () => {
      stubPage();

      expect(readChoice()).toBe("auto");
    });

    it("falls back to the choice in effect where storage is blocked", () => {
      stubPage({ content: "dark", blocked: true });

      expect(readChoice()).toBe("dark");
    });
  });

  describe("applyChoice", () => {
    it("writes the choice to the meta and announces it", () => {
      const { meta, dispatchEvent } = stubPage();

      applyChoice("dark");

      expect(meta.content).toBe("dark");
      expect(dispatchEvent).toHaveBeenCalledOnce();
      expect(dispatchEvent.mock.calls[0]?.[0].type).toBe(COLOR_SCHEME_EVENT);

      applyChoice("auto");

      expect(meta.content).toBe("light dark");
    });

    it("still announces on a page without the meta", () => {
      const { dispatchEvent } = stubPage();
      vi.stubGlobal("document", { querySelector: () => null, dispatchEvent });

      applyChoice("dark");

      expect(dispatchEvent).toHaveBeenCalledOnce();
    });
  });

  describe("storeChoice", () => {
    it("stores a pinned scheme and forgets it for auto", () => {
      const { store } = stubPage();

      storeChoice("dark");

      expect(store.get(COLOR_SCHEME_KEY)).toBe("dark");

      storeChoice("auto");

      expect(store.has(COLOR_SCHEME_KEY)).toBe(false);
    });

    it("does not throw where storage is blocked", () => {
      stubPage({ blocked: true });

      expect(() => {
        storeChoice("dark");
      }).not.toThrow();
    });
  });

  describe("isDarkScheme", () => {
    it("goes by the reader's choice over the system", () => {
      stubPage({ content: "dark", systemDark: false });

      expect(isDarkScheme()).toBe(true);

      stubPage({ content: "light", systemDark: true });

      expect(isDarkScheme()).toBe(false);
    });

    it("goes by the system for auto", () => {
      stubPage({ systemDark: true });

      expect(isDarkScheme()).toBe(true);

      stubPage({ systemDark: false });

      expect(isDarkScheme()).toBe(false);
    });
  });

  describe("revealRadius", () => {
    const viewport = { width: 400, height: 300 };

    it("reaches the farthest corner of the viewport", () => {
      expect(revealRadius({ x: 0, y: 0 }, viewport)).toBe(500);
      expect(revealRadius({ x: 400, y: 300 }, viewport)).toBe(500);
      expect(revealRadius({ x: 200, y: 150 }, viewport)).toBe(250);
    });
  });
});
