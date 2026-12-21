import { describe, expect, it } from "vitest";
import {
  assertSquarePhotos,
  clampIndex,
  countByCategory,
  formatIndex,
  nearestIndex,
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

describe("assertSquarePhotos", () => {
  it("passes when every photo is 1:1", () => {
    expect(() =>
      assertSquarePhotos([{ id: "a", image: { width: 2000, height: 2000 } }]),
    ).not.toThrow();
    expect(() => assertSquarePhotos([])).not.toThrow();
  });

  it("throws and names the things with a landscape or portrait photo, in list order", () => {
    expect(() =>
      assertSquarePhotos([
        { id: "landscape", image: { width: 2000, height: 1333 } },
        { id: "square", image: { width: 1333, height: 1333 } },
        { id: "portrait", image: { width: 1333, height: 2000 } },
      ]),
    ).toThrow("Thing images must be square (1:1): landscape, portrait");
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
