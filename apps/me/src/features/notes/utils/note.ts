import type { CollectionEntry } from "astro:content";
import { getCollection } from "astro:content";
import { NODE_ENV } from "astro:env/client";

type Note = CollectionEntry<"notes">;

export interface NoteWithComments {
  note: Note;
  comments: NoteWithComments[];
}

interface MainNoteWithComments {
  main: Note;
  comments: NoteWithComments[];
}

const sortByDate = (notes: Note[], order: "desc" | "asc" = "desc"): Note[] =>
  [...notes].toSorted((a, b) => {
    const dateA = new Date(a.data.createdAt).getTime();
    const dateB = new Date(b.data.createdAt).getTime();
    return order === "desc" ? dateB - dateA : dateA - dateB;
  });

export const getPublishedNotes = async (): Promise<Note[]> => {
  const notes = await getCollection("notes");
  const isDev = NODE_ENV === "development";

  const filtered = notes.filter(
    ({ data, body }) => (isDev || !data.isDraft) && body !== undefined && body !== "",
  );

  return sortByDate(filtered, "desc");
};

export const getMainNotes = async (): Promise<Note[]> => {
  const notes = await getPublishedNotes();
  return notes.filter(({ data }) => data.comment === undefined);
};

const buildCommentMap = (notes: Note[]): Map<string, Note[]> => {
  const commentMap = new Map<string, Note[]>();

  for (const note of notes) {
    if (note.data.comment !== undefined) {
      const existing = commentMap.get(note.data.comment) ?? [];
      commentMap.set(note.data.comment, [...existing, note]);
    }
  }

  for (const [id, comments] of commentMap.entries()) {
    commentMap.set(id, sortByDate(comments, "asc"));
  }

  return commentMap;
};

const buildNestedComments = (
  noteId: string,
  commentMap: Map<string, Note[]>,
): NoteWithComments[] => {
  const directComments = commentMap.get(noteId) ?? [];

  return directComments.map((comment) => ({
    note: comment,
    comments: buildNestedComments(comment.data.id, commentMap),
  }));
};

const attachComments = (
  mainNotes: Note[],
  commentMap: Map<string, Note[]>,
): MainNoteWithComments[] =>
  mainNotes.map((mainNote) => ({
    main: mainNote,
    comments: buildNestedComments(mainNote.data.id, commentMap),
  }));

export const getCommentsByNoteId = async (noteId: string): Promise<NoteWithComments[]> => {
  const allNotes = await getPublishedNotes();
  const commentMap = buildCommentMap(allNotes);
  return buildNestedComments(noteId, commentMap);
};

export const getNotesWithCommentsAndPinned = async (): Promise<{
  pinned: MainNoteWithComments[];
  notes: MainNoteWithComments[];
}> => {
  const allNotes = await getPublishedNotes();
  const mainNotes = allNotes.filter(({ data }) => data.comment === undefined);
  const commentMap = buildCommentMap(allNotes);

  const pinnedNotes = mainNotes.filter(({ data }) => data.isPinned);
  const unpinnedNotes = mainNotes.filter(({ data }) => !data.isPinned);

  return {
    pinned: attachComments(pinnedNotes, commentMap),
    notes: attachComments(unpinnedNotes, commentMap),
  };
};

export const getNotesByTag = async (tag: string): Promise<MainNoteWithComments[]> => {
  const allNotes = await getPublishedNotes();
  const mainNotes = allNotes.filter(({ data }) => data.comment === undefined);
  const taggedMainNotes = mainNotes.filter(({ data }) => data.tag === tag);
  const commentMap = buildCommentMap(allNotes);
  return attachComments(taggedMainNotes, commentMap);
};

export const getAllTags = async (): Promise<string[]> => {
  const mainNotes = await getMainNotes();
  const tags = mainNotes.map(({ data }) => data.tag).filter((tag) => tag !== undefined);
  return [...new Set(tags)].toSorted();
};

export const getQuotedNote = async (quoteId: string): Promise<Note | undefined> => {
  const allNotes = await getPublishedNotes();
  return allNotes.find(({ data }) => data.id === quoteId);
};

/**
 * Whether another post of the thread is rendered after this reply and its own
 * replies: a later sibling, or anything that follows the parent.
 */
export const isFollowedInThread = (
  index: number,
  siblingCount: number,
  parentIsFollowed: boolean,
): boolean => parentIsFollowed || index < siblingCount - 1;

export const countTotalComments = (comments: NoteWithComments[]): number =>
  comments.reduce((total, { comments: children }) => total + 1 + countTotalComments(children), 0);
