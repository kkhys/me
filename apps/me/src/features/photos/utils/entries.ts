export interface PhotoEntry<TImage> {
  src: TImage;
  date: string;
  fileNumber: string;
  number: number;
}

export interface PhotoMonth<TImage> {
  /** `YYYY-MM`: the month's URL segment under /photos. */
  key: string;
  entries: PhotoEntry<TImage>[];
}

const MONTH_KEY_LENGTH = 7;

export const monthKey = (date: string): string => date.slice(0, MONTH_KEY_LENGTH);

const ENTRY_PATH_PATTERN = /\/(?<date>\d{4}-\d{2}-\d{2})\/(?<fileNumber>\d+)\.jpg$/u;

/**
 * Turn glob-loaded photos into entries ordered newest first, with
 * 1-based numbers assigned in chronological order (date, then file number)
 * so a photo keeps its number as new ones are added.
 */
export const buildEntries = <TImage>(
  modules: Record<string, { default: TImage }>,
): PhotoEntry<TImage>[] =>
  Object.entries(modules)
    .map(([path, mod]) => {
      const groups = ENTRY_PATH_PATTERN.exec(path)?.groups;
      if (groups?.date === undefined || groups.fileNumber === undefined) {
        return null;
      }
      return { src: mod.default, date: groups.date, fileNumber: groups.fileNumber };
    })
    .filter((entry) => entry !== null)
    // Compare the file number numerically: "10" sorts before "2" as text.
    .toSorted((a, b) => a.date.localeCompare(b.date) || Number(a.fileNumber) - Number(b.fileNumber))
    .map((entry, i) => ({
      src: entry.src,
      date: entry.date,
      fileNumber: entry.fileNumber,
      number: i + 1,
    }))
    .toReversed();

/** Split entries into months, keeping their order (newest first). */
export const groupByMonth = <TImage>(entries: PhotoEntry<TImage>[]): PhotoMonth<TImage>[] =>
  [...Map.groupBy(entries, ({ date }) => monthKey(date))].map(([key, monthEntries]) => ({
    key,
    entries: monthEntries,
  }));
