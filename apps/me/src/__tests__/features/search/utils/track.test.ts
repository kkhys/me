import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { trackShortcutOpen } from "#/features/search/utils/track";

describe("trackShortcutOpen", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reports the open under the button's event name, marked as a shortcut", () => {
    const track = vi.fn<NonNullable<typeof umami>["track"]>();
    vi.stubGlobal("umami", { track });
    trackShortcutOpen();

    expect(track).toHaveBeenCalledExactlyOnceWith("search-open", { via: "shortcut" });
  });

  it("does nothing when the tracker is absent (dev server, blocked script)", () => {
    expect(trackShortcutOpen).not.toThrow();
  });
});
