/** A note's text on one line, without the addresses a link card would show. */
export const noteExcerpt = (body: string | undefined): string =>
  (body ?? "")
    .replaceAll(/https?:\/\/\S+/gu, "")
    .replaceAll(/\s+/gu, " ")
    .trim();

interface NoteLike {
  body?: string | undefined;
  data: { isBot: boolean; comment?: string | undefined };
}

/** Notes written by hand that start a thread: no bot entries, no replies. */
export const ownNotes = <T extends NoteLike>(notes: readonly T[]): T[] =>
  notes.filter(({ data }) => !data.isBot && !data.comment);

/** The newest notes that have text left to show once their links are gone. */
export const pickNotes = <T extends NoteLike>(notes: readonly T[], count: number): T[] =>
  ownNotes(notes)
    .filter(({ body }) => noteExcerpt(body) !== "")
    .slice(0, count);
