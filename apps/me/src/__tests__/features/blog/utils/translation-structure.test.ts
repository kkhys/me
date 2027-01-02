import { toHast } from "mdast-util-to-hast";
import { describe, expect, it } from "vite-plus/test";
import {
  brokenHeadingLinks,
  headingsOf,
  parseBody,
  reportTranslationBodies,
  structureDifferences,
} from "#/features/blog/utils/translation-structure";
import { rehypeSlugWithCustomId } from "#/lib/rehype-slug-with-custom-id";

const SITE = "https://example.com";

const file = (body: string, frontmatter = "title: A post\nslug: b1abcde"): string =>
  `---\n${frontmatter}\n---\n${body}`;

const differences = (post: string, translation: string): string[] =>
  structureDifferences(parseBody(file(post)), parseBody(file(translation)));

const post = [
  "導入の文。",
  "二つ目の文。",
  "",
  "## 見出し",
  "",
  "- 一つ目",
  "- 二つ目",
  "",
  "```ts",
  "const a = 1;",
  "const b = 2;",
  "```",
  "",
  "| 列 | 値 |",
  "| --- | --- |",
  "| a | 1 |",
  "",
  "![図](./a.png)",
  "",
  "> [!NOTE]",
  "> 注意。",
  "",
  '<Video src="./a.mp4" />',
  "",
  "[リンク](https://example.com)の文。[^1]",
  "",
  "[^1]: 脚注。",
].join("\n");

const translated = post
  .replace("導入の文。", "The opening sentence.")
  .replace("二つ目の文。", "The second sentence.")
  .replace("## 見出し", "## A heading")
  .replace("- 一つ目", "- First")
  .replace("- 二つ目", "- Second");

const code = (inside: string): string => ["````md", inside, "````"].join("\n");

const callout = (inside: string): string => `<Callout>\n${inside}\n</Callout>`;

describe("structureDifferences", () => {
  it("finds none in a translation that keeps the post's shape", () => {
    expect(differences(post, translated)).toStrictEqual([]);
  });

  it.each([
    [
      "a dropped sentence",
      translated.replace("The second sentence.\n", ""),
      "lines of text: 9 in the post, 8 in the translation",
    ],
    [
      "a dropped table row",
      translated.replace("| a | 1 |\n", ""),
      "table rows: 2 in the post, 1 in the translation",
    ],
    [
      "a heading of another depth",
      translated.replace("## A heading", "### A heading"),
      "h2 headings: 1 in the post, 0 in the translation",
    ],
    [
      "a dropped list item",
      translated.replace("- Second\n", ""),
      "list items: 2 in the post, 1 in the translation",
    ],
    [
      "a shortened code block",
      translated.replace("const b = 2;\n", ""),
      "lines of code: 2 in the post, 1 in the translation",
    ],
    [
      "a dropped image",
      translated.replace("![図](./a.png)\n", ""),
      "images: 1 in the post, 0 in the translation",
    ],
    [
      "a dropped component",
      translated.replace('<Video src="./a.mp4" />\n', ""),
      "JSX tags: 1 in the post, 0 in the translation",
    ],
    [
      "a dropped footnote",
      translated.replace("[^1]: 脚注。", ""),
      "footnotes: 1 in the post, 0 in the translation",
    ],
    [
      "a dropped link",
      translated.replace("[リンク](https://example.com)", "リンク"),
      "links: 1 in the post, 0 in the translation",
    ],
  ])("names %s", (_, translation, difference) => {
    expect(differences(post, translation)).toContain(difference);
  });

  it("reads the Markdown written inside a component", () => {
    expect(differences(callout("## 注意\n本文。"), callout("## Note"))).toStrictEqual([
      "lines of text: 1 in the post, 0 in the translation",
      "paragraphs: 1 in the post, 0 in the translation",
    ]);
  });

  it("takes a footnote for one whether or not its text has spaces", () => {
    expect(
      differences("本文。[^1]\n\n[^1]: 脚注。", "Text.[^1]\n\n[^1]: A footnote."),
    ).toStrictEqual([]);
  });

  it("counts a paragraph that carries no position as one line", () => {
    const paragraph = { type: "paragraph" as const, children: [] };
    const bare = { type: "root" as const, children: [paragraph] };

    const translation = parseBody(file("One line.\nAnother."));

    expect(structureDifferences(bare, translation)).toStrictEqual([
      "lines of text: 1 in the post, 2 in the translation",
    ]);
  });

  it("does not count what is written inside a code block", () => {
    expect(
      differences(code("## 見出し\n```\ncode\n```"), code("## 見出し\n```\ncode\n```")),
    ).toStrictEqual([]);
    expect(differences(code("# a\n- b"), code("text\ntext"))).toStrictEqual([]);
  });
});

const renderedHeadingIds = (body: string): unknown[] => {
  const tree = toHast(parseBody(file(body)));
  if (tree.type !== "root") {
    throw new Error("the body did not become a root");
  }
  rehypeSlugWithCustomId()(tree);

  return tree.children.flatMap((node) =>
    node.type === "element" && /^h[1-6]$/u.test(node.tagName) ? [node.properties.id] : [],
  );
};

describe("headingsOf", () => {
  const body = [
    "## Plain heading",
    "",
    "### With `code` inside",
    "",
    "### With a [link](https://example.com) and *emphasis*",
    "",
    "### Press <kbd>Ctrl</kbd> twice",
    "",
    "```md",
    "## Not a heading",
    "```",
  ].join("\n");

  it("gives every heading the id the page gives it", () => {
    const rendered = renderedHeadingIds(body);
    const headings = headingsOf(parseBody(file(body)));

    expect([...headings.keys()]).toStrictEqual(rendered);
    expect(rendered).toHaveLength(4);
  });

  it("keeps the text each id was made from", () => {
    const headings = headingsOf(parseBody(file(body)));

    expect([...headings.values()]).toStrictEqual([
      "Plain heading",
      "With code inside",
      "With a  and ",
      "Press  twice",
    ]);
  });
});

describe("brokenHeadingLinks", () => {
  const target = parseBody(file("## Setup\n\n## Usage"));
  const [setup = ""] = headingsOf(target).keys();
  const headingsAt = (slug: string, english: boolean): Map<string, string> | undefined =>
    slug === "b1known" && english ? headingsOf(target) : undefined;
  const broken = (body: string): string[] =>
    brokenHeadingLinks(parseBody(file(body)), SITE, headingsAt);

  it("passes a fragment that is a heading of the page it names", () => {
    expect(broken(`[setup](/en/blog/posts/b1known#${setup})`)).toStrictEqual([]);
    expect(broken(`[setup](${SITE}/en/blog/posts/b1known/#${setup})`)).toStrictEqual([]);
  });

  it("names a fragment that is not, with the headings there are", () => {
    const [finding = ""] = broken("[setup](/en/blog/posts/b1known#h1zzzzz)");

    expect(finding).toContain("/en/blog/posts/b1known#h1zzzzz names no heading of that page");
    expect(finding).toContain(`#${setup} "Setup"`);
  });

  it("looks a link within the page up in the translation's own headings", () => {
    const [own = ""] = headingsOf(parseBody(file("## Own heading"))).keys();

    expect(broken(`## Own heading\n\n[above](#${own})`)).toStrictEqual([]);
    expect(broken("## Own heading\n\n[above](#h1zzzzz)")).toStrictEqual([
      `#h1zzzzz names no heading of that page, which has #${own} "Own heading"`,
    ]);
  });

  it("reads a reference-style link too", () => {
    expect(broken("[setup][s]\n\n[s]: /en/blog/posts/b1known#h1zzzzz")).toHaveLength(1);
  });

  it.each([
    ["a link without a fragment", "[post](/en/blog/posts/b1known)"],
    ["a fragment that is not a heading id", "[note](/en/blog/posts/b1known#user-content-fn-1)"],
    ["a page whose headings are not known", "[other](/blog/posts/b1known#h1zzzzz)"],
    ["another site", "[other](https://example.org/en/blog/posts/b1known#h1zzzzz)"],
    ["another page of this site", "[notes](/notes#h1zzzzz)"],
    ["an address that does not parse", "[odd](https://#h1zzzzz)"],
    ["a link inside code", "`[setup](/en/blog/posts/b1known#h1zzzzz)`"],
  ])("leaves %s alone", (_, body) => {
    expect(broken(body)).toStrictEqual([]);
  });
});

describe("reportTranslationBodies", () => {
  const japanese = (slug: string, body: string): string =>
    file(body, `title: 記事\nstatus: published\nslug: ${slug}`);
  const english = (slug: string, body: string): string =>
    file(body, `title: A post\nslug: ${slug}`);
  const [usage = ""] = headingsOf(parseBody(file("## Usage"))).keys();
  const [japaneseUsage = ""] = headingsOf(parseBody(file("## 使い方"))).keys();

  it("reports nothing for translations that line up and link to real headings", () => {
    const sources = [
      {
        directoryName: "2026-01-01",
        post: japanese("b1first", "## 使い方\n\n本文。"),
        translation: english("b1first", "## Usage\n\nText."),
      },
      {
        directoryName: "2026-01-02",
        post: japanese(
          "b1second",
          `[前の記事](/blog/posts/b1first#${japaneseUsage})と[未訳](/blog/posts/b1third#${japaneseUsage})。\n[ない記事](/blog/posts/b1gone#h1zzzzz)と[訳のない記事](/en/blog/posts/b1third#h1zzzzz)。`,
        ),
        translation: english(
          "b1second",
          `[The last post](/en/blog/posts/b1first#${usage}) and [one in Japanese](/blog/posts/b1third#${japaneseUsage}).\n[No such post](/blog/posts/b1gone#h1zzzzz) and [no such translation](/en/blog/posts/b1third#h1zzzzz).`,
        ),
      },
      {
        directoryName: "2026-01-03",
        post: japanese("b1third", "## 使い方"),
        translation: undefined,
      },
    ];

    expect(reportTranslationBodies(sources, SITE)).toStrictEqual([]);
  });

  it("names the file of each finding", () => {
    const sources = [
      {
        directoryName: "2026-01-01",
        post: japanese("b1first", "## 使い方\n\n本文。"),
        translation: english("b1first", "## Usage"),
      },
      {
        directoryName: "2026-01-02",
        post: japanese("b1second", `[前の記事](/blog/posts/b1first#${japaneseUsage})。`),
        translation: english(
          "b1second",
          `[The last post](/en/blog/posts/b1first#${japaneseUsage}).`,
        ),
      },
    ];

    expect(reportTranslationBodies(sources, SITE)).toStrictEqual([
      "2026-01-01/index.en.mdx: lines of text: 1 in the post, 0 in the translation",
      "2026-01-01/index.en.mdx: paragraphs: 1 in the post, 0 in the translation",
      expect.stringContaining(
        `2026-01-02/index.en.mdx: /en/blog/posts/b1first#${japaneseUsage} names no heading of that page, which has #${usage} "Usage"`,
      ),
    ]);
  });

  it("does not read a linked translation whose frontmatter does not parse", () => {
    const sources = [
      {
        directoryName: "2026-01-01",
        post: japanese("b1first", "[次の記事](/blog/posts/b1second#h1zzzzz)。"),
        translation: english("b1first", "[The next post](/en/blog/posts/b1second#h1zzzzz)."),
      },
      {
        directoryName: "2026-01-02",
        post: japanese("b1second", "## 使い方"),
        translation: "---\ntitle: [\n---\n## Usage",
      },
    ];

    expect(reportTranslationBodies(sources, SITE)).toStrictEqual([]);
  });

  it("leaves the files the translation report already calls invalid to it", () => {
    const sources = [
      {
        directoryName: "2026-01-01",
        post: japanese("b1first", "本文。"),
        translation: english("b1other", "## A heading too many"),
      },
      {
        directoryName: "2026-01-02",
        post: "---\ntitle: [\n---\n",
        translation: english("b1x", ""),
      },
    ];

    expect(reportTranslationBodies(sources, SITE)).toStrictEqual([]);
  });
});
