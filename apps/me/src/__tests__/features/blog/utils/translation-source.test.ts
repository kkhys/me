import { describe, expect, it } from "vite-plus/test";
import { reportTranslations, sourceHash } from "#/features/blog/utils/translation-source";

const post = (
  overrides: { title?: string; tags?: string; body?: string; status?: string } = {},
): string =>
  [
    "---",
    `title: ${overrides.title ?? "記事"}`,
    "emoji: 🧪",
    "category: Tech",
    `tags: ${overrides.tags ?? "[Astro]"}`,
    `status: ${overrides.status ?? "published"}`,
    "slug: b1abcde",
    "---",
    "",
    overrides.body ?? "本文です。",
    "",
  ].join("\n");

const translation = (hash: string): string =>
  ["---", "title: A post", "slug: b1abcde", `sourceHash: ${hash}`, "---", "", "The body.", ""].join(
    "\n",
  );

const statusOf = (
  source: string,
  english: string | undefined,
): ReturnType<typeof reportTranslations>[number]["status"] | undefined =>
  reportTranslations([{ directoryName: "2026-01-01", post: source, translation: english }])[0]
    ?.status;

describe("sourceHash", () => {
  it("changes with the title and with the body", () => {
    expect(sourceHash(post({ title: "別の題" }))).not.toBe(sourceHash(post()));
    expect(sourceHash(post({ body: "別の本文です。" }))).not.toBe(sourceHash(post()));
  });

  it("stays the same when only the rest of the frontmatter changes", () => {
    expect(sourceHash(post({ tags: "[Astro, React]" }))).toBe(sourceHash(post()));
  });

  it("ignores blank lines around the body", () => {
    expect(sourceHash(`${post()}\n\n`)).toBe(sourceHash(post()));
  });

  it("never reads as a number in YAML", () => {
    expect.assertions(5);

    for (const body of ["a", "b", "c", "d", "e"]) {
      expect(sourceHash(post({ body }))).toMatch(/^s[0-9a-f]{15}$/u);
    }
  });

  it("reads the title as YAML does, whatever its quotes", () => {
    expect(sourceHash(post({ title: '"記事"' }))).toBe(sourceHash(post()));
    expect(sourceHash(post({ title: "記事 # a comment" }))).toBe(sourceHash(post()));
  });

  it("does not change with the line endings", () => {
    expect(sourceHash(post().replaceAll("\n", "\r\n"))).toBe(sourceHash(post()));
  });

  it("hashes a file without frontmatter as a body without a title", () => {
    expect(sourceHash("本文です。")).toBe(sourceHash("---\ntitle:\n---\n本文です。"));
  });
});

describe("reportTranslations", () => {
  it("leaves the category and the slug empty for a post that names neither", () => {
    expect(
      reportTranslations([
        { directoryName: "2026-01-02", post: "本文です。", translation: undefined },
      ]),
    ).toStrictEqual([expect.objectContaining({ category: "", slug: "", published: false })]);
  });

  it("names each post with its category, slug and the hash to record", () => {
    const source = post();

    expect(
      reportTranslations([{ directoryName: "2026-01-01", post: source, translation: undefined }]),
    ).toStrictEqual([
      {
        directoryName: "2026-01-01",
        status: "missing",
        category: "Tech",
        slug: "b1abcde",
        published: true,
        sourceHash: sourceHash(source),
      },
    ]);
  });

  it("is current while the translation records the post's hash", () => {
    const hash = sourceHash(post());

    expect(statusOf(post(), translation(hash))).toBe("current");
    expect(statusOf(post(), translation(`"${hash}" # recorded by hand`))).toBe("current");
  });

  it("is stale once the post has moved on, or the hash was never recorded", () => {
    const old = translation(sourceHash(post()));

    expect(statusOf(post({ body: "書き直しました。" }), old)).toBe("stale");
    expect(statusOf(post(), "---\ntitle: A post\nslug: b1abcde\n---\nThe body.")).toBe("stale");
  });

  it("says a draft is not published", () => {
    const [row] = reportTranslations([
      { directoryName: "2026-01-01", post: post({ status: "draft" }), translation: undefined },
    ]);

    expect(row?.published).toBe(false);
  });

  it("is invalid, with the reason, for a translation that carries another post's slug", () => {
    const copied = translation(sourceHash(post())).replace("slug: b1abcde", "slug: b1other");
    const [row] = reportTranslations([
      { directoryName: "2026-01-01", post: post(), translation: copied },
    ]);

    expect(row).toMatchObject({
      status: "invalid",
      problem: "index.en.mdx: slug is b1other, the post's is b1abcde",
    });
  });

  it("is invalid for a file whose frontmatter does not parse, and still lists the others", () => {
    const unquoted = translation("s0").replace("title: A post", "title: Claude Code: skills");
    const rows = reportTranslations([
      { directoryName: "2026-01-01", post: post(), translation: unquoted },
      { directoryName: "2026-01-02", post: "---\ntitle: a: b\n---\n本文", translation: undefined },
      { directoryName: "2026-01-03", post: post(), translation: undefined },
    ]);

    expect(rows.map(({ status }) => status)).toStrictEqual(["invalid", "invalid", "missing"]);
    expect(rows[0]?.problem).toMatch(/^index\.en\.mdx: /u);
    expect(rows[0]?.problem).not.toMatch(/\n/u);
    expect(rows[0]?.problem).toContain("title: Claude Code: skills ^");
    expect(rows[1]?.problem).toMatch(/^index\.mdx: /u);
  });
});
