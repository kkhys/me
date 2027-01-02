/** Indexes an eager `import.meta.glob` of icon files by file name, without the extension. */
export const byFileName = <T>(modules: Readonly<Record<string, { default: T }>>): Map<string, T> =>
  new Map(
    Object.entries(modules).map(([path, module]) => [
      path.slice(path.lastIndexOf("/") + 1, path.lastIndexOf(".")),
      module.default,
    ]),
  );

/**
 * The tool's own icon when it names one, its category's glyph otherwise.
 * Throws for a name that matches no file, so a typo stops the build instead
 * of quietly showing the glyph.
 */
export const pickIcon = <T>(
  { name, icon, category }: { name: string; icon?: string | undefined; category: string },
  icons: ReadonlyMap<string, T>,
  glyphs: ReadonlyMap<string, T>,
): T => {
  const found = icon === undefined ? glyphs.get(category) : icons.get(icon);
  if (found === undefined) {
    throw new Error(
      icon === undefined
        ? `Tool category without a glyph (icons/category/${category}.svg): ${name}`
        : `Tool with an unknown icon (icons/app/${icon}.png or icons/brand/${icon}.svg): ${name}`,
    );
  }
  return found;
};
