/**
 * CI builds run without the private notes-content submodule, so a fixture tree
 * laid out like it (`notes/`, `data/`) stands in whenever USE_FIXTURE_DATA is
 * set. Relative to the app root, the cwd of astro and of the scripts.
 */
export const resolveNoteContentBase = (useFixtures: boolean): string =>
  useFixtures ? "./src/__fixtures__/notes/content" : "./notes-content";
