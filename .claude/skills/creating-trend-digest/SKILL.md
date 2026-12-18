---
name: creating-trend-digest
description: Collect today's trends from 5 sources (HN, GitHub Trending, Techmeme, Hatena, Zenn) and the notable release notes of 7 products (Claude, OpenAI, Devin, Cursor, GitHub, Orca, Slack), score them against a personal interest profile, and publish the digest to trends.kkhys.me
argument-hint: "[今日の関心・調整指示、または遡る日付 (省略可)]"
disable-model-invocation: true
allowed-tools:
  - Read
  - Write
  - Edit
  - Bash(python3:*)
  - Bash(git:*)
  - Bash(pnpm:*)
  - Bash(open:*)
---

# Creating Trend Digest

Generate a personalized daily trend report: fetch trending items from tech
news sources, score them against the user's interest profile, and publish
the digest as one JSON file in the me repo, which builds and deploys the
Astro site at trends.kkhys.me (`apps/trends`). The profile lives in
`~/.claude/trend-digest/` and improves with every piece of feedback
— treat this as a long-running secretary role, not a one-shot report.

User adjustments for this run (may be empty):

```
$ARGUMENTS
```

If `$ARGUMENTS` contains instructions (e.g. "セキュリティ中心で", "件数少なめ"),
honor them for this run only. Only update the profile when the user asks for a
lasting change or gives feedback.

## Style

Everything you write for the digest — headline, lead, highlight reasons,
summaries — states facts plainly: what the item is, where it trended, what
changed. No recommendations, no calls to action, no addressing the reader
(「〜すべき」「おすすめ」「注目」「チェックしよう」「試す価値あり」の類は
書かない). No emoji.

## Workflow

### 1. Fetch

`${CLAUDE_SKILL_DIR}` is this skill's directory; when the variable reaches you
unexpanded, use the directory that holds this SKILL.md.

```bash
python3 "${CLAUDE_SKILL_DIR}/scripts/fetch_trends.py" --skill-dir "${CLAUDE_SKILL_DIR}"
```

First run bootstraps `~/.claude/trend-digest/{config.json,profile.md}` from
bundled defaults — if the output says `BOOTSTRAPPED`, tell the user at the end
that the profile was created from defaults and is worth reviewing.

The script fetches all sources in parallel, computes `base_score` (0-100,
engagement percentile × freshness — see `references/scoring.md`), marks
`seen_before` for URLs already shown on previous days, and writes
`runs/<date>/raw.json`. Failed sources appear with `status: "error"` — never
abort the run for them; their note is shown on the site instead.

Each parallel phase (source fetch, then comment/article enrichment) is capped
at 240 s (`TREND_DIGEST_PHASE_DEADLINE` overrides it). A source still running
at the cap comes back as `error` with a 打ち切り note, and unfinished
enrichment is simply left off, so a stalled request cannot hang the run. The
worst case is about 8 minutes, so run the script with a Bash timeout of
600000 ms to keep it in the foreground.

Sources listed in `disabled_sources` of `~/.claude/trend-digest/config.json`
are left out of `raw.json` entirely and must not appear in the digest. The
default disables `devto` and `hfpapers` (dev.to and Hugging Face Daily
Papers, dropped on 2026-09-05) and `reddit` (Reddit shut down its RSS feeds
in November 2026, and every run from 2026-11-18 got 404; dropped on
2026-12-02), `qiita` and `lobsters` (Qiita and Lobsters, dropped at the
user's request after the 2026-12-05 run). Their fetchers stay in the
script, so re-enabling is a config edit — for Reddit, only once a working
feed exists again. Runs published before then still contain them — leave
those files alone.

#### Product updates

Besides the 5 trend sources, the script collects the release notes of 7
products as services of market `updates`, one service per product:

| id                 | label  | feeds                                                                                                                    |
| ------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------ |
| `claude`           | Claude | Claude Code GitHub releases, Claude Platform release notes, Claude Apps release notes, claude.com blog (Product updates) |
| `openai`           | OpenAI | Codex CLI GitHub releases (stable only), ChatGPT & Codex changelog, OpenAI News (Product category)                       |
| `devin`            | Devin  | Release notes (one entry per release day), Devin Blog (product category)                                                 |
| `cursor`           | Cursor | Changelog, forum announcements (Grok Bot and model availability are announced there)                                     |
| `github_changelog` | GitHub | github.blog changelog, Copilot included                                                                                  |
| `orca`             | Orca   | GitHub releases (stable only)                                                                                            |
| `slack`            | Slack  | Help-centre "Slack updates and changes" page, platform changelog (docs.slack.dev), Slack blog (news / developers posts)  |

Like a morning paper, a run carries what appeared since the previous run:
the script keeps entries published within `updates_window_days` (default 7) of the run and drops every URL already present in an `updates` block of
the site's run files (`site_repo`), except the run date's own file, which a
same-day re-run overwrites — those files, not `seen.json`, are the
record of what has been shown, so there is no 既出 badge here. Everything
that survives belongs to today's digest, whatever its publication time: a
release from last night is today's news. Earlier days' files are never
edited. Each item carries `extra` naming its feed ("Claude Code",
"Platform", "Claude Apps", "Blog", "Codex CLI", "Forum", GitHub's categories,
"What's new · October 2026" ...), `published_at` (null for Slack's help
page, which dates by month only), `excerpt`, and `content` (the release
body, clipped to 3000 chars); there is no engagement, `base_score` is 0
and the order is newest first. A product id in `disabled_sources` removes
it like any other source. A feed that fails while the product's other
feeds answer leaves a 取得失敗 note on the product instead of an error.

#### Backfilling a past date

When the user asks for a past date ("8/5の分も作って"), add `--date`:

```bash
python3 "${CLAUDE_SKILL_DIR}/scripts/fetch_trends.py" --skill-dir "${CLAUDE_SKILL_DIR}" --date 2026-08-05
```

Only Hacker News (via the Algolia index) and Hugging Face Daily Papers
(via the API's date filter, but disabled by default) can be queried
historically. The other sources, the product updates included, expose no
archive and come back `skipped` with a note, which renders as a notice on
the site — carry it through like any other skipped service, except that
the `updates` services are not written to the digest at all (`"updates":
[]`). Tell the user up front that a backfilled digest covers Hacker News
only, not all 5 sources and no product updates.

- Freshness is scored against the end of the target day, so `base_score` is
  comparable to a live run.
- `seen.json` is left untouched — a past date written out of order would
  rewrite "first seen" for URLs later runs already claimed.
- An existing `raw.json` is never overwritten without `--force`, so a
  backfill cannot clobber a full live run by accident.

Everything downstream (scoring, digest, publish) is unchanged: write
`<date>.json` for the target date and let it deploy alongside the rest.

### 2. Score and summarize

Read `~/.claude/trend-digest/profile.md` and the `raw.json` path printed by
the script. For each service, work through its items and produce the display
list (top `items_per_service` per service after filtering):

- **Drop** items matching the profile's 除外テーマ.
- **interest** (1-3 stars) from the profile's 興味テーマ: high match → 3
  stars, mid → 2 stars, weak/none → 1 star. Stars are an annotation only —
  they must not affect the ranking, so the list stays a flat view of what
  actually trended.
- **score** = `base_score` unchanged. Sort descending.
- **category**: short label derived from the profile themes (e.g. "AI/開発",
  "セキュリティ", "キャリア"). Leave empty if nothing fits.
- **title_ja**: natural Japanese translation of the title when the original
  is not Japanese (translate the meaning; keep product/project names and
  established technical terms as-is, e.g. "Show HN: Elevators" →
  "Show HN: エレベーター制御の可視化"). `""` when the title is already
  Japanese. The site shows `title_ja` as the linked title with the original
  beneath it.
- **summary**: 1-2 Japanese sentences (60-120 chars): what it is, plus the
  concrete detail that makes it relevant to the profile. Write from
  title/excerpt/`content` and your own knowledge — do not fetch articles
  yourself.
- **discussion_summary**: only for items whose raw.json entry has a
  `comments` array (the fetch script attaches top comments to the top
  `comments_top_n` items of HN / はてなブックマーク —
  with the default of 10 that is every displayed item of those services):
  2-3 short
  Japanese paragraphs, 300-450 chars total, separated by a blank line
  (`\n\n` inside the JSON string; the site renders one `<p>` per paragraph
  in a fold). First paragraph: what the article/story actually is, adding
  context the title alone doesn't carry. Remaining paragraph(s): the main
  points raised in the comments and, when visible, the split of opinion —
  attribute claims to the commenters (「〜という指摘」「〜との報告」), not
  to yourself. Facts only, no editorializing. Items without `comments` get
  `""`.
- **article_summary**: only for items whose raw.json entry has a `content`
  field (the fetch script attaches the article body / README / abstract to
  the top `articles_top_n` items of the sources that have no comment
  fetcher: GitHub Trending / Zenn): 2-3 short Japanese paragraphs,
  300-450 chars total, separated by a blank line, summarizing the article
  itself — what it covers, the concrete approach or claims, and any results
  or numbers it reports. Summarize only what `content` actually says; the
  body is clipped, so never guess beyond it. Facts only, same paragraph
  format as discussion_summary. Items without `content` get `""` (an item
  never has both — comment sources get discussion_summary, the rest get
  this). Techmeme items have neither `comments` nor `content` — their
  headline is already the story in condensed form, so both fields stay `""`.

#### Product updates

For each `updates` service in raw.json, keep the entries worth a
developer's attention and drop the rest — the reader asked for the notable
changes, not the changelog:

- **Keep**: new features and capabilities, new or retired models, new
  products and surfaces (apps, integrations, platforms), pricing / plan /
  limit changes, breaking changes, deprecations, GA or beta transitions of
  significant features, security advisories.
- **Drop**: releases whose body is only fixes — bug fixes, reliability or
  performance work, security and sandbox / permission hardening, CVE
  patches ("Bug fixes and reliability improvements", "Fixed ...") — docs
  or typo changes, dependency bumps, cosmetic UI polish, enterprise
  administration minutiae that does not change how an individual developer
  works, and marketing or customer-story posts. The reader follows these
  tools to see and try what is new; a repaired bug is not that, however
  serious it was (feedback 2026-10-24).
- A release that bundles new features and fixes stays, and its `title_ja`,
  `summary` and `article_summary` describe the new features only — leave
  the fixes out entirely, no "修正では..." paragraph.
- At most `items_per_service` entries per product, newest first (raw.json
  order). A product with nothing notable gets `items: []` with its
  `status` — the site folds it into one 更新なし line.

Each kept entry:

- `title` / `title_ja`: carry the title through. When the source title is
  only a version or a date ("Claude Code v2.1.310", "Devin release notes
  (October 21, 2026)", "Claude Platform release notes (October 22,
  2026)"), `title_ja` is a descriptive Japanese title that names the main
  change ("Claude Code v2.1.310: Monitor ツールが Bedrock / Vertex /
  Foundry でも利用可能に"). Otherwise the usual rule: translation, `""`
  when already Japanese.
- `source`: `extra` from raw.json unchanged.
- `published_at`: from raw.json unchanged, `""` when it is null. The site
  shows no date: the entry is part of today's digest.
- `interest`: stars from the profile, same scale as the items.
- `summary`: 1-2 Japanese sentences naming what changed concretely
  (feature, model, price, version).
- `article_summary`: only when the entry bundles several changes
  (releases, daily release-note pages): 2-3 short paragraphs (300-450
  chars, `\n\n`-separated) listing the notable changes from `content`,
  nothing beyond it. `""` for a single-change entry.

### 3. Write the digest

Compose the digest for the top of the page:

- `headline`: one line capturing today's dominant story or pattern.
- `lead`: 2-3 sentences connecting today's trends across sources.
- `highlights`: 3-5 cross-service picks, each with a one-line `reason`
  stating the observed signal (e.g. appears on multiple services, unusually
  high engagement, direct hit on a high-interest theme). Prefer items
  appearing in multiple services and high-interest matches. Carry the item's
  `title_ja` through (same rule: `""` for Japanese titles). A product update
  can be a highlight too — a new model or a major release — with the product
  label as `service_label` (e.g. "Claude"); the hero chip then jumps to its
  row.

### 4. Publish

Resolve the site repo: read `site_repo` from
`~/.claude/trend-digest/config.json` (expand `~`). If the key is missing,
use `~/projects/github.com/kkhys/me` and add the key to config.json (Edit)
so the next run reads it. `$REPO` below stands for that path.

Preflight — if any check fails, stop and report what failed plus the manual
recovery step. Never checkout, stash, or force anything:

1. `git -C $REPO ls-files apps/trends/package.json` prints a path
   (repo exists and contains the trends app)
2. `git -C $REPO rev-parse --abbrev-ref HEAD` prints `main`
3. `git -C $REPO status --porcelain -- apps/trends/src/content/runs` is
   empty (dirt elsewhere in the repo is fine — only this file gets committed)
4. `git -C $REPO pull --ff-only` succeeds

Run each of these four as its own Bash call, with the resolved path written
out literally (`git -C /Users/.../me pull --ff-only`) — no shell variable, no
`&&` chain, no other step in the same call. The same holds for the commit,
deploy and push commands below. The scheduled run is unattended: a call
that bundles a pull on main with other work, or that writes a script with a
heredoc and runs it, stops at a permission prompt nobody is there to answer
(the 2026-12-18 run waited 26 minutes on one). The allow rules in
`.claude/settings.json` match only the plain single-command form.

Write the digest file with the Write tool. Do not generate it through a
script written by Bash (`cat > build.py <<'EOF' ...` then `python3 build.py`).

Write `$REPO/apps/trends/src/content/runs/<date>.json` in this shape:

```json
{
  "date": "2026-08-08",
  "generated_at": "2026-08-08T09:30:00+09:00",
  "digest": {
    "headline": "...",
    "lead": "...",
    "highlights": [
      {
        "title": "...",
        "title_ja": "...",
        "url": "...",
        "service_label": "Hacker News",
        "reason": "..."
      }
    ]
  },
  "markets": [
    {
      "id": "japan",
      "label": "日本",
      "services": [
        {
          "id": "hatena",
          "label": "はてなブックマーク",
          "status": "ok",
          "note": "",
          "items": [
            {
              "title": "...",
              "title_ja": "",
              "url": "...",
              "comments_url": "...",
              "score": 87,
              "engagement_label": "313 users",
              "category": "AI/開発",
              "interest": 3,
              "summary": "...",
              "discussion_summary": "",
              "article_summary": "",
              "seen_before": false,
              "extra": ""
            }
          ]
        }
      ]
    },
    {
      "id": "global",
      "label": "グローバル",
      "services": ["... hackernews, github, techmeme ..."]
    }
  ],
  "updates": [
    {
      "id": "claude",
      "label": "Claude",
      "status": "ok",
      "note": "",
      "items": [
        {
          "title": "Claude Code v2.1.310",
          "title_ja": "Claude Code v2.1.310: Monitor ツールが Bedrock / Vertex / Foundry でも利用可能に",
          "url": "https://github.com/anthropics/claude-code/releases/tag/v2.1.310",
          "source": "Claude Code",
          "published_at": "2026-10-23T23:39:00+00:00",
          "interest": 3,
          "summary": "...",
          "article_summary": ""
        }
      ]
    },
    "... openai, devin, cursor, github_changelog, orca, slack ..."
  ]
}
```

- 2-space indent, UTF-8 without `\uXXXX` escapes, trailing newline. The
  filename must equal the `date` field.
- Every string field is required — write `""` for missing values, never null.
- Carry `status`/`note` from raw.json through unchanged (skipped/error
  services render as a notice). Japan services: hatena, zenn.
  Global: hackernews, github, techmeme. Sources absent
  from raw.json (disabled ones) stay absent here — never add an empty
  section for them.
- `updates` lists every `updates` service of raw.json in its order (claude,
  openai, devin, cursor, github_changelog, orca, slack) with `status` /
  `note` carried through and the entries kept in step 2; a product with
  nothing notable keeps `items: []`. Disabled products stay absent. Earlier
  days' files are never edited. In a backfill write `"updates": []`.
- The site's zod schema (`apps/trends/src/content.config.ts`) is strict:
  unknown or retired fields (e.g. `action_note`) fail the build. When the
  schema changes, update it, this JSON example, and the existing files in
  `runs/` together.
- Re-running on the same day overwrites the file. If git shows no diff for
  it after writing, report that the deployed digest is already current and
  stop here.

Then commit → deploy → push, in this order — deploy must succeed before
anything is pushed:

```bash
git -C $REPO add apps/trends/src/content/runs/<date>.json
git -C $REPO commit -m "chore(trends): add digest for <date>"
pnpm -C $REPO deploy:trends
git -C $REPO push origin main
open https://trends.kkhys.me/
```

Use `update digest for <date>` as the message when overwriting. Failure
handling:

- Build fails on a zod error → fix the JSON, `git add` it, then
  `git -C $REPO commit --amend --no-edit` and retry the deploy (max 2
  retries). The commit is not pushed yet, so amending is safe.
- Deploy fails otherwise → retry once. If it still fails, do NOT push; leave
  the commit in place and report the error with the recovery commands
  (`pnpm -C $REPO deploy:trends`, then `git -C $REPO push origin main`).
  If it looks like expired credentials, suggest `wrangler login`.
- Push fails → the site is already live; report that only
  `git -C $REPO push origin main` needs re-running.

### 5. Report

Reply with 2-3 sentences: today's main takeaway, anything unusual (failed
sources, bootstrap notice), the published URL (https://trends.kkhys.me/),
and the commit hash.

## Feedback → profile updates (the secretary loop)

When the user reacts to a digest ("Rustは興味ない", "この記事良かった",
"はてなの総合カテゴリも見たい"), update the state files immediately:

- `profile.md` — move themes between high/mid/low, add new themes, extend
  除外テーマ. Generalize: "この記事不要" usually means a theme, not one URL.
  Append a dated entry to フィードバックログ recording feedback → change.
- `config.json` — hatena_categories, items_per_service, disabled_sources
  (a product id such as `slack` drops that product from the updates),
  updates_window_days, site_repo. Feedback on what counts as notable
  ("Copilot の企業管理系は要らない") goes into the profile as a 除外テーマ
  entry under アップデート.

Prefer small durable adjustments over drastic rewrites; the log exists so
changes remain traceable and reversible.

## Setup and troubleshooting

Optional `GITHUB_TOKEN` (rate-limit headroom), the
feed behind each product update, and notes on future X/Grok integration:
`references/setup.md`. Scoring details and tuning: `references/scoring.md`.
