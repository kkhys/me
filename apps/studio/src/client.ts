/**
 * Studio frontend: compose form, image attachments, reply/quote selection,
 * feed rendering, and sync trigger. Bundled by Bun's HTML import.
 */

import { filterNotes } from "./note-filter";
import { countNoteChars, isNoteSummary, jsonField, toCreatedAt } from "./note-format";
import type { NoteSummary } from "./note-format";

const FEED_PAGE_SIZE = 20;
const SITE_URL = "https://kkhys.me/notes";

const getElement = <T extends HTMLElement>(id: string, type: new () => T): T => {
  const element = document.querySelector(`#${id}`);
  if (!element) {
    throw new Error(`Missing element: #${id}`);
  }
  if (!(element instanceof type)) {
    throw new TypeError(`#${id} is not a ${type.name}`);
  }
  return element;
};

const stringField = (data: unknown, key: string): string | undefined => {
  const value = jsonField(data, key);
  return typeof value === "string" ? value : undefined;
};

const form = getElement("compose", HTMLFormElement);
const bodyInput = getElement("body", HTMLTextAreaElement);
const counter = getElement("counter", HTMLSpanElement);
const createdAtInput = getElement("created-at", HTMLInputElement);
const tagInput = getElement("tag", HTMLInputElement);
const tagList = getElement("tag-list", HTMLDataListElement);
const isDraftInput = getElement("is-draft", HTMLInputElement);
const hideLinkCardInput = getElement("hide-link-card", HTMLInputElement);
const imagesInput = getElement("images", HTMLInputElement);
const previews = getElement("previews", HTMLDivElement);
const replyBanner = getElement("reply-banner", HTMLDivElement);
const replyLabel = getElement("reply-label", HTMLSpanElement);
const replyExcerpt = getElement("reply-excerpt", HTMLSpanElement);
const replyClear = getElement("reply-clear", HTMLButtonElement);
const postButton = getElement("post", HTMLButtonElement);
const message = getElement("message", HTMLParagraphElement);
const statusLabel = getElement("status", HTMLSpanElement);
const syncButton = getElement("sync", HTMLButtonElement);
const deployInput = getElement("deploy", HTMLInputElement);
const feed = getElement("feed", HTMLOListElement);
const loadMoreButton = getElement("load-more", HTMLButtonElement);
const searchInput = getElement("search", HTMLInputElement);

let notes: NoteSummary[] = [];
let attachedImages: { file: File; alt: string }[] = [];
let replyTarget: { type: "comment" | "quote"; note: NoteSummary } | null = null;
let feedLimit = FEED_PAGE_SIZE;

const showMessage = (text: string, isError = false): void => {
  message.textContent = text;
  message.classList.toggle("message--error", isError);
  message.hidden = false;
};

const updateCounter = (): void => {
  counter.textContent = String(countNoteChars(bodyInput.value));
};

const renderPreviews = (): void => {
  previews.replaceChildren(
    ...attachedImages.map((attachment, index) => {
      const item = document.createElement("figure");
      item.className = "compose__preview";

      const img = document.createElement("img");
      img.src = URL.createObjectURL(attachment.file);
      img.alt = attachment.file.name;
      img.addEventListener("load", () => {
        URL.revokeObjectURL(img.src);
      });

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "compose__preview-remove";
      remove.setAttribute("aria-label", `Remove image ${index + 1}`);
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        attachedImages = attachedImages.filter((_, i) => i !== index);
        renderPreviews();
      });

      const alt = document.createElement("input");
      alt.type = "text";
      alt.className = "compose__input compose__preview-alt";
      alt.placeholder = "Alt text";
      alt.value = attachment.alt;
      alt.setAttribute("aria-label", `Alt text for image ${index + 1}`);
      alt.addEventListener("input", () => {
        attachment.alt = alt.value;
      });

      item.append(img, remove, alt);
      return item;
    }),
  );
};

const addImages = (files: Iterable<File>): void => {
  for (const file of files) {
    if (file.type !== "image/jpeg" && file.type !== "image/png") {
      continue;
    }
    attachedImages.push({ file, alt: "" });
  }
  renderPreviews();
};

const setReplyTarget = (type: "comment" | "quote", note: NoteSummary): void => {
  replyTarget = { type, note };
  replyLabel.textContent = type === "comment" ? "Reply to" : "Quote";
  replyExcerpt.textContent = note.body.slice(0, 60) || note.dirName;
  replyBanner.hidden = false;
  bodyInput.focus();
};

const clearReplyTarget = (): void => {
  replyTarget = null;
  replyBanner.hidden = true;
};

const renderTagList = (): void => {
  const tags = [
    ...new Set(notes.flatMap(({ tag }) => (tag !== undefined && tag !== "" ? [tag] : []))),
  ];
  tagList.replaceChildren(
    ...tags.toSorted().map((tag) => {
      const option = document.createElement("option");
      option.value = tag;
      return option;
    }),
  );
};

const renderFeedItem = (note: NoteSummary): HTMLLIElement => {
  const item = document.createElement("li");
  item.className = "feed__item";

  const meta = document.createElement("div");
  meta.className = "feed__meta";

  const time = document.createElement("time");
  time.textContent = note.createdAt;

  if (note.isDraft) {
    meta.append(time);
  } else {
    // Drafts are filtered out in production, so only published notes get a link
    const permalink = document.createElement("a");
    permalink.className = "feed__permalink";
    permalink.href = `${SITE_URL}/posts/${note.id}`;
    permalink.target = "_blank";
    permalink.rel = "noopener";
    permalink.append(time);
    meta.append(permalink);
  }

  if (note.tag !== undefined && note.tag !== "") {
    const tag = document.createElement("span");
    tag.className = "chip";
    tag.textContent = `#${note.tag}`;
    meta.append(tag);
  }
  if (note.isDraft) {
    const draft = document.createElement("span");
    draft.className = "chip chip--draft";
    draft.textContent = "draft";
    meta.append(draft);
  }
  if (note.comment !== undefined && note.comment !== "") {
    const reply = document.createElement("span");
    reply.className = "chip";
    reply.textContent = "reply";
    meta.append(reply);
  }
  if (note.quote !== undefined && note.quote !== "") {
    const quote = document.createElement("span");
    quote.className = "chip";
    quote.textContent = "quote";
    meta.append(quote);
  }

  const body = document.createElement("p");
  body.className = "feed__body";
  body.textContent = note.body;

  item.append(meta, body);

  if (note.images.length > 0) {
    const gallery = document.createElement("div");
    gallery.className = "feed__images";
    for (const image of note.images) {
      const img = document.createElement("img");
      img.src = `/api/images/${note.dirName}/${image}`;
      img.alt = "";
      img.loading = "lazy";
      gallery.append(img);
    }
    item.append(gallery);
  }

  const actions = document.createElement("div");
  actions.className = "feed__actions";
  for (const [label, type] of [
    ["Reply", "comment"],
    ["Quote", "quote"],
  ] as const) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn--ghost btn--size-sm";
    button.textContent = label;
    button.addEventListener("click", () => {
      setReplyTarget(type, note);
    });
    actions.append(button);
  }
  item.append(actions);

  return item;
};

const renderFeed = (): void => {
  const visible = filterNotes(notes, searchInput.value);
  feed.replaceChildren(...visible.slice(0, feedLimit).map((note) => renderFeedItem(note)));
  loadMoreButton.hidden = visible.length <= feedLimit;
};

const refreshNotes = async (): Promise<void> => {
  const response = await fetch("/api/notes");
  const list = jsonField(await response.json(), "notes");
  if (!Array.isArray(list) || !list.every((note) => isNoteSummary(note))) {
    throw new Error("Unexpected response from /api/notes");
  }
  notes = list;
  renderFeed();
  renderTagList();
};

const refreshStatus = async (): Promise<void> => {
  const response = await fetch("/api/status");
  const count = jsonField(await response.json(), "changes");
  const changes = typeof count === "number" ? count : 0;
  statusLabel.textContent = changes === 0 ? "clean" : `${changes} unsynced`;
  statusLabel.classList.toggle("header__status--dirty", changes > 0);
};

const postNote = async (): Promise<void> => {
  message.hidden = true;
  postButton.disabled = true;

  try {
    const formData = new FormData();
    formData.set("body", bodyInput.value);

    const createdAt = toCreatedAt(createdAtInput.value);
    if (createdAt !== undefined) {
      formData.set("createdAt", createdAt);
    }
    if (tagInput.value.trim()) {
      formData.set("tag", tagInput.value.trim());
    }
    if (replyTarget) {
      formData.set(replyTarget.type, replyTarget.note.id);
    }
    if (isDraftInput.checked) {
      formData.set("isDraft", "true");
    }
    if (hideLinkCardInput.checked) {
      formData.set("hideLinkCard", "true");
    }
    for (const { file, alt } of attachedImages) {
      formData.append("images", file);
      formData.append("imageAlts", alt.trim());
    }

    const response = await fetch("/api/notes", { method: "POST", body: formData });
    const data: unknown = await response.json();

    if (!response.ok) {
      showMessage(stringField(data, "error") ?? `Failed to post (${response.status})`, true);
      return;
    }

    form.reset();
    attachedImages = [];
    renderPreviews();
    clearReplyTarget();
    updateCounter();
    const note = jsonField(data, "note");
    showMessage(`Posted: ${isNoteSummary(note) ? note.dirName : ""}`);
    await Promise.all([refreshNotes(), refreshStatus()]);
  } catch (error) {
    showMessage(error instanceof Error ? error.message : String(error), true);
  } finally {
    postButton.disabled = false;
  }
};

const syncNotes = async (): Promise<void> => {
  message.hidden = true;
  syncButton.disabled = true;
  // A deploy builds the whole site before it answers.
  if (deployInput.checked) {
    showMessage("Syncing and deploying…", false);
  }

  try {
    const response = await fetch("/api/sync", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ deploy: deployInput.checked }),
    });
    const data: unknown = await response.json();
    showMessage(
      stringField(data, "message") ?? stringField(data, "error") ?? "Sync failed",
      !response.ok,
    );
    await refreshStatus();
  } catch (error) {
    showMessage(error instanceof Error ? error.message : String(error), true);
  } finally {
    syncButton.disabled = false;
  }
};

form.addEventListener("submit", (event) => {
  event.preventDefault();
  void postNote();
});

syncButton.addEventListener("click", () => {
  void syncNotes();
});

bodyInput.addEventListener("input", updateCounter);

bodyInput.addEventListener("paste", (event) => {
  const files = event.clipboardData?.files;
  if (files && files.length > 0) {
    event.preventDefault();
    addImages(files);
  }
});

form.addEventListener("dragover", (event) => {
  event.preventDefault();
});
form.addEventListener("drop", (event) => {
  event.preventDefault();
  if (event.dataTransfer?.files) {
    addImages(event.dataTransfer.files);
  }
});

imagesInput.addEventListener("change", () => {
  if (imagesInput.files) {
    addImages(imagesInput.files);
  }
  imagesInput.value = "";
});

replyClear.addEventListener("click", clearReplyTarget);

loadMoreButton.addEventListener("click", () => {
  feedLimit += FEED_PAGE_SIZE;
  renderFeed();
});

searchInput.addEventListener("input", () => {
  feedLimit = FEED_PAGE_SIZE;
  renderFeed();
});

updateCounter();
void refreshNotes();
void refreshStatus();
