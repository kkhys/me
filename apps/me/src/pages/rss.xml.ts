import rss from "@astrojs/rss";

import type { APIContext } from "astro";
import { localeOf, localizePath, t, taxonomyName } from "#/config/i18n";
import type { Locale } from "#/config/i18n";
import { siteConfig } from "#/config/site";
import { getCategoryByTitle } from "#/features/blog/config/category";
import { getPublicBlogEntries } from "#/features/blog/utils/entry";
import { getTranslatedPosts, withEnglishTitle } from "#/features/blog/utils/translation";
import { extractDescription } from "#/utils/extract-description";

const getEntries = async (locale: Locale) =>
  locale === "en"
    ? (await getTranslatedPosts()).map((pair) =>
        Object.assign(withEnglishTitle(pair), { body: pair.translation.body }),
      )
    : getPublicBlogEntries();

export const GET = async (context: APIContext) => {
  const locale = localeOf(context.url.pathname);

  return rss({
    trailingSlash: false,
    title: siteConfig.title,
    description: t(locale).siteDescription,
    site: context.site ?? context.url.origin,
    items: (await getEntries(locale)).map(({ id, data, body }) => {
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
