import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { setupSearchDialog } from "../dialog-setup";

// The tests run without a DOM, so the shell is wired to the few members it
// touches while it sets up, opens and closes.
class FakeElement extends EventTarget {
  textContent = "";
  value = "";
  hidden = false;
  focus() {}
  select() {}
  replaceChildren() {}
}

// The DOM classes are stubbed with FakeElement (see `beforeEach`), so a fake
// passes the same `instanceof` the shell runs and narrows to the real type.
const stubbed = <T>(fake: FakeElement, type: new () => T): T => {
  if (!(fake instanceof type)) throw new TypeError(`${type.name} is not stubbed with FakeElement`);
  return fake;
};

const createDialog = () => {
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

const press = (init: { key: string; metaKey?: boolean }) => {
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

const setup = (onShortcutOpen?: () => void) => {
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
    expect(onShortcutOpen).toHaveBeenCalledTimes(1);

    press({ key: "k", metaKey: true });
    expect(dialog.open).toBe(false);
    expect(onShortcutOpen).toHaveBeenCalledTimes(1);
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
