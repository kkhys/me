/**
 * The reader's choice of colour scheme. It lives in `localStorage` and is
 * written to `<meta name="color-scheme">`; the stylesheet follows the meta
 * (`global.css`), so a page whose script never runs follows the system.
 */
export const COLOR_SCHEME_KEY = "color-scheme";

/** Fired on `document` after the scheme in effect may have changed. */
export const COLOR_SCHEME_EVENT = "color-scheme-change";

export const colorSchemeChoices = ["auto", "light", "dark"] as const;

export type ColorSchemeChoice = (typeof colorSchemeChoices)[number];

const META_SELECTOR = 'meta[name="color-scheme"]';

/** A stored value, or a meta's content, as a choice: anything unknown is `auto`. */
export const toChoice = (value: string | null | undefined): ColorSchemeChoice =>
  value === "light" || value === "dark" ? value : "auto";

export const toMetaContent = (choice: ColorSchemeChoice): string =>
  choice === "auto" ? "light dark" : choice;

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
    meta.content = toMetaContent(choice);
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

/** For what a token cannot carry (a number handed to a shader). */
export const isDarkScheme = (): boolean => {
  const choice = currentChoice();
  return choice === "auto" ? matchMedia("(prefers-color-scheme: dark)").matches : choice === "dark";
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
