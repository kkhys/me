import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { setupSearchDialog } from "../dialog-setup";
import type { SearchDialogApi } from "../dialog-setup";
import { stubbed } from "./stubbed";

// The tests run without a DOM, so the shell is wired to the few members it
// touches while it sets up, opens and closes.
class FakeElement extends EventTarget {
  public textContent = "";
  public value = "";
  public hidden = false;
  public focus = vi.fn<() => void>();
  public select = vi.fn<() => void>();
  public replaceChildren = vi.fn<() => void>();
}

type FakeDialog = FakeElement & {
  id: string;
  open: boolean;
  querySelector: () => FakeElement;
  showModal: () => void;
  close: () => void;
};

type KeyPress = Event & {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
};

const createDialog = (): FakeDialog => {
  const dialog = Object.assign(new FakeElement(), {
    id: "search-dialog",
    open: false,
    querySelector: () => new FakeElement(),
    showModal: () => {
      dialog.open = true;
    },
    close: () => {
      dialog.open = false;
    },
  });
  return dialog;
};

const press = (init: { key: string; metaKey?: boolean }): KeyPress => {
  const event = Object.assign(new Event("keydown", { cancelable: true }), {
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    ...init,
  });
  document.dispatchEvent(event);
  return event;
};

const setup = (onShortcutOpen?: () => void): { dialog: FakeDialog; api: SearchDialogApi } => {
  const dialog = createDialog();
  const api = setupSearchDialog(stubbed(dialog, HTMLDialogElement), {
    bundlePath: "/pagefind/",
    excerptLength: 30,
    pageSize: 10,
    debounceMs: 0,
    noun: "記事",
    renderResult: () => stubbed(new FakeElement(), Node),
    onShortcutOpen,
  });
  return { dialog, api };
};

describe("setupSearchDialog", () => {
  beforeEach(() => {
    for (const name of [
      "Node",
      "HTMLElement",
      "HTMLInputElement",
      "HTMLFormElement",
      "HTMLTemplateElement",
      "HTMLButtonElement",
      "HTMLDialogElement",
    ]) {
      vi.stubGlobal(name, FakeElement);
    }
    vi.stubGlobal("window", {});
    vi.stubGlobal("document", Object.assign(new EventTarget(), { querySelectorAll: () => [] }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reports a shortcut that opens the dialog, not the one that closes it", () => {
    const onShortcutOpen = vi.fn<() => void>();
    const { dialog } = setup(onShortcutOpen);

    expect(press({ key: "k", metaKey: true }).defaultPrevented).toBe(true);
    expect(dialog.open).toBe(true);
    expect(onShortcutOpen).toHaveBeenCalledOnce();

    press({ key: "k", metaKey: true });

    expect(dialog.open).toBe(false);
    expect(onShortcutOpen).toHaveBeenCalledOnce();
  });

  it("does not report an open by other means, or another key", () => {
    const onShortcutOpen = vi.fn<() => void>();
    const { dialog, api } = setup(onShortcutOpen);

    press({ key: "k" });

    expect(dialog.open).toBe(false);

    api.openDialog();

    expect(dialog.open).toBe(true);
    expect(onShortcutOpen).not.toHaveBeenCalled();
  });

  it("opens by shortcut without a callback", () => {
    const { dialog } = setup();

    press({ key: "k", metaKey: true });

    expect(dialog.open).toBe(true);
  });
});
