/** A note's text on one line, without the addresses a link card would show. */
export const noteExcerpt = (body: string | undefined): string =>
  (body ?? "")
    .replaceAll(/https?:\/\/\S+/gu, "")
    .replaceAll(/\s+/gu, " ")
    .trim();

/** Notes written by hand, without the entries the loader adds from feeds. */
export const ownNotes = <T extends { data: { isBot: boolean } }>(notes: readonly T[]): T[] =>
  notes.filter(({ data }) => !data.isBot);

/** The first `count` notes that have text left once their links are gone, each with that text. */
export const excerpts = <T extends { body?: string | undefined }>(
  notes: readonly T[],
  count: number,
): { note: T; text: string }[] =>
  notes
    .map((note) => ({ note, text: noteExcerpt(note.body) }))
    .filter(({ text }) => text !== "")
    .slice(0, count);
