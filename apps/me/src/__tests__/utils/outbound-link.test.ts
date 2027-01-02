import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { outboundHost, trackOutboundLinks } from "#/utils/outbound-link";

const ORIGIN = "https://kkhys.me";

describe("outboundHost", () => {
  it("returns the hostname of a link to another origin", () => {
    expect(outboundHost("https://zenn.dev/kkhys/articles/abc?ref=x#top", ORIGIN)).toBe("zenn.dev");
    expect(outboundHost("http://example.com:8080/", ORIGIN)).toBe("example.com");
    expect(outboundHost("//github.com/kkhys", ORIGIN)).toBe("github.com");
  });

  it("counts a sibling site on another subdomain", () => {
    expect(outboundHost("https://trends.kkhys.me/", ORIGIN)).toBe("trends.kkhys.me");
  });

  it("ignores links that stay on the origin, absolute or relative", () => {
    expect(outboundHost("https://kkhys.me/blog", ORIGIN)).toBeUndefined();
    expect(outboundHost("/blog/posts/abc", ORIGIN)).toBeUndefined();
    expect(outboundHost("../notes", ORIGIN)).toBeUndefined();
    expect(outboundHost("#fn-1", ORIGIN)).toBeUndefined();
    expect(outboundHost("", ORIGIN)).toBeUndefined();
  });

  it("ignores links that are not web links", () => {
    expect(outboundHost("mailto:hi@example.com", ORIGIN)).toBeUndefined();
    expect(outboundHost("tel:+81300000000", ORIGIN)).toBeUndefined();
    expect(outboundHost("javascript:void(0)", ORIGIN)).toBeUndefined();
  });

  it("ignores a malformed URL", () => {
    expect(outboundHost("https://", ORIGIN)).toBeUndefined();
    expect(outboundHost("http://exa mple.com/", ORIGIN)).toBeUndefined();
  });
});

describe("trackOutboundLinks", () => {
  // The tests run without a DOM: an element is whatever `closest` answers with.
  class FakeElement {
    private readonly href: string | undefined;
    public selector = "";

    public constructor(href?: string) {
      this.href = href;
    }

    public closest(selector: string): { href: string } | null {
      this.selector = selector;
      return this.href === undefined ? null : { href: this.href };
    }
  }

  let click: (target: unknown) => void;
  let track: ReturnType<typeof vi.fn<(event: string, data?: Record<string, string>) => void>>;

  beforeEach(() => {
    track = vi.fn<(event: string, data?: Record<string, string>) => void>();
    vi.stubGlobal("Element", FakeElement);
    vi.stubGlobal("location", { origin: ORIGIN });
    vi.stubGlobal("umami", { track });
    vi.stubGlobal("document", {
      addEventListener: (type: string, listener: (event: { target: unknown }) => void) => {
        if (type === "click") {
          click = (target) => {
            listener({ target });
          };
        }
      },
    });
    trackOutboundLinks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reports the hostname of an outbound link, and nothing else of it", () => {
    click(new FakeElement("https://zenn.dev/kkhys/articles/abc?ref=x"));

    expect(track.mock.calls).toStrictEqual([["outbound", { host: "zenn.dev" }]]);
  });

  it("looks for the link around the click, skipping one that names its own event", () => {
    const target = new FakeElement("https://zenn.dev/");
    click(target);

    expect(target.selector).toBe("a[href]:not([data-umami-event])");
  });

  it("stays silent for an internal link and for a click outside a link", () => {
    click(new FakeElement(`${ORIGIN}/blog`));
    click(new FakeElement());
    click({});
    click(null);

    expect(track).not.toHaveBeenCalled();
  });

  it("does not throw while the tracker has not loaded", () => {
    vi.stubGlobal("umami", undefined);

    expect(() => {
      click(new FakeElement("https://zenn.dev/"));
    }).not.toThrow();
  });
});
