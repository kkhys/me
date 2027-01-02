/**
 * Client-side feed filtering. Shared shape with the API's note summaries;
 * kept DOM-free so it can be unit-tested on Node.
 */

export interface FilterableNote {
  body: string;
  createdAt: string;
  tag?: string | undefined;
}

/**
 * Filter notes by a free-text query. Whitespace-separated terms are ANDed;
 * each term matches case-insensitively against body, tag, or createdAt.
 */
export const filterNotes = <T extends FilterableNote>(notes: T[], query: string): T[] => {
  const terms = query.trim().toLowerCase().split(/\s+/u).filter(Boolean);
  if (terms.length === 0) {
    return notes;
  }

  return notes.filter((note) => {
    const haystack = `${note.body}\n${note.tag ?? ""}\n${note.createdAt}`.toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
};
