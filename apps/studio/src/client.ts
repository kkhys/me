/**
 * Studio frontend: compose form, image attachments, reply/quote selection,
 * feed rendering, and sync trigger. Bundled by Bun's HTML import.
 */

import { filterNotes } from "./note-filter";
import {
  countNoteChars,
  MAX_BODY_LENGTH,
  MAX_IMAGES,
  type NoteSummary,
  toCreatedAt,
} from "./note-format";

const FEED_PAGE_SIZE = 20;
const SITE_URL = "https://kkhys.me/notes";

const $ = <T extends HTMLElement>(id: string): T => {
  const element = document.querySelector<T>(`#${id}`);
  if (!element) throw new Error(`Missing element: #${id}`);
  return element;
};

const form = $<HTMLFormElement>("compose");
const bodyInput = $<HTMLTextAreaElement>("body");
const counter = $<HTMLSpanElement>("counter");
const createdAtInput = $<HTMLInputElement>("created-at");
const tagInput = $<HTMLInputElement>("tag");
const tagList = $<HTMLDataListElement>("tag-list");
const isDraftInput = $<HTMLInputElement>("is-draft");
const hideLinkCardInput = $<HTMLInputElement>("hide-link-card");
const imagesInput = $<HTMLInputElement>("images");
const previews = $<HTMLDivElement>("previews");
const replyBanner = $<HTMLDivElement>("reply-banner");
const replyLabel = $<HTMLSpanElement>("reply-label");
const replyExcerpt = $<HTMLSpanElement>("reply-excerpt");
const replyClear = $<HTMLButtonElement>("reply-clear");
const postButton = $<HTMLButtonElement>("post");
const message = $<HTMLParagraphElement>("message");
const statusLabel = $<HTMLSpanElement>("status");
const syncButton = $<HTMLButtonElement>("sync");
const deployInput = $<HTMLInputElement>("deploy");
const feed = $<HTMLOListElement>("feed");
const loadMoreButton = $<HTMLButtonElement>("load-more");
const searchInput = $<HTMLInputElement>("search");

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
  // Count rendered text, not raw markdown, so the counter agrees with the
  // server-side limit (remark-word-limit semantics).
  const count = countNoteChars(bodyInput.value);
  counter.textContent = `${count} / ${MAX_BODY_LENGTH}`;
  counter.classList.toggle("compose__counter--over", count > MAX_BODY_LENGTH);
};

const renderPreviews = (): void => {
  previews.replaceChildren();
  attachedImages.forEach((attachment, index) => {
    const item = document.createElement("figure");
    item.className = "compose__preview";

    const img = document.createElement("img");
    img.src = URL.createObjectURL(attachment.file);
    img.alt = attachment.file.name;
    img.addEventListener("load", () => URL.revokeObjectURL(img.src));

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
    previews.append(item);
  });
};

const addImages = (files: Iterable<File>): void => {
  for (const file of files) {
    if (file.type !== "image/jpeg" && file.type !== "image/png") continue;
    if (attachedImages.length >= MAX_IMAGES) {
      showMessage(`Up to ${MAX_IMAGES} images per note`, true);
      break;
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
  const tags = [...new Set(notes.map((note) => note.tag).filter(Boolean))] as string[];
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

  if (note.tag) {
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
  if (note.comment) {
    const reply = document.createElement("span");
    reply.className = "chip";
    reply.textContent = "reply";
    meta.append(reply);
  }
  if (note.quote) {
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
    button.addEventListener("click", () => setReplyTarget(type, note));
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
  const data = (await response.json()) as { notes: NoteSummary[] };
  notes = data.notes;
  renderFeed();
  renderTagList();
};

const refreshStatus = async (): Promise<void> => {
  const response = await fetch("/api/status");
  const data = (await response.json()) as { changes?: number };
  const changes = data.changes ?? 0;
  statusLabel.textContent = changes === 0 ? "clean" : `${changes} unsynced`;
  statusLabel.classList.toggle("header__status--dirty", changes > 0);
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.hidden = true;
  postButton.disabled = true;

  try {
    const formData = new FormData();
    formData.set("body", bodyInput.value);

    const createdAt = toCreatedAt(createdAtInput.value);
    if (createdAt) formData.set("createdAt", createdAt);
    if (tagInput.value.trim()) formData.set("tag", tagInput.value.trim());
    if (replyTarget) formData.set(replyTarget.type, replyTarget.note.id);
    if (isDraftInput.checked) formData.set("isDraft", "true");
    if (hideLinkCardInput.checked) formData.set("hideLinkCard", "true");
    for (const { file, alt } of attachedImages) {
      formData.append("images", file);
      formData.append("imageAlts", alt.trim());
    }

    const response = await fetch("/api/notes", { method: "POST", body: formData });
    const data = (await response.json()) as { note?: NoteSummary; error?: string };

    if (!response.ok) {
      showMessage(data.error ?? `Failed to post (${response.status})`, true);
      return;
    }

    form.reset();
    attachedImages = [];
    renderPreviews();
    clearReplyTarget();
    updateCounter();
    showMessage(`Posted: ${data.note?.dirName ?? ""}`);
    await Promise.all([refreshNotes(), refreshStatus()]);
  } catch (error) {
    showMessage(error instanceof Error ? error.message : String(error), true);
  } finally {
    postButton.disabled = false;
  }
});

syncButton.addEventListener("click", async () => {
  message.hidden = true;
  syncButton.disabled = true;
  // A deploy builds the whole site before it answers.
  if (deployInput.checked) showMessage("Syncing and deploying…", false);

  try {
    const response = await fetch("/api/sync", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ deploy: deployInput.checked }),
    });
    const data = (await response.json()) as { message?: string; error?: string };
    showMessage(data.message ?? data.error ?? "Sync failed", !response.ok);
    await refreshStatus();
  } catch (error) {
    showMessage(error instanceof Error ? error.message : String(error), true);
  } finally {
    syncButton.disabled = false;
  }
});

bodyInput.addEventListener("input", updateCounter);

bodyInput.addEventListener("paste", (event) => {
  const files = event.clipboardData?.files;
  if (files && files.length > 0) {
    event.preventDefault();
    addImages(files);
  }
});

form.addEventListener("dragover", (event) => event.preventDefault());
form.addEventListener("drop", (event) => {
  event.preventDefault();
  if (event.dataTransfer?.files) addImages(event.dataTransfer.files);
});

imagesInput.addEventListener("change", () => {
  if (imagesInput.files) addImages(imagesInput.files);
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
