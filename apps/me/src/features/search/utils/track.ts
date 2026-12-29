declare global {
  interface Window {
    umami?: { track: (event: string, data?: Record<string, string | number>) => void };
  }
}

// The search button reports its own opens through `data-umami-event`; an
// open by ⌘K / Ctrl+K has no element to carry the attribute.
export const trackShortcutOpen = () => {
  window.umami?.track("search-open", { via: "shortcut" });
};
