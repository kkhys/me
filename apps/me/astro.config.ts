import { fileURLToPath } from "node:url";
import { unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import type { AstroIntegration } from "astro";
import { installRemoteImageFetch } from "@kkhys/ui/remote-image-store";
import { defineConfig, envField } from "astro/config";
import expressiveCode from "astro-expressive-code";
import pagefind from "astro-pagefind";
import { getFeatures } from "./src/config/feature";
import { defaultLocale, locales, localizePath, t } from "./src/config/i18n";
import { useFixtureData } from "./src/features/art/config/content-path";
import { isLaterBlogIndexPage } from "./src/features/blog/utils/routes";
import { isLaterFeedPage } from "./src/features/notes/utils/routes";
import { verifyPagefindIndex } from "./src/features/search/verify-index";
import { imageAssetsPrefix, imagesOnR2 } from "./src/lib/image-host";
import { ogGradients } from "./src/lib/og-gradient-files";
import { expressiveCodeOptions } from "./src/lib/expressive-code";
import { rehypeBudoux } from "./src/lib/rehype-budoux";
import { rehypeEnglishFootnotes } from "./src/lib/rehype-english-footnotes";
import { rehypeMermaidCached } from "./src/lib/rehype-mermaid-cached";
import { rehypePriorityImage } from "./src/lib/rehype-priority-image";
import { rehypeSlugWithCustomId } from "./src/lib/rehype-slug-with-custom-id";
import { remarkBlockQuoteAlert } from "./src/lib/remark-blockquote-alert";
import { remarkEnglishPostLinks } from "./src/lib/remark-english-post-links";
import { remarkFootnoteTitle } from "./src/lib/remark-footnote-title";
import { remarkLinkCard } from "./src/lib/remark-link-card";
import { remarkUnwrapImages } from "./src/lib/remark-unwrap-images";
import { remarkYoutubeBlock } from "./src/lib/remark-youtube-block";

// Pages that exist but that nothing links to: noindex in their own head, and
// kept out of the sitemap here, since a noindex page in the sitemap is
// reported by Search Console as an indexing problem.
const UNLISTED_PATHS = new Set(["/blog/graph"]);

// Japanese pages whose file renders the English page too, under /en: the page
// picks its content by the prefix of its address.
const bilingualPages = {
  "/about": "./src/pages/about.astro",
  "/privacy": "./src/pages/privacy.astro",
  "/copyright": "./src/pages/copyright.astro",
  "/tools": "./src/pages/tools.astro",
  "/photos/[...month]": "./src/pages/photos/[...month].astro",
  "/art": "./src/pages/art/index.astro",
  "/art/works/[slug]": "./src/pages/art/works/[slug].astro",
  "/art/fashion/[series]/[number]": "./src/pages/art/fashion/[series]/[number].astro",
  "/blog/[...page]": "./src/pages/blog/[...page].astro",
  "/blog/posts/[id]": "./src/pages/blog/posts/[id].astro",
  "/rss.xml": "./src/pages/rss.xml.ts",
  // Cloudflare Pages answers a missing address with the nearest 404.html up
  // the tree, so one under /en reaches an English reader.
  "/404": "./src/pages/404.astro",
};

const englishRoutes: AstroIntegration = {
  name: "english-routes",
  hooks: {
    "astro:config:setup": ({ injectRoute }) => {
      for (const [path, entrypoint] of Object.entries(bilingualPages)) {
        injectRoute({ pattern: localizePath(path, "en"), entrypoint });
      }
    },
  },
};

// A flagged page is `_`-prefixed so file-based routing skips it, and its route
// is injected only while the flag is on. A guard inside the page would still
// leave the route in the sitemap and its script and styles in the build.
const featureRoutes: AstroIntegration = {
  name: "feature-routes",
  hooks: {
    "astro:config:setup": ({ command, injectRoute }) => {
      const features = getFeatures(command === "dev");

      if (features.things) {
        injectRoute({ pattern: "/things", entrypoint: "./src/pages/_things.astro" });
      }
    },
  },
};

// Link cards store the remote images they validated while rendering; Astro's
// image step then reads them from that store instead of asking each host
// again, where one timeout would fail the build. Installed up front because
// a build that renders nothing new still revalidates the stored images.
const remoteImageStore: AstroIntegration = {
  name: "remote-image-store",
  hooks: {
    "astro:build:start": () => {
      installRemoteImageFetch();
    },
  },
};

const site = "https://kkhys.me";

export default defineConfig({
  site,
  integrations: [
    expressiveCode(expressiveCodeOptions),
    react(),
    mdx(),
    sitemap({
      // hreflang alternates for the pages that exist in both languages.
      i18n: {
        defaultLocale,
        locales: Object.fromEntries(locales.map((locale) => [locale, locale])),
      },
      filter: (page) => {
        const { pathname } = new URL(page);

        return !isLaterFeedPage(pathname) && !UNLISTED_PATHS.has(pathname.replace(/\/$/u, ""));
      },
      // The option pairs every path found under both prefixes, which a later
      // page of the blog index is without being the same page.
      serialize: (item) =>
        isLaterBlogIndexPage(new URL(item.url).pathname) ? { ...item, links: [] } : item,
    }),
    pagefind(),
    verifyPagefindIndex(),
    englishRoutes,
    featureRoutes,
    remoteImageStore,
    ogGradients(),
  ],
  build: {
    format: "file",
    // Post pages await the network while rendering (link-card metadata, embedded
    // notes, remote images), so a full render is latency-bound rather than
    // CPU-bound: 8 pages at a time took a cold build from 1m36s to 21s with
    // identical output.
    concurrency: 8,
    // A deploy build points raster images at the R2 bucket; see
    // src/lib/image-host.ts.
    ...(imagesOnR2(process.env) && { assetsPrefix: imageAssetsPrefix() }),
  },
  prefetch: {
    defaultStrategy: "viewport",
    prefetchAll: true,
  },
  markdown: {
    syntaxHighlight: false,
    processor: unified({
      smartypants: false,
      remarkPlugins: [
        [remarkEnglishPostLinks, { site }],
        remarkUnwrapImages,
        remarkYoutubeBlock,
        remarkLinkCard,
        remarkFootnoteTitle,
        remarkBlockQuoteAlert,
      ],
      remarkRehype: {
        footnoteLabel: " ",
        footnoteBackLabel: t(defaultLocale).footnoteBack,
        footnoteLabelTagName: "hr",
      },
      rehypePlugins: [
        rehypeSlugWithCustomId,
        rehypeMermaidCached,
        // Before BudouX, which adds characters to the text it counts.
        rehypePriorityImage,
        rehypeBudoux,
        rehypeEnglishFootnotes,
      ],
    }),
  },
  image: {
    remotePatterns: [{ protocol: "https" }],
    service:
      process.env.GITHUB_ACTIONS === "true"
        ? { entrypoint: "astro/assets/services/noop" }
        : { entrypoint: "astro/assets/services/sharp" },
  },
  vite: {
    resolve: {
      // `import.meta.glob` patterns must be literals, so each /art image tree is
      // its own module and the alias picks one; an `eager` glob in a dead branch
      // would still bundle every art-content image into a fixture build.
      alias: {
        "#art-images": fileURLToPath(
          new URL(
            useFixtureData()
              ? "./src/features/art/lib/images/fixtures.ts"
              : "./src/features/art/lib/images/art-content.ts",
            import.meta.url,
          ),
        ),
      },
      // satori bundles harfbuzzjs, whose Emscripten glue reads `__dirname` and
      // loads `hb.wasm` from beside itself. Both break once inlined into the ESM
      // prerender bundle, so resolve it from node_modules at runtime instead.
      external: ["satori"],
    },
  },
  experimental: {
    incrementalBuild: true,
  },
  env: {
    schema: {
      GITHUB_ACCESS_TOKEN: envField.string({
        context: "server",
        access: "secret",
        optional: true,
      }),
      NODE_ENV: envField.enum({
        context: "client",
        access: "public",
        values: ["development", "production"],
      }),
    },
  },
});
