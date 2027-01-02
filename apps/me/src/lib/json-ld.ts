import type { BlogPosting, Person, WebSite, WithContext } from "schema-dts";

import { defaultLocale, languageTags, localizePath, taxonomyName } from "#/config/i18n";
import type { Locale } from "#/config/i18n";
import { me, siteConfig } from "#/config/site";
import { ogImagePath } from "#/lib/og-gradient";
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

interface BlogPostingSource {
  id: string;
  description: string;
  data: {
    title: string;
    category: string;
    publishedAt: Date;
    updatedAt?: Date | undefined;
    tags?: readonly string[] | undefined;
  };
  locale?: Locale | undefined;
}

export const getBlogPostingSchema = ({
  id,
  data,
  description,
  locale = defaultLocale,
}: BlogPostingSource): WithContext<BlogPosting> => {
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
      url: `${BASE_URL}${ogImagePath(`/blog/posts/${id}`)}`,
    },
    description,
    publisher: personSchema,
    author: personSchema,
    datePublished: data.publishedAt.toISOString(),
    dateModified: data.updatedAt?.toISOString() ?? data.publishedAt.toISOString(),
    articleSection: taxonomyName(categoryObject, locale),
    ...(data.tags && {
      keywords: data.tags
        .map((title) => {
          const tag = getTagByTitle(title);
          return tag === undefined ? title : taxonomyName(tag, locale);
        })
        .join(", "),
    }),
    inLanguage: languageTags[locale],
  };
};
