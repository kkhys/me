import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { trackRelatedView } from "#/features/blog/utils/related-view";

interface FakeEntry {
  isIntersecting: boolean;
  target: object;
}

class FakeIntersectionObserver {
  public static instances: FakeIntersectionObserver[] = [];
  public readonly observed = new Set<object>();
  public readonly callback: (entries: FakeEntry[], observer: FakeIntersectionObserver) => void;

  public constructor(callback: (entries: FakeEntry[], observer: FakeIntersectionObserver) => void) {
    this.callback = callback;
    FakeIntersectionObserver.instances.push(this);
  }

  public observe(element: object): void {
    this.observed.add(element);
  }

  public unobserve(element: object): void {
    this.observed.delete(element);
  }

  // Like the real observer, reports only the elements still observed.
  public notify(isIntersecting: boolean): void {
    if (this.observed.size === 0) {
      return;
    }
    this.callback(
      [...this.observed].map((target) => ({ isIntersecting, target })),
      this,
    );
  }
}

const lastObserver = (): FakeIntersectionObserver => {
  const observer = FakeIntersectionObserver.instances.at(-1);
  if (!observer) {
    throw new Error("no observer was created");
  }
  return observer;
};

const target = {};

describe("trackRelatedView", () => {
  const track = vi.fn<(event: string) => void>();
  const querySelector = vi.fn<(selector: string) => object | null>(() => target);

  beforeEach(() => {
    FakeIntersectionObserver.instances = [];
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
    vi.stubGlobal("umami", { track });
    vi.stubGlobal("document", { querySelector });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("sends nothing while the related posts are outside the viewport", () => {
    trackRelatedView();

    lastObserver().notify(false);

    expect(track).not.toHaveBeenCalled();
  });

  it("sends related-view once, however often the related posts come back into view", () => {
    trackRelatedView();
    const observer = lastObserver();

    observer.notify(false);
    observer.notify(true);
    observer.notify(false);
    observer.notify(true);

    expect(track).toHaveBeenCalledExactlyOnceWith("related-view");
    expect(observer.observed.size).toBe(0);
  });

  it("does not throw when the tracker is not loaded", () => {
    vi.stubGlobal("umami", undefined);
    trackRelatedView();
    const observer = lastObserver();

    expect(() => {
      observer.notify(true);
    }).not.toThrow();
    expect(observer.observed.size).toBe(0);
  });

  it("finds the related posts by their class", () => {
    trackRelatedView();

    expect(querySelector).toHaveBeenCalledExactlyOnceWith(".related-posts");
    expect(lastObserver().observed.has(target)).toBe(true);
  });

  it("observes nothing on a post without related posts", () => {
    vi.stubGlobal("document", { querySelector: () => null });

    trackRelatedView();

    expect(FakeIntersectionObserver.instances).toHaveLength(0);
  });
});
