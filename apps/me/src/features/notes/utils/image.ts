import type { ImageMetadata } from "astro";

export interface NoteImage {
  /** File name inside the note directory, e.g. `01.jpg`; matches `images[].file` in the frontmatter. */
  file: string;
  src: ImageMetadata;
}

const imageModules = import.meta.glob<{ default: ImageMetadata }>(
  "../../../../notes-content/notes/**/*.{jpg,png}",
  { eager: true },
);

const imageMap = new Map<string, ImageMetadata>(
  Object.entries(imageModules)
    .map(([path, module]) => {
      const match = /\/notes\/(.+)$/u.exec(path);
      if (!match) {
        return null;
      }
      const key = match[1];
      return [key, module.default] as const;
    })
    .filter((entry): entry is readonly [string, ImageMetadata] => entry !== null),
);

export const getImagesForNote = (noteId: string): NoteImage[] => {
  const dirName = noteId.replace(/\/index\.md$/u, "");
  const prefix = `${dirName}/`;

  return Array.from(imageMap.entries())
    .filter(([key]) => key.startsWith(prefix))
    .toSorted(([a], [b]) => a.localeCompare(b))
    .map(([key, src]) => ({ file: key.slice(prefix.length), src }));
};
