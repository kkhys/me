declare global {
  var umami: { track: (event: string, data?: Record<string, string | number>) => void } | undefined;
}

// The search button reports its own opens through `data-umami-event`; an
// open by ⌘K / Ctrl+K has no element to carry the attribute.
export const trackShortcutOpen = (): void => {
  globalThis.umami?.track("search-open", { via: "shortcut" });
};
