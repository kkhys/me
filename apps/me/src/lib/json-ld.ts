import type { BlogPosting, Person, WebSite, WithContext } from "schema-dts";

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

/**
 * What the schema is built from. The category and tags are plain strings, not
 * the config's literal unions: a name the config does not know is handled at
 * run time (an unknown category throws, an unknown tag is printed as it is).
 */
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
}

export const getBlogPostingSchema = ({
  id,
  data,
  description,
}: BlogPostingSource): WithContext<BlogPosting> => {
  const categoryObject = getCategoryByTitle(data.category);

  if (!categoryObject) {
    throw new Error(`Category not found: ${data.category}`);
  }

  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: data.title,
    url: `${BASE_URL}/blog/posts/${id}`,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${BASE_URL}/blog/posts/${id}`,
    },
    image: {
      "@type": "ImageObject",
      url: `${BASE_URL}/api/og/${id}.png`,
    },
    description,
    publisher: personSchema,
    author: personSchema,
    datePublished: data.publishedAt.toISOString(),
    dateModified: data.updatedAt?.toISOString() ?? data.publishedAt.toISOString(),
    articleSection: categoryObject.label,
    ...(data.tags && {
      keywords: data.tags.map((tag) => getTagByTitle(tag)?.label ?? tag).join(", "),
    }),
    inLanguage: "ja-JP",
  };
};
