import type { KnipConfig } from "knip";

// knip has no reader for plain CSS. Each `@import` becomes an import, so a
// stylesheet leads knip to the packages and the files it loads
const importsOfCss = (text: string): string =>
  [...text.matchAll(/@import\s+(?:url\()?["'](?<specifier>[^"']+)["']/gu)]
    .flatMap(({ groups }) =>
      groups?.specifier === undefined ? [] : [`import "${groups.specifier}";`],
    )
    .join("\n");

const config: KnipConfig = {
  // The content submodules keep their own scripts, and the fixture posts are
  // read by a glob. Where no content is checked out (CI, a fresh worktree)
  // knip hints that the first pattern matches nothing: keep it, a checkout
  // with content has 189 files under it
  ignore: ["**/*-content/**", "**/__fixtures__/content/**"],
  // A system program, not a package
  ignoreBinaries: ["ffmpeg"],
  compilers: { css: importsOfCss },
  workspaces: {
    "apps/me": {
      // `astro.config.ts` names both by a path: the page behind the `things`
      // flag, and the image tree the `#art-images` alias picks for fixtures
      entry: ["src/pages/_things.astro", "src/features/art/lib/images/fixtures.ts"],
      // `scripts/deploy.ts` runs it as a program, through `pnpm exec`
      ignoreDependencies: ["wrangler"],
    },
    "apps/studio": {
      // The page the server imports; it loads `client.ts` and the styles
      entry: ["src/index.html"],
    },
    "apps/trends": {
      // `astro.config.ts` keeps it out of the bundle by name; the code reaches
      // it through `@kkhys/og`
      ignoreDependencies: ["satori"],
    },
    // In both packages the devDependency pins the `astro` peer to the
    // catalog's version. Nothing imports it: the components run under the
    // app's Astro
    "packages/analytics": { ignoreDependencies: ["astro"] },
    "packages/seo": { ignoreDependencies: ["astro"] },
  },
};

export default config;
