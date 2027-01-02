import { DOMParser, parseHTML } from "linkedom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { initInfiniteScroll } from "../infinite-scroll";

const EMPTY_RECT: DOMRectReadOnly = {
  x: 0,
  y: 0,
  width: 0,
  height: 0,
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
  toJSON: () => ({}),
};

class FakeIntersectionObserver implements IntersectionObserver {
  public static instances: FakeIntersectionObserver[] = [];
  public readonly observed = new Set<Element>();
  public readonly root = null;
  public readonly rootMargin: string;
  public readonly scrollMargin = "0px";
  public readonly thresholds = [0];
  public readonly callback: IntersectionObserverCallback;
  public readonly options: IntersectionObserverInit | undefined;
  public readonly takeRecords = vi.fn<() => IntersectionObserverEntry[]>(() => []);

  public constructor(
    callback: IntersectionObserverCallback,
    options: IntersectionObserverInit | undefined,
  ) {
    this.callback = callback;
    this.options = options;
    this.rootMargin = options?.rootMargin ?? "0px";
    FakeIntersectionObserver.instances.push(this);
  }

  public observe(element: Element): void {
    this.observed.add(element);
  }

  public unobserve(element: Element): void {
    this.observed.delete(element);
  }

  public disconnect(): void {
    this.observed.clear();
  }

  public intersect(element: Element): void {
    this.callback(
      [
        {
          boundingClientRect: EMPTY_RECT,
          intersectionRatio: 1,
          intersectionRect: EMPTY_RECT,
          isIntersecting: true,
          rootBounds: null,
          target: element,
          time: 0,
        },
      ],
      this,
    );
  }
}

const items = (ids: number[]): string => ids.map((id) => `<li>${id}</li>`).join("");

const feed = (current: number, total: number, ids: number[]): string =>
  `<ol id="feed" data-current-page="${current}" data-total-pages="${total}" data-base-path="/feed">${items(ids)}</ol>`;

const rootMarkup = `<div class="infinite-scroll-root" data-container-id="feed" data-end-message="the end" data-error-message="failed">
  <div id="scroll-trigger"></div>
  <div id="loading-indicator" class="loading-indicator hidden" aria-live="polite" aria-busy="false"><svg class="spinner"></svg></div>
</div>`;

const pages: Record<string, string> = {
  "/feed/2": `<html><body>${feed(2, 3, [4, 5, 6])}</body></html>`,
  "/feed/3": `<html><body>${feed(3, 3, [7, 8, 9])}</body></html>`,
};

const mount = (total = 3): { document: Document; root: HTMLElement } => {
  const { document } = parseHTML(
    `<html><body><div class="scroller">${feed(1, total, [1, 2, 3])}${rootMarkup}</div></body></html>`,
  );
  const root = document.querySelector<HTMLElement>(".infinite-scroll-root");
  if (!root) {
    throw new Error("fixture has no root");
  }
  return { document, root };
};

const lastObserver = (): FakeIntersectionObserver => {
  const observer = FakeIntersectionObserver.instances.at(-1);
  if (!observer) {
    throw new Error("no observer was created");
  }
  return observer;
};

const ids = (document: Document): string[] =>
  [...document.querySelectorAll("#feed > li")].map((li) => li.textContent);

const scrollerOf = (document: Document): HTMLElement => {
  const element = document.querySelector<HTMLElement>(".scroller");
  if (!element) {
    throw new Error("fixture has no scroller");
  }
  return element;
};

const triggerOf = (document: Document): Element => {
  const element = document.querySelector("#scroll-trigger");
  if (!element) {
    throw new Error("fixture has no trigger");
  }
  return element;
};

const indicator = (document: Document): HTMLElement => {
  const element = document.querySelector<HTMLElement>("#loading-indicator");
  if (!element) {
    throw new Error("fixture has no indicator");
  }
  return element;
};

/** Lets the fetch settle, then runs out the 500ms minimum spinner time. */
const settle = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(0);
  await vi.advanceTimersByTimeAsync(500);
};

type FetchLike = (url: string) => Promise<{ ok: boolean; text: () => Promise<string> }>;

const fetchMock = vi.fn<FetchLike>((url) => {
  const html = pages[url];
  return Promise.resolve(
    html === undefined
      ? { ok: false, text: () => Promise.resolve("") }
      : { ok: true, text: () => Promise.resolve(html) },
  );
});

describe("initInfiniteScroll", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeIntersectionObserver.instances = [];
    fetchMock.mockClear();
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
    vi.stubGlobal("DOMParser", DOMParser);
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockReturnValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("watches the trigger 200px ahead of the viewport", () => {
    const { document, root } = mount();
    initInfiniteScroll(root);
    const observer = lastObserver();

    expect(observer.options).toStrictEqual({ rootMargin: "200px" });
    expect(observer.observed.has(triggerOf(document))).toBe(true);
  });

  it("appends the next page's items and hides the spinner again", async () => {
    const { document, root } = mount();
    initInfiniteScroll(root);
    const trigger = triggerOf(document);

    lastObserver().intersect(trigger);
    await vi.advanceTimersByTimeAsync(0);

    expect(indicator(document).classList.contains("hidden")).toBe(false);
    expect(indicator(document).getAttribute("aria-busy")).toBe("true");

    await vi.advanceTimersByTimeAsync(500);

    expect(fetchMock).toHaveBeenCalledWith("/feed/2");
    expect(ids(document)).toStrictEqual(["1", "2", "3", "4", "5", "6"]);
    expect(indicator(document).classList.contains("hidden")).toBe(true);
    expect(indicator(document).getAttribute("aria-busy")).toBe("false");
  });

  it("keeps the spinner up for at least 500ms", async () => {
    const { document, root } = mount();
    initInfiniteScroll(root);
    lastObserver().intersect(triggerOf(document));

    await vi.advanceTimersByTimeAsync(300);

    expect(ids(document)).toHaveLength(3);

    await vi.advanceTimersByTimeAsync(200);

    expect(ids(document)).toHaveLength(6);
  });

  it("announces the end as a status after the last page and drops the trigger", async () => {
    const { document, root } = mount();
    initInfiniteScroll(root);
    const trigger = triggerOf(document);
    const observer = lastObserver();

    observer.intersect(trigger);
    await settle();
    observer.intersect(trigger);
    await settle();

    expect(ids(document)).toStrictEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    expect(indicator(document).innerHTML).toBe('<span role="status">the end</span>');
    expect(document.querySelector("#scroll-trigger")).toBeNull();
    expect(observer.observed.size).toBe(0);
  });

  it("announces a failed fetch as an alert", async () => {
    const { document, root } = mount(4);
    initInfiniteScroll(root);
    const observer = lastObserver();
    const trigger = triggerOf(document);

    observer.intersect(trigger);
    await settle();
    observer.intersect(trigger);
    await settle();
    observer.intersect(trigger);
    await settle();

    expect(fetchMock).toHaveBeenLastCalledWith("/feed/4");
    expect(ids(document)).toHaveLength(9);
    expect(indicator(document).innerHTML).toBe('<span role="alert">failed</span>');
    expect(indicator(document).getAttribute("aria-busy")).toBe("false");
  });

  it("ignores intersections while a page is loading", async () => {
    const { document, root } = mount();
    initInfiniteScroll(root);
    const trigger = triggerOf(document);
    const observer = lastObserver();

    observer.intersect(trigger);
    observer.intersect(trigger);
    await settle();

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(ids(document)).toHaveLength(6);
  });

  it("reads an empty or missing paging attribute as its default", async () => {
    const { document } = parseHTML(
      `<html><body><ol id="feed" data-base-path="" data-total-pages="2">${items([1])}</ol>${rootMarkup}</body></html>`,
    );
    initInfiniteScroll(document.querySelector<HTMLElement>(".infinite-scroll-root"));
    lastObserver().intersect(triggerOf(document));
    await settle();

    expect(fetchMock).toHaveBeenCalledWith("/2");
  });

  it("does nothing without a root or with incomplete markup", () => {
    const { document } = parseHTML(
      "<html><body><div class='infinite-scroll-root'></div></body></html>",
    );
    initInfiniteScroll(null);
    initInfiniteScroll(document.querySelector<HTMLElement>(".infinite-scroll-root"));

    expect(FakeIntersectionObserver.instances).toHaveLength(0);
  });

  it("starts over on markup that replaced an earlier feed", async () => {
    const { document, root } = mount();
    const scroller = scrollerOf(document);
    const pristine = scroller.cloneNode(true);
    initInfiniteScroll(root);
    const first = lastObserver();
    const staleTrigger = triggerOf(document);
    first.intersect(staleTrigger);
    await settle();

    expect(ids(document)).toHaveLength(6);

    scroller.replaceChildren(...[...pristine.childNodes].map((node) => node.cloneNode(true)));
    initInfiniteScroll(scroller.querySelector<HTMLElement>(".infinite-scroll-root"));

    expect(ids(document)).toStrictEqual(["1", "2", "3"]);

    // The stale observer still fires on its detached trigger; nothing visible changes.
    first.intersect(staleTrigger);
    await settle();

    expect(ids(document)).toStrictEqual(["1", "2", "3"]);

    lastObserver().intersect(triggerOf(document));
    await settle();

    expect(ids(document)).toStrictEqual(["1", "2", "3", "4", "5", "6"]);
  });
});
