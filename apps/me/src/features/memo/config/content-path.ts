/**
 * CI builds run without the private memo-content submodule, so a fixture tree
 * laid out like it (`memo/`, `data/`) stands in whenever USE_FIXTURE_DATA is
 * set. Relative to the app root, the cwd of astro and of the scripts.
 */
export const resolveMemoContentBase = (useFixtures: boolean): string =>
  useFixtures ? "./src/__fixtures__/memo/content" : "./memo-content";
