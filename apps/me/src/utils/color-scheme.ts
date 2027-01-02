/**
 * The reader's choice of colour scheme. It lives in `localStorage` and is
 * written to `<meta name="color-scheme">`; the stylesheet follows the meta
 * (`global.css`), so a page whose script never runs follows the system.
 */
export const COLOR_SCHEME_KEY = "color-scheme";

const COLOR_SCHEME_EVENT = "color-scheme-change";

type ColorSchemeChoice = "auto" | "light" | "dark";

const META_SELECTOR = 'meta[name="color-scheme"]';

/** A stored value, or a meta's content, as a choice: anything unknown is `auto`. */
export const toChoice = (value: string | null | undefined): ColorSchemeChoice =>
  value === "light" || value === "dark" ? value : "auto";

/**
 * Inlined in `<head>` right after the meta, so the stored choice is in effect
 * before the first paint. A blocked `localStorage` throws: the page then
 * follows the system.
 */
export const colorSchemeBootScript = `try{const s=localStorage.getItem(${JSON.stringify(COLOR_SCHEME_KEY)});if(s==="light"||s==="dark")document.querySelector(${JSON.stringify(META_SELECTOR)}).content=s}catch{}`;

const findMeta = (): HTMLMetaElement | null =>
  document.querySelector<HTMLMetaElement>(META_SELECTOR);

/** The choice in effect on this page. */
export const currentChoice = (): ColorSchemeChoice => toChoice(findMeta()?.content);

/** The stored choice; the one in effect where storage cannot be read. */
export const readChoice = (): ColorSchemeChoice => {
  try {
    return toChoice(localStorage.getItem(COLOR_SCHEME_KEY));
  } catch {
    return currentChoice();
  }
};

export const applyChoice = (choice: ColorSchemeChoice): void => {
  const meta = findMeta();
  if (meta !== null) {
    meta.content = choice === "auto" ? "light dark" : choice;
  }
  document.dispatchEvent(new Event(COLOR_SCHEME_EVENT));
};

/** Where storage is blocked the choice still holds for this page. */
export const storeChoice = (choice: ColorSchemeChoice): void => {
  try {
    if (choice === "auto") {
      localStorage.removeItem(COLOR_SCHEME_KEY);
    } else {
      localStorage.setItem(COLOR_SCHEME_KEY, choice);
    }
  } catch {
    // Nothing to undo: the choice is already in effect.
  }
};

/**
 * Calls `listener` whenever the scheme in effect may have changed: the reader
 * chose, or the system's scheme turned. For script that reads a token's value
 * (a colour handed to a shader), which no stylesheet re-resolves for it.
 */
export const onColorSchemeChange = (listener: () => void): void => {
  document.addEventListener(COLOR_SCHEME_EVENT, listener);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", listener);
};

/** The radius of the circle around a point that covers the whole viewport. */
export const revealRadius = (
  point: { x: number; y: number },
  viewport: { width: number; height: number },
): number =>
  Math.hypot(
    Math.max(point.x, viewport.width - point.x),
    Math.max(point.y, viewport.height - point.y),
  );
