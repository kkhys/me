import rss from "@astrojs/rss";

import type { APIContext } from "astro";
import type { CollectionEntry } from "astro:content";
import { localeOf, localizePath, t, taxonomyName } from "#/config/i18n";
import type { Locale } from "#/config/i18n";
import { siteConfig } from "#/config/site";
import { getCategoryByTitle } from "#/features/blog/config/category";
import { getPublicBlogEntries } from "#/features/blog/utils/entry";
import { getTranslatedPosts, withEnglishTitle } from "#/features/blog/utils/translation";
import { extractDescription } from "#/utils/extract-description";

const getEntries = async (locale: Locale): Promise<CollectionEntry<"blog">[]> => {
  if (locale !== "en") {
    return getPublicBlogEntries();
  }
  const translated = await getTranslatedPosts();
  return translated.map((pair) =>
    Object.assign(withEnglishTitle(pair), { body: pair.translation.body }),
  );
};

export const GET = async (context: APIContext): Promise<Response> => {
  const locale = localeOf(context.url.pathname);
  const entries = await getEntries(locale);

  return rss({
    trailingSlash: false,
    title: siteConfig.title,
    description: t(locale).siteDescription,
    site: context.site ?? context.url.origin,
    items: entries.map(({ id, data, body }) => {
      const category = getCategoryByTitle(data.category);

      return {
        title: data.title,
        description: extractDescription(body ?? "", locale),
        pubDate: data.publishedAt,
        link: localizePath(`/blog/posts/${id}`, locale),
        categories: [category ? taxonomyName(category, locale) : ""],
      };
    }),
  });
};
