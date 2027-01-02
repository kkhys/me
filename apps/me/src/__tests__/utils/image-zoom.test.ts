import { describe, expect, it } from "vite-plus/test";
import { DRAG_COMMIT } from "#/features/notes/utils/gallery";
import {
  dragTarget,
  flipTransform,
  parseSrcset,
  pickCandidate,
  slideGap,
  ZOOM_MARGIN,
  zoomedSize,
} from "#/utils/image-zoom";

const candidates = [
  { url: "/a-640.avif", width: 640 },
  { url: "/a-1344.avif", width: 1344 },
  { url: "/a-2560.avif", width: 2560 },
];

describe("parseSrcset", () => {
  it("parses width descriptors and sorts narrowest first", () => {
    expect(parseSrcset("/a-2560.avif 2560w, /a-640.avif 640w,/a-1344.avif 1344w")).toStrictEqual(
      candidates,
    );
  });

  it("keeps query strings in dev image URLs intact", () => {
    expect(parseSrcset("/_image?href=%2Fa.jpg&w=640&f=avif 640w")).toStrictEqual([
      { url: "/_image?href=%2Fa.jpg&w=640&f=avif", width: 640 },
    ]);
  });

  it("drops entries without a width descriptor", () => {
    expect(parseSrcset("/a.avif 2x, /b.avif, , /c.avif 800w")).toStrictEqual([
      { url: "/c.avif", width: 800 },
    ]);
    expect(parseSrcset("")).toStrictEqual([]);
  });
});

describe("zoomedSize", () => {
  const viewport = { width: 1600, height: 1000 };
  const thumb = { width: 672, height: 448 };

  it("fits the viewport when the source has pixels to spare", () => {
    const size = zoomedSize({ thumb, natural: 6000, viewport, dpr: 2 });

    // Height-bound: (1000 - 32) * 1.5
    expect(size.width).toBeCloseTo((viewport.height - ZOOM_MARGIN * 2) * 1.5);
    expect(size.height).toBeCloseTo(viewport.height - ZOOM_MARGIN * 2);
  });

  it("is width-bound for a panorama", () => {
    const size = zoomedSize({
      thumb: { width: 672, height: 168 },
      natural: 8000,
      viewport,
      dpr: 1,
    });

    expect(size.width).toBe(viewport.width - ZOOM_MARGIN * 2);
    expect(size.height).toBe((viewport.width - ZOOM_MARGIN * 2) / 4);
  });

  it("stops where one source pixel would exceed one device pixel", () => {
    expect(zoomedSize({ thumb, natural: 2000, viewport, dpr: 2 }).width).toBe(1000);
    expect(zoomedSize({ thumb, natural: 2000, viewport, dpr: 1 }).width).toBeCloseTo(1452);
  });

  it("stays at the inline size when the source has nothing more to give", () => {
    expect(zoomedSize({ thumb, natural: 1344, viewport, dpr: 2 })).toStrictEqual(thumb);
    expect(zoomedSize({ thumb, natural: 800, viewport, dpr: 2 })).toStrictEqual(thumb);
  });

  it("never exceeds the viewport, even for an inline image that does", () => {
    const size = zoomedSize({
      thumb: { width: 896, height: 597 },
      natural: 800,
      viewport: { width: 1200, height: 400 },
      dpr: 2,
    });

    expect(size.height).toBeCloseTo(400 - ZOOM_MARGIN * 2);
    expect(size.width).toBeLessThan(896);
  });

  it("lets a vector fill the viewport", () => {
    const size = zoomedSize({
      thumb,
      natural: Number.POSITIVE_INFINITY,
      viewport,
      dpr: 3,
    });

    expect(size.height).toBeCloseTo(viewport.height - ZOOM_MARGIN * 2);
  });

  it("clamps to zero in a viewport smaller than the margins", () => {
    expect(
      zoomedSize({ thumb, natural: 2000, viewport: { width: 20, height: 20 }, dpr: 1 }),
    ).toStrictEqual({ width: 0, height: 0 });
  });
});

describe("pickCandidate", () => {
  it("picks the narrowest candidate that covers the device pixels", () => {
    expect(pickCandidate(candidates, 1300)?.width).toBe(1344);
    expect(pickCandidate(candidates, 1344)?.width).toBe(1344);
    expect(pickCandidate(candidates, 1345)?.width).toBe(2560);
  });

  it("never rounds down to a candidate that would be upscaled", () => {
    // Chrome's srcset selection would settle for 1344 here.
    expect(pickCandidate(candidates, 1400)?.width).toBe(2560);
  });

  it("absorbs float error at the lossless cap", () => {
    expect(pickCandidate(candidates, (2560 / 1.1) * 1.1)?.width).toBe(2560);
  });

  it("falls back to the widest candidate", () => {
    expect(pickCandidate(candidates, 4000)?.width).toBe(2560);
  });

  it("returns undefined without candidates", () => {
    expect(pickCandidate([], 1000)).toBeUndefined();
  });
});

describe("flipTransform", () => {
  const stage = { left: 0, top: 0, width: 1600, height: 1000 };

  it("maps the centred zoomed box back onto the thumbnail", () => {
    expect(
      flipTransform(
        { left: 100, top: 200, width: 672, height: 448 },
        { width: 1344, height: 896 },
        stage,
      ),
    ).toStrictEqual({ x: 100 + 336 - 800, y: 200 + 224 - 500, scale: 0.5 });
  });

  it("accounts for a stage that does not start at the origin", () => {
    const { x, y } = flipTransform(
      { left: 100, top: 200, width: 672, height: 448 },
      { width: 1344, height: 896 },
      { left: 10, top: 20, width: 1600, height: 1000 },
    );

    expect(x).toBe(100 + 336 - 810);
    expect(y).toBe(200 + 224 - 520);
  });

  it("is the identity scale for a collapsed box", () => {
    expect(
      flipTransform({ left: 0, top: 0, width: 100, height: 50 }, { width: 0, height: 0 }, stage)
        .scale,
    ).toBe(1);
  });
});

describe("slideGap", () => {
  it("lets a neighbour peek in by a twentieth of the stage", () => {
    // 1600 wide stage, 800 wide image: 400 free on each side, 80 of it shows the neighbour.
    expect(slideGap(1600, 800)).toBe(320);
  });

  it("falls back to the viewport margin when the image fills the stage", () => {
    expect(slideGap(390, 358)).toBe(ZOOM_MARGIN);
    expect(slideGap(1600, 1568)).toBe(ZOOM_MARGIN);
  });
});

describe("dragTarget", () => {
  const drag = { from: 1, nearest: 1, count: 3 };

  it("returns to the image it started from after a short drag", () => {
    expect(dragTarget({ ...drag, travel: DRAG_COMMIT - 1 })).toBe(1);
    expect(dragTarget({ ...drag, travel: -(DRAG_COMMIT - 1) })).toBe(1);
  });

  it("steps to the neighbour the drag pulled in", () => {
    expect(dragTarget({ ...drag, travel: -DRAG_COMMIT })).toBe(2);
    expect(dragTarget({ ...drag, travel: DRAG_COMMIT })).toBe(0);
  });

  it("stays on the first and the last image at the ends of the strip", () => {
    expect(dragTarget({ from: 0, nearest: 0, count: 3, travel: DRAG_COMMIT })).toBe(0);
    expect(dragTarget({ from: 2, nearest: 2, count: 3, travel: -DRAG_COMMIT })).toBe(2);
  });

  it("rests on whichever image a long drag brought to the centre", () => {
    expect(dragTarget({ from: 0, nearest: 2, count: 3, travel: -900 })).toBe(2);
  });
});
