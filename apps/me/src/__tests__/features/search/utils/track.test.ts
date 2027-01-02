import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { trackShortcutOpen } from "#/features/search/utils/track";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("trackShortcutOpen", () => {
  it("reports the open under the button's event name, marked as a shortcut", () => {
    const track = vi.fn<NonNullable<Window["umami"]>["track"]>();
    vi.stubGlobal("window", { umami: { track } });
    trackShortcutOpen();

    expect(track).toHaveBeenCalledExactlyOnceWith("search-open", { via: "shortcut" });
  });

  it("does nothing when the tracker is absent (dev server, blocked script)", () => {
    vi.stubGlobal("window", {});

    expect(trackShortcutOpen).not.toThrow();
  });
});
