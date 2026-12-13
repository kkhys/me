import { searchConfig } from "#/features/notes/config/search";

const { metaKeys, filter } = searchConfig;

// `data-pagefind-meta` attribute values for the thread post. Pagefind parses
// an inline `key:value` capture up to the end of the attribute, so it must
// come last and each element can carry only one. Meta captures may sit
// outside `data-pagefind-body`.

export const buildAuthorMeta = (): string => metaKeys.author;

/** The text of the element, as the date a search result shows. */
export const buildDateTextMeta = (): string => metaKeys.date;

/** The machine-readable attribute of a `<time>`. */
export const buildDatetimeMeta = (): string => `${metaKeys.datetime}[datetime]`;

/** The visible date and the machine-readable attribute of the same `<time>`. */
export const buildDateMeta = (): string => `${buildDateTextMeta()}, ${buildDatetimeMeta()}`;

// The avatar is inlined as a resolved URL rather than captured off the <img>
// with `[src]`: the shared Avatar component's `src` is the 1x rendition, and
// the 2x the dialog wants exists only in its `srcset`.
export const buildAvatarMeta = (src: string): string => `${metaKeys.avatar}:${src}`;

/** `data-pagefind-filter` value of a note page's body element. */
export const buildKindFilter = (): string => `${filter.key}:${filter.value}`;
