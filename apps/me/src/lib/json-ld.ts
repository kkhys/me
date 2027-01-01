import type { CollectionEntry } from "astro:content";
import type { BlogPosting, Person, WebSite, WithContext } from "schema-dts";

import { defaultLocale, languageTags, type Locale, localizePath } from "#/config/i18n";
import { me, siteConfig } from "#/config/site";
import { BASE_URL } from "#/utils/base-url";
import { getCategoryByTitle } from "#/features/blog/config/category";
import { getTagByTitle } from "#/features/blog/config/tag";

const personSchema: WithContext<Person> = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: me.name,
  url: BASE_URL,
  image: `${BASE_URL}/images/avatar.jpg`,
  sameAs: [me.github.url, me.youtube],
  jobTitle: "Software engineer",
  worksFor: {
    "@type": "Organization",
    name: "RevComm, Inc.",
    url: "https://www.revcomm.co.jp",
  },
};

export const websiteSchema: WithContext<WebSite> = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  url: BASE_URL,
  name: siteConfig.title,
  description: siteConfig.description,
  inLanguage: "ja_JP",
};

export const getBlogPostingSchema = ({
  id,
  data,
  description,
  locale = defaultLocale,
}: Pick<CollectionEntry<"blog">, "id" | "data"> & {
  description: string;
  locale?: Locale | undefined;
}): WithContext<BlogPosting> => {
  const categoryObject = getCategoryByTitle(data.category);

  if (!categoryObject) {
    throw new Error(`Category not found: ${data.category}`);
  }

  const url = `${BASE_URL}${localizePath(`/blog/posts/${id}`, locale)}`;

  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: data.title,
    url,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    image: {
      "@type": "ImageObject",
      url: `${BASE_URL}${localizePath(`/api/og/${id}.png`, locale)}`,
    },
    description,
    publisher: personSchema,
    author: personSchema,
    datePublished: data.publishedAt.toISOString(),
    dateModified: data.updatedAt?.toISOString() ?? data.publishedAt.toISOString(),
    articleSection: categoryObject.label,
    ...(data.tags && {
      keywords: data.tags.map((tag) => getTagByTitle(tag)?.label || tag).join(", "),
    }),
    inLanguage: languageTags[locale],
  };
};
