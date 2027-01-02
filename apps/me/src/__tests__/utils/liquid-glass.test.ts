import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { displacement } from "#/utils/liquid-glass";

describe("displacement", () => {
  const WIDTH = 60;
  const HEIGHT = 40;
  const map = displacement(WIDTH, HEIGHT, 10);
  const at = (x: number, y: number): Record<"x" | "y" | "blue" | "alpha", number | undefined> => {
    const i = (y * WIDTH + x) * 4;
    return { x: map[i], y: map[i + 1], blue: map[i + 2], alpha: map[i + 3] };
  };

  it("leaves the flat middle where it is", () => {
    expect(at(30, 20)).toStrictEqual({ x: 128, y: 128, blue: 128, alpha: 255 });
  });

  it("looks inwards along the rim, most at the very edge", () => {
    expect(at(0, 20).x).toBeGreaterThan(128);
    expect(at(59, 20).x).toBeLessThan(128);
    expect(at(30, 0).y).toBeGreaterThan(128);
    expect(at(30, 39).y).toBeLessThan(128);
    expect(at(0, 20).x).toBeGreaterThan(Number(at(5, 20).x));
  });

  it("moves a point on a straight side along one axis only", () => {
    expect(at(0, 20).y).toBe(128);
    expect(at(30, 0).x).toBe(128);
  });

  it("bends both ways inside a corner and not at all outside its curve", () => {
    const inside = at(4, 4);

    expect(inside.x).toBeGreaterThan(128);
    expect(inside.y).toBeGreaterThan(128);
    expect(at(0, 0)).toMatchObject({ x: 128, y: 128 });
  });
});

describe("initLiquidGlass", () => {
  class FakeElement {
    public dataset: Record<string, string> = {};
    public style = {
      properties: new Map<string, string>(),
      setProperty: vi.fn<(name: string, value: string) => void>(),
    };
    public children: FakeElement[] = [];
    public offsetWidth: number;
    public readonly offsetHeight: number;
    public readonly radius: string;
    public readonly blur: string;
    public readonly glass: boolean;

    public constructor(
      offsetWidth: number,
      offsetHeight: number,
      { radius = "8px", blur = "2px", glass = true } = {},
    ) {
      this.offsetWidth = offsetWidth;
      this.offsetHeight = offsetHeight;
      this.radius = radius;
      this.blur = blur;
      this.glass = glass;
    }

    public matches(): boolean {
      return this.glass;
    }

    public querySelectorAll(): FakeElement[] {
      return this.children;
    }
  }

  let resize: (targets: unknown[]) => void;
  let mutate: (nodes: unknown[]) => void;
  let observed: unknown[];
  let appended: { id: string; innerHTML: string }[];
  let removed: string[];
  let initial: FakeElement[];
  let init: () => void;

  const load = async (chromium: boolean): Promise<void> => {
    observed = [];
    appended = [];
    removed = [];
    vi.resetModules();
    vi.stubGlobal("HTMLElement", FakeElement);
    vi.stubGlobal(
      "navigator",
      chromium ? { userAgentData: { brands: [{ brand: "Chromium" }] } } : {},
    );
    const ignore = vi.fn<() => void>();
    // The three stubs below are called with `new`, which an arrow function refuses.
    vi.stubGlobal("ImageData", function ImageData(this: { data: unknown }, data: unknown) {
      this.data = data;
    });
    vi.stubGlobal("getComputedStyle", (element: FakeElement) => ({
      borderTopLeftRadius: element.radius,
      getPropertyValue: () => element.blur,
    }));
    vi.stubGlobal(
      "ResizeObserver",
      function ResizeObserver(
        this: { observe: (target: unknown) => number },
        callback: (entries: { target: unknown }[]) => void,
      ) {
        resize = (targets) => {
          callback(targets.map((target) => ({ target })));
        };
        this.observe = (target) => observed.push(target);
      },
    );
    vi.stubGlobal(
      "MutationObserver",
      function MutationObserver(
        this: { observe: () => void },
        callback: (records: { addedNodes: unknown[] }[]) => void,
      ) {
        mutate = (addedNodes) => {
          callback([{ addedNodes }]);
        };
        this.observe = ignore;
      },
    );
    vi.stubGlobal("document", {
      body: { append: vi.fn<() => void>() },
      createElementNS: () => ({
        id: "",
        innerHTML: "",
        style: {},
        setAttribute: vi.fn<() => void>(),
        append: (filter: { id: string; innerHTML: string }) => appended.push(filter),
        remove(this: { id: string }) {
          removed.push(this.id);
        },
      }),
      createElement: () => ({
        getContext: () => null,
        toDataURL: () => "data:image/png;base64,MAP",
      }),
      querySelectorAll: () => initial,
    });
    ({ initLiquidGlass: init } = await import("#/utils/liquid-glass"));
  };

  beforeEach(() => {
    initial = [];
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does nothing where an SVG filter is not drawn behind an element", async () => {
    initial = [new FakeElement(100, 26)];
    await load(false);
    init();

    expect(observed).toStrictEqual([]);
  });

  it("hands a piece its filter once the piece has a size", async () => {
    const label = new FakeElement(100, 26);
    const closed = new FakeElement(0, 0);
    initial = [label, closed];
    await load(true);
    init();

    expect(observed).toStrictEqual([label, closed]);

    resize([label, closed]);

    expect(label.style.setProperty).toHaveBeenCalledWith("--lg-filter", "url(#liquid-glass-0)");
    expect(label.dataset).toHaveProperty("refract");
    expect(appended[0]?.innerHTML).toContain('width="100" height="26"');
    expect(appended[0]?.innerHTML).toContain('stdDeviation="2"');
    expect(closed.style.setProperty).not.toHaveBeenCalled();
    expect(closed.dataset).not.toHaveProperty("refract");
  });

  it("shares a filter between pieces of one size, corner and blur", async () => {
    const [first, same, rounder, denser] = [
      new FakeElement(100, 26),
      new FakeElement(100, 26),
      new FakeElement(100, 26, { radius: "9999px" }),
      new FakeElement(100, 26, { blur: "6px" }),
    ];
    await load(true);
    init();
    resize([first, same, rounder, denser]);

    expect(same.style.setProperty).toHaveBeenCalledWith("--lg-filter", "url(#liquid-glass-0)");
    expect(rounder.style.setProperty).toHaveBeenCalledWith("--lg-filter", "url(#liquid-glass-1)");
    expect(denser.style.setProperty).toHaveBeenCalledWith("--lg-filter", "url(#liquid-glass-2)");
    expect(appended).toHaveLength(3);
  });

  it("waits for a resized piece to settle, then gives up the filter it left", async () => {
    vi.useFakeTimers();
    const piece = new FakeElement(100, 26);
    await load(true);
    init();
    resize([piece]);

    piece.offsetWidth = 120;
    resize([piece]);
    piece.offsetWidth = 140;
    resize([piece]);

    expect(appended).toHaveLength(1);

    vi.advanceTimersByTime(150);

    expect(
      appended.map(({ innerHTML }) => /width="(?<width>\d+)"/u.exec(innerHTML)?.groups?.width),
    ).toStrictEqual(["100", "140"]);
    expect(piece.style.setProperty).toHaveBeenLastCalledWith("--lg-filter", "url(#liquid-glass-1)");
    expect(removed).toStrictEqual(["liquid-glass-0"]);

    resize([piece]);
    vi.advanceTimersByTime(150);

    expect(appended).toHaveLength(2);

    vi.useRealTimers();
  });

  it("keeps a filter while another piece of that size uses it", async () => {
    vi.useFakeTimers();
    const [first, second] = [new FakeElement(100, 26), new FakeElement(100, 26)];
    await load(true);
    init();
    resize([first, second]);

    first.offsetWidth = 140;
    resize([first]);
    vi.advanceTimersByTime(150);

    expect(removed).toStrictEqual([]);
    expect(second.style.setProperty).toHaveBeenLastCalledWith(
      "--lg-filter",
      "url(#liquid-glass-0)",
    );

    vi.useRealTimers();
  });

  it("reads a percentage corner as a part of the box", async () => {
    const [round, same] = [
      new FakeElement(40, 40, { radius: "50%" }),
      new FakeElement(40, 40, { radius: "20px" }),
    ];
    await load(true);
    init();
    resize([round, same]);

    expect(same.style.setProperty).toHaveBeenCalledWith("--lg-filter", "url(#liquid-glass-0)");
    expect(appended).toHaveLength(1);
  });

  it("bends a small piece no further than half its short side", async () => {
    const dot = new FakeElement(20, 20, { radius: "", blur: "" });
    await load(true);
    init();
    resize([dot, {}]);

    expect(appended[0]?.innerHTML).toContain('scale="20"');
    expect(appended[0]?.innerHTML).toContain('stdDeviation="0"');
  });

  it("takes in the pieces that are added later, and those inside what is added", async () => {
    await load(true);
    init();
    const late = new FakeElement(40, 20);
    const inner = new FakeElement(24, 24);
    const wrapper = new FakeElement(300, 200, { radius: "0px", blur: "0", glass: false });
    wrapper.children = [inner];
    mutate([late, wrapper, { nodeType: 3 }]);

    expect(observed).toStrictEqual([late, inner]);
  });
});
