import { fileURLToPath } from "node:url";
import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import type { Loader } from "astro/loaders";
import { z } from "astro/zod";
import { me } from "#/config/site";
import { resolveContentBase, useFixtureData } from "#/features/art/config/content-path";
import { parseCaptionYaml, readCaptionFile } from "#/features/art/lib/caption-file";
import { orderedCaptionSchema } from "#/features/art/utils/caption";
import { categoryTitles } from "#/features/blog/config/category";
import { externalSites } from "#/features/blog/config/external-site";
import { allTagTitles } from "#/features/blog/config/tag";
import { resolveNoteContentBase } from "#/features/notes/config/content-path";
import { noteLoader } from "#/features/notes/loaders/note-loader";
import { thingCategorySlugs } from "#/features/things/config/category";
import { toolCategorySlugs } from "#/features/tools/config/category";
import { zennLoader } from "#/lib/loaders/zenn";

// Blog content lives in the `me-content` git submodule. CI sets
// USE_FIXTURE_DATA so the build can be smoke-tested against a lightweight
// fixture directory without fetching the heavy submodule.
const contentDir =
  process.env.USE_FIXTURE_DATA === "true" ? "src/__fixtures__/content" : "me-content";

const blog = defineCollection({
  loader: glob({ pattern: ["**/*.mdx", "!**/*.en.mdx"], base: `./${contentDir}/blog` }),
  schema: z.object({
    title: z.string(),
    emoji: z.string(),
    category: z.enum(categoryTitles),
    tags: z.array(z.enum(allTagTitles)).optional(),
    status: z.enum(["draft", "published"]).default("draft"),
    publishedAt: z.date(),
    updatedAt: z.date().optional(),
  }),
});

// A post's English translation sits beside it as `index.en.mdx` and repeats
// its `slug`, which the glob loader takes for the id: a translation and its
// post share one id.
const blogEn = defineCollection({
  loader: glob({ pattern: "**/index.en.mdx", base: `./${contentDir}/blog` }),
  schema: z.object({
    title: z.string(),
    sourceHash: z.string(),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "./src/content/pages" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
  }),
});

const bucketList = defineCollection({
  loader: file(`${contentDir}/bucket-list/data.yaml`),
  schema: z.array(
    z.record(
      z.string(),
      z.array(
        z.object({
          title: z.string(),
          description: z.string().optional(),
          completedAt: z.date().optional(),
        }),
      ),
    ),
  ),
});

const thingsDir = useFixtureData() ? "src/__fixtures__/content/things" : "things-content/things";

const things = defineCollection({
  loader: file(`${thingsDir}/data.yaml`),
  schema: z
    .array(
      z.object({
        // Doubles as the URL fragment, as part of a view-transition-name (so
        // it has to be a CSS identifier), and as the name of the photo next
        // to the data file, `<id>.jpg`.
        id: z.string().regex(/^[a-z][a-z0-9-]*$/u),
        name: z.string(),
        brand: z.string().optional(),
        category: z.enum(thingCategorySlugs),
        note: z.string(),
        // Slug of the blog post the thing appears in.
        post: z.string().optional(),
        url: z.url().optional(),
      }),
    )
    .refine((items) => new Set(items.map(({ id }) => id)).size === items.length, {
      error: "Thing ids must be unique",
    }),
});

// The software in use at /tools. One list under `data`, like things, so the
// page reads it in the order it is written.
const tools = defineCollection({
  loader: file("src/content/tools/data.yaml"),
  schema: z.array(
    z.object({
      name: z.string(),
      icon: z
        .string()
        .regex(/^[a-z][a-z0-9-]*$/u)
        .optional(),
      category: z.enum(toolCategorySlugs),
      url: z.url(),
    }),
  ),
});

const externalPosts = defineCollection({
  loader: file("src/content/external-posts/data.yaml"),
  schema: z.object({
    title: z.string(),
    url: z.url(),
    siteName: z.enum(externalSites),
    category: z.enum(categoryTitles),
    tags: z.array(z.enum(allTagTitles)).optional(),
    publishedAt: z.date(),
  }),
});

const zennPosts = defineCollection({
  loader: zennLoader({ feedUrl: me.zenn.feed }),
  // Zenn posts are auto-fetched from the RSS feed, which carries no category or
  // tags, so siteName is fixed to "Zenn" and category to "Tech". To override a
  // specific article's category/tags, add a manual entry with the same URL to
  // the externalPosts collection (it takes precedence in getPublicListEntries).
  schema: z.object({
    title: z.string(),
    url: z.url(),
    publishedAt: z.date(),
    siteName: z.literal("Zenn").default("Zenn"),
    category: z.literal("Tech").default("Tech"),
  }),
});

// The gallery at /art: captions from the `art-content` submodule (or fixtures).
const artBase = resolveContentBase(useFixtureData());

const captionCollection = (
  rootRelativePath: string,
): ReturnType<typeof defineCollection<typeof orderedCaptionSchema, Loader>> => {
  readCaptionFile(fileURLToPath(new URL(`../${rootRelativePath}`, import.meta.url)));
  return defineCollection({
    loader: file(rootRelativePath, { parser: parseCaptionYaml }),
    schema: orderedCaptionSchema,
  });
};

const artWorks = captionCollection(`${artBase}/works/works.yaml`);
const artFashion = captionCollection(`${artBase}/fashion/fashion.yaml`);

// The notes at /notes: directories from the `notes-content` submodule (or the
// fixture), plus the bot entries the loader adds.
const notes = defineCollection({
  loader: noteLoader(),
  schema: z.object({
    id: z.string().min(1),
    createdAt: z.date(),
    tag: z
      .string()
      .min(1)
      .regex(/^[a-z0-9_]+$/u)
      .optional(),
    comment: z.ulid().optional(),
    quote: z.ulid().optional(),
    // Alt text per attached image file (`01.jpg`, ...). Images are discovered
    // from the directory; this only describes them.
    images: z
      .array(
        z.object({
          file: z.string().regex(/^\d{2}\.(?:jpg|png)$/u),
          alt: z.string(),
        }),
      )
      .optional(),
    isDraft: z.boolean().default(false),
    author: z.string().default("kkhys"),
    hideLinkCard: z.boolean().default(false),
    isBot: z.boolean().default(false),
    isPinned: z.boolean().default(false),
    hideComments: z.boolean().default(false),
  }),
});

const noteUsers = defineCollection({
  loader: file(`${resolveNoteContentBase(useFixtureData())}/data/users.yaml`),
  schema: z.object({
    slug: z.string().regex(/^[a-z][a-z0-9_-]*$/u),
    name: z.string(),
    avatar: z.string(),
  }),
});

export const collections = {
  blog,
  blogEn,
  pages,
  bucketList,
  things,
  tools,
  externalPosts,
  zennPosts,
  artWorks,
  artFashion,
  notes,
  noteUsers,
};
