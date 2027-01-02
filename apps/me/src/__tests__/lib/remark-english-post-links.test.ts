import type { Root, RootContent } from "mdast";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  englishPostSlug,
  remarkEnglishPostLinks,
  translatedSlugsOf,
} from "#/lib/remark-english-post-links";

const SITE = "https://example.com";
const ENGLISH_FILE = "/repo/me-content/blog/2026-01-01/index.en.mdx";

const link = (url: string): RootContent => ({
  type: "paragraph",
  children: [{ type: "link", url, children: [{ type: "text", value: "text" }] }],
});

const checkFile = (path: string | undefined, children: RootContent[]): void => {
  const tree: Root = { type: "root", children };
  remarkEnglishPostLinks({ site: SITE, translatedSlugs: () => new Set(["b1done"]) })(tree, {
    path,
  });
};

const check = (children: RootContent[]): void => {
  checkFile(ENGLISH_FILE, children);
};

const post = (slug: string, status: string): string =>
  `---\ntitle: 記事\nstatus: ${status}\nslug: ${slug}\n---\n本文`;

const translationOf = (slug: string): string => `---\ntitle: A post\nslug: ${slug}\n---\nText`;

const linkTo = (slug: string): Root => ({
  type: "root",
  children: [link(`/en/blog/posts/${slug}`)],
});

describe("englishPostSlug", () => {
  it("reads the slug off an address of this site, root-relative or absolute", () => {
    expect(englishPostSlug("/en/blog/posts/b1abcde", SITE)).toBe("b1abcde");
    expect(englishPostSlug(`${SITE}/en/blog/posts/b1abcde`, SITE)).toBe("b1abcde");
    expect(englishPostSlug("/en/blog/posts/b1abcde/#heading", SITE)).toBe("b1abcde");
    expect(englishPostSlug("/en/blog/posts/b1abcde?from=feed", SITE)).toBe("b1abcde");
  });

  it("takes nothing else for the English page of a post", () => {
    expect(englishPostSlug("/blog/posts/b1abcde", SITE)).toBeUndefined();
    expect(englishPostSlug("/en/blog/posts/b1abcde/extra", SITE)).toBeUndefined();
    expect(englishPostSlug("/en/blog", SITE)).toBeUndefined();
    expect(englishPostSlug("https://other.example/en/blog/posts/b1abcde", SITE)).toBeUndefined();
    expect(englishPostSlug("http://[", SITE)).toBeUndefined();
  });
});

describe("remarkEnglishPostLinks", () => {
  it("accepts a link to the English page of a translated post", () => {
    expect(() => {
      check([link("/en/blog/posts/b1done")]);
    }).not.toThrow();
  });

  it("fails over a link to the English page of a post without a translation", () => {
    expect(() => {
      check([link("/en/blog/posts/b1todo"), link(`${SITE}/en/blog/posts/b1none`)]);
    }).toThrow(
      `${ENGLISH_FILE}: links to posts that have no English page: /en/blog/posts/b1todo, /en/blog/posts/b1none.`,
    );
  });

  it("follows a reference-style link to its definition", () => {
    expect(() => {
      check([
        {
          type: "paragraph",
          children: [
            {
              type: "linkReference",
              identifier: "r",
              referenceType: "full",
              children: [{ type: "text", value: "text" }],
            },
          ],
        },
        { type: "definition", identifier: "r", url: "/en/blog/posts/b1todo" },
      ]);
    }).toThrow("/en/blog/posts/b1todo");
  });

  it("leaves code alone, fenced or inline", () => {
    expect(() => {
      check([
        {
          type: "code",
          value: "[x](/en/blog/posts/b1todo)\nhttps://example.com/en/blog/posts/b1todo",
        },
        { type: "paragraph", children: [{ type: "inlineCode", value: "/en/blog/posts/b1todo" }] },
      ]);
    }).not.toThrow();
  });

  it("leaves other addresses alone", () => {
    expect(() => {
      check([
        link("https://other.example/en/blog/posts/b1todo"),
        link("/blog/posts/b1todo"),
        link("/notes/posts/01abc"),
      ]);
    }).not.toThrow();
  });

  it("checks English files only", () => {
    const japanese = "/repo/me-content/blog/2026-01-01/index.mdx";

    expect(() => {
      checkFile(japanese, [link("/en/blog/posts/b1todo")]);
    }).not.toThrow();
    expect(() => {
      checkFile(undefined, [link("/en/blog/posts/b1todo")]);
    }).not.toThrow();
  });
});

describe("translatedSlugsOf", () => {
  it("counts the published posts that have a translation, stale ones included", () => {
    const slugs = translatedSlugsOf([
      {
        directoryName: "1",
        post: post("b1done", "published"),
        translation: translationOf("b1done"),
      },
      { directoryName: "2", post: post("b1todo", "published"), translation: undefined },
      { directoryName: "3", post: post("b1draft", "draft"), translation: translationOf("b1draft") },
      {
        directoryName: "4",
        post: post("b1wrong", "published"),
        translation: translationOf("b1else"),
      },
    ]);

    expect(slugs).toStrictEqual(new Set(["b1done"]));
  });
});

describe("the plugin as the site configures it", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("reads which posts are translated from the content", () => {
    // Of the fixtures, sample-post (fixt001) is published and translated; sample-draft is neither.
    vi.stubEnv("USE_FIXTURE_DATA", "true");
    const plugin = remarkEnglishPostLinks({ site: SITE });

    expect(() => {
      plugin(linkTo("fixt001"), { path: ENGLISH_FILE });
    }).not.toThrow();
    expect(() => {
      plugin(linkTo("fixt002"), { path: ENGLISH_FILE });
    }).toThrow("/en/blog/posts/fixt002");
  });
});
