import type { SewingSection } from "#/features/blog/config/sewing";

export const groupSewingEntries = <T extends { id: string }>(
  entries: readonly T[],
  sections: readonly SewingSection[],
): { title: string; entries: T[] }[] => {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const listed = new Set(sections.flatMap(({ ids }) => ids));

  return [
    ...sections.map(({ title, ids }) => ({
      title,
      entries: ids.flatMap((id) => byId.get(id) ?? []),
    })),
    { title: "そのほか", entries: entries.filter(({ id }) => !listed.has(id)) },
  ].filter((section) => section.entries.length > 0);
};
