/**
 * Feature flags. The mode is an argument because astro.config.ts reads the
 * flags too, and `import.meta.env` does not exist there.
 *
 * A flag set to `isDev` keeps its feature out of every build. To release the
 * feature, delete the flag together with its checks.
 */
export const getFeatures = (isDev: boolean): { things: boolean; english: boolean } => ({
  // The /things page (route injected in astro.config.ts) and its llms.txt link.
  things: isDev,
  english: isDev,
});
