---
name: translating-post
description: >-
  Translate a blog post of apps/me/me-content into English as index.en.mdx
  beside it — title, slug and sourceHash in the frontmatter, every sentence of
  the body in the author's voice, code and structure as they are — and bring a
  stale translation back in line after its post changed.
when_to_use: >-
  Whenever the user wants an English version of posts — "この記事を英訳して",
  "Tech の記事を英訳", "英語版を作って", "translate this post" — or the
  translations test or `pnpm translations` reports a stale one ("翻訳が古い",
  "sourceHash が合わない").
argument-hint: "[post directory | slug | category]"
allowed-tools:
  - Read
  - Write
  - Edit
  - Glob
  - Grep
  - Bash(pnpm:*)
  - Bash(bun:*)
  - Bash(git:*)
  - Bash(ls:*)
---

# Translating a Post

## Input

$ARGUMENTS

A directory (`2026-08-22`), a slug (`b1e2lej`) or a category (`Tech`). With
nothing named, ask which posts.

## Where things live

- Work in the primary checkout of the repository
  (`dirname "$(git rev-parse --path-format=absolute --git-common-dir)"`), with
  `main` pulled. A worktree holds a copy of the content without its git
  history: a file written there is lost, and every command below would read
  the copy. `apps/me/me-content` is a submodule checked out on `main`.
- A post: `apps/me/me-content/blog/<YYYY-MM-DD>/index.mdx`. Its translation:
  `index.en.mdx` in the same directory.
- The state of every post, and the hash to record:

  ```bash
  pnpm --filter @kkhys/me translations --category Tech --status missing
  ```

  One line per post, tab-separated: the translation's state (`missing`,
  `stale`, `current`, `invalid`), category, `published` or `draft`, directory,
  slug, `sourceHash`, and what is wrong with an `invalid` one (a frontmatter
  that does not parse, a slug that is not the post's).

- The Japanese style, for the voice being carried over:
  `apps/me/me-content/.claude/rules/blog-writing-style.md`.
- How the site uses a translation: `apps/me/CLAUDE.md`, "English".

## Write the translation

1. Read the whole post before writing a line.
2. Frontmatter: these three keys and no other. The category, tags, emoji and
   dates are read from the post.

   ```yaml
   ---
   title: Claude Code skills are instructions, not commands # quote it when it holds a colon
   slug: b1e2lej # the post's own
   sourceHash: s14a9a29b3dc5c01 # from `pnpm translations`, for this post
   ---
   ```

3. Body: every sentence, in order. Nothing summarised, dropped or added; the
   claims, the hedges ("apparently", "I think") and the numbers say what the
   Japanese says. The headings, lists, tables, alerts (`> [!NOTE]`), footnote
   labels and image lines keep their place, and a line of the post is a line
   of the translation, so the two files line up line by line. The test in
   Check counts both.

### What stays as written

- Code: every fenced block's code, its info string (`diff lang="json"`, a
  `title` that is a file name), commands and their output. Japanese inside a
  block is translated only where the author speaks to the reader: a comment,
  a note such as `（中略）` (`(snip)`). A document quoted in a block stays
  Japanese: a prompt, what a model answered, sample text, a string literal.
- A `title="..."` of a block that is a label for the reader, not a file name,
  is translated: `title="ターミナル"` becomes `title="Terminal"`.
- `import` lines and JSX: the tags and props stay, their visible text is
  translated.
- URLs, product names, identifiers, quoted English.
- Image paths. The alt text and the caption are translated.
- Amounts and units (`3,000円` becomes `3,000 yen`, not dollars).

### Links

- A link to another post of this site, as a card (`https://kkhys.me/blog/posts/<slug>`
  alone on a line) or inline (`[text](/blog/posts/<slug>)`): when that post
  is `published` and has a translation, or gets one in this run, point at
  `https://kkhys.me/en/blog/posts/<slug>` / `/en/blog/posts/<slug>`. Otherwise
  keep the Japanese address, and say so after an inline link: `(in Japanese)`.
  The build fails on an `/en/` link to a post without a translation.
- A link to a heading (`/blog/posts/<slug>#h1abcde`, or `#h1abcde` within
  the post): the id is made from the heading's text, so the English heading
  has another one. On an `/en/` address and within the translation, write the
  id of the English heading; the test in Check fails on any other and lists
  the ids that page has.
- Links to /notes, /art and /photos keep their address: those pages are
  Japanese only.
- Every other link stays as it is.

### Mermaid

Translate the labels; leave the node ids and the syntax. A diagram with
translated labels is a new diagram, and a build fails on a diagram without a
cached SVG. The cache (`apps/me/.cache/mermaid/`) is tracked, so render on the
branch that will move the submodule pointer, once the translations are in its
copy of the content, and commit the SVGs there:

```bash
pnpm --filter @kkhys/me render:mermaid
```

Rendered in the primary checkout, the SVGs stay behind untracked and stop the
pull of the PR that adds them.

### Voice

The author's, in English: a developer telling a friend what they did and
what they think of it.

- First person singular, plain words, short sentences. Contractions are fine.
- The bluntness carries over: 「話になりません」 is "it's useless", not "it
  leaves room for improvement".
- No exclamation marks, bold, emoji, or address to the reader ("you guys",
  "dear reader"). The Japanese style bans them and so does this.
- Headings in sentence case, as short as the Japanese ones. A dated addendum
  (`## 20240519追記`) is `## Update 20240519`.
- A Japanese term with no English word keeps its romanised form with a gloss
  in parentheses the first time: `nomikai (a drinking party with colleagues)`.
- Natural English over word order: recast a sentence that reads translated.
  One sentence per source line, like the post.

## A stale translation

`pnpm --filter @kkhys/me translations --status stale` names it. Read
everything that changed in the post since the translation was last written,
uncommitted edits included:

```bash
cd apps/me/me-content
git diff "$(git log -1 --format=%H -- blog/<dir>/index.en.mdx)" -- blog/<dir>/index.mdx
```

Bring the same parts of `index.en.mdx` in line, then record the new
`sourceHash`. A change that touches nothing the translation renders (a typo
fixed in a Japanese particle) needs the hash alone.

## Many posts at once

One post per subagent, each handed this file and one directory. Before
dispatching, list the slugs of the `published` posts that will have a translation when
the run ends (`current`, plus every post being translated) and pass it along: that list
decides which links become `/en/`. A subagent is done when the test in Check
passes for its post, not when the file is written. A fragment into a post
another subagent is still translating cannot be settled yet: settle those
once every file is in.

## Check

Done when, for every post touched:

- `pnpm --filter @kkhys/me translations` shows it `current`, and no post
  `invalid`;
- `pnpm --filter @kkhys/me exec vp test run src/__tests__/content` passes. It
  fails for a translation that is stale or invalid, whose body has another
  shape than its post's (`h2 headings: 5 in the post, 4 in the translation`,
  and the same for code blocks and their lines, paragraphs and their lines,
  list items, table rows, footnotes, images, links, block quotes, JSX tags
  and imports), or that links to a heading its target does not have;
- `astro dev` renders `/en/blog/posts/<slug>`: the MDX compiles, every image
  shows, no Japanese is left outside code blocks and quoted names.

## Commit

Only when the user asks. Inside `apps/me/me-content` (main, pushed directly,
no PR): `post(blog): add English translation of <topic>`, or
`post(blog): add English translations of <n> <category> posts` for a batch;
an update is `fix(blog): update English translation of <topic>`. Push, then
commit the pointer on a branch of the repository as
`chore(me): update me-content submodule`, with the Mermaid cache in a commit
of its own when a diagram was translated.

## Report

The files written, each title, the links left on a Japanese address, the
diagrams that need rendering, and anything the translation could not carry
over.
