import { describe, expect, it } from "vite-plus/test";
import {
  clampIndex,
  countByCategory,
  formatIndex,
  nearestIndex,
  pairWithPhotos,
  thingIdFromHash,
} from "#/features/things/utils/gallery";

describe("countByCategory", () => {
  it("counts items per category", () => {
    const counts = countByCategory([
      { category: "device" },
      { category: "desk" },
      { category: "device" },
    ]);

    expect(counts.get("device")).toBe(2);
    expect(counts.get("desk")).toBe(1);
  });

  it("has no entry for a category without items", () => {
    expect(countByCategory([{ category: "device" }]).has("wear")).toBe(false);
    expect(countByCategory([]).size).toBe(0);
  });
});

describe("pairWithPhotos", () => {
  const square = { default: { width: 2000, height: 2000 } };
  const landscape = { default: { width: 2000, height: 1333 } };
  const portrait = { default: { width: 1333, height: 2000 } };

  it("pairs each thing with the photo named after its id, in list order", () => {
    const pairs = pairWithPhotos([{ id: "mac-mini" }, { id: "hhkb" }], {
      "../../things-content/things/hhkb.jpg": { default: { width: 1333, height: 1333 } },
      "../../things-content/things/mac-mini.jpg": square,
    });

    expect(pairs).toStrictEqual([
      { thing: { id: "mac-mini" }, photo: { width: 2000, height: 2000 } },
      { thing: { id: "hhkb" }, photo: { width: 1333, height: 1333 } },
    ]);
  });

  it("ignores a photo no thing is named after", () => {
    expect(pairWithPhotos([], { "./spare.jpg": square })).toStrictEqual([]);
  });

  it("throws and names the things without a photo", () => {
    expect(() =>
      pairWithPhotos([{ id: "a" }, { id: "b" }, { id: "c" }], { "./b.jpg": square }),
    ).toThrow("Things without a photo (<id>.jpg): a, c");
  });

  it("throws and names the things with a landscape or portrait photo", () => {
    expect(() =>
      pairWithPhotos([{ id: "wide" }, { id: "ok" }, { id: "tall" }], {
        "./wide.jpg": landscape,
        "./ok.jpg": square,
        "./tall.jpg": portrait,
      }),
    ).toThrow("Thing photos must be square (1:1): wide, tall");
  });
});

describe("formatIndex", () => {
  it("pads to two digits", () => {
    expect(formatIndex(1)).toBe("01");
    expect(formatIndex(23)).toBe("23");
  });

  it("leaves three digits alone", () => {
    expect(formatIndex(120)).toBe("120");
  });
});

describe("clampIndex", () => {
  it("keeps an index inside the list", () => {
    expect(clampIndex(2, 5)).toBe(2);
  });

  it("stops at both ends", () => {
    expect(clampIndex(-1, 5)).toBe(0);
    expect(clampIndex(5, 5)).toBe(4);
  });
});

describe("nearestIndex", () => {
  const offsets = [0, 400, 800];

  it("picks the slide closest to the scroll position", () => {
    expect(nearestIndex(offsets, 0)).toBe(0);
    expect(nearestIndex(offsets, 390)).toBe(1);
    expect(nearestIndex(offsets, 601)).toBe(2);
  });

  it("prefers the earlier slide on a tie", () => {
    expect(nearestIndex(offsets, 200)).toBe(0);
  });

  it("returns -1 without slides", () => {
    expect(nearestIndex([], 100)).toBe(-1);
  });
});

describe("thingIdFromHash", () => {
  const ids = new Set(["mac-mini", "hhkb"]);

  it("reads a known id from the fragment", () => {
    expect(thingIdFromHash("#mac-mini", ids)).toBe("mac-mini");
    expect(thingIdFromHash("hhkb", ids)).toBe("hhkb");
  });

  it("ignores fragments that name no thing", () => {
    expect(thingIdFromHash("", ids)).toBeUndefined();
    expect(thingIdFromHash("#main", ids)).toBeUndefined();
  });

  it("ignores a malformed escape instead of throwing", () => {
    expect(thingIdFromHash("#%E0%A4%A", ids)).toBeUndefined();
  });
});
