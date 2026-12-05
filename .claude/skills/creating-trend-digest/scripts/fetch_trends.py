#!/usr/bin/env python3
"""Fetch trending items for the creating-trend-digest skill.

Sources: Hacker News, GitHub Trending, Techmeme, Hatena Bookmark, Zenn.
dev.to, Hugging Face Daily Papers, Reddit (whose RSS feeds ended in November
2026), Qiita and Lobsters keep their fetchers but sit in config.json's
disabled_sources by default; a disabled source is left out of the run
entirely. Stdlib only.

A second group of services, market "updates", collects the release notes of
the products in UPDATE_PRODUCTS (Claude, OpenAI, Devin, Cursor, GitHub, Orca,
Slack): one service per product, fed by that product's feeds. They carry no
engagement. Like a morning paper, a run carries what appeared since the
previous run: entries already placed in a run file of the site repo are
left out, and the rest go to the run's own day.

Each source failure is isolated: the service is reported with status
"error" and the rest of the run continues, so one flaky API never kills
the digest.

--date switches the run to backfill mode, which reaches only the sources
in BACKFILL_FETCHERS; the rest expose no historical query and are reported
as skipped.
"""

import argparse
import json
import os
import re
import shutil
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from functools import partial
from html import unescape
from pathlib import Path

UA = "trend-digest/1.0 (personal research tool)"
TIMEOUT = 15

# TREND_DIGEST_STATE_DIR allows tests to run against an isolated state dir
STATE_DIR_DEFAULT = Path(
    os.environ.get("TREND_DIGEST_STATE_DIR", Path.home() / ".claude" / "trend-digest")
)


def http_get(url, headers=None):
    req = urllib.request.Request(url, headers={"User-Agent": UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as res:
        return res.read().decode("utf-8", errors="replace")


def get_json(url, headers=None):
    return json.loads(http_get(url, headers))


# urlopen's timeout does not bound DNS resolution: getaddrinfo can block
# indefinitely, and a live run once sat idle for over 5 minutes with no
# sockets open. ThreadPoolExecutor joins its workers at interpreter exit, so
# one stuck call hangs the whole run. Each parallel phase therefore runs on
# daemon threads under a deadline and abandons whatever has not finished.
PHASE_DEADLINE = float(os.environ.get("TREND_DIGEST_PHASE_DEADLINE", 240))
PENDING = object()


def map_bounded(fn, items, deadline, workers=8):
    """Map fn over items in parallel, giving up after `deadline` seconds.

    Returns results in input order; slots still running (or never started)
    at the deadline hold PENDING. An exception raised by fn is re-raised
    here, matching ThreadPoolExecutor.map.
    """
    items = list(items)
    results = [PENDING] * len(items)
    errors = []
    lock = threading.Lock()
    cursor = [0]
    stop = threading.Event()

    def worker():
        while not stop.is_set():
            with lock:
                i = cursor[0]
                if i >= len(items):
                    return
                cursor[0] += 1
            try:
                results[i] = fn(items[i])
            except BaseException as e:  # noqa: BLE001 - re-raised by the caller
                errors.append(e)
                return

    threads = [threading.Thread(target=worker, daemon=True)
               for _ in range(min(workers, len(items)))]
    for t in threads:
        t.start()
    end = time.monotonic() + deadline
    for t in threads:
        t.join(max(0.0, end - time.monotonic()))
    stop.set()
    if errors:
        raise errors[0]
    return list(results)


def hours_ago(iso, now):
    if not iso:
        return None
    try:
        dt = datetime.fromisoformat(iso.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return max(0.0, (now - dt).total_seconds() / 3600)
    except ValueError:
        return None


def clip(text, limit=200):
    if not text:
        return ""
    text = re.sub(r"<[^>]+>", " ", text)
    text = unescape(re.sub(r"\s+", " ", text)).strip()
    return text[:limit]


def make_item(title, url, engagement, label, published=None, comments_url=None, excerpt="", extra=""):
    return {
        "title": clip(title, 300),
        "url": url,
        "comments_url": comments_url,
        "engagement": int(engagement or 0),
        "engagement_label": label,
        "published_at": published,
        "excerpt": excerpt,
        "extra": extra,
    }


# --- fetchers ---------------------------------------------------------------


def _hn_items(data):
    items = []
    for h in data.get("hits", []):
        comments = f"https://news.ycombinator.com/item?id={h['objectID']}"
        items.append(make_item(
            h.get("title", ""), h.get("url") or comments,
            (h.get("points") or 0) + (h.get("num_comments") or 0) // 2,
            f"{h.get('points', 0)}pt / {h.get('num_comments', 0)}コメント",
            h.get("created_at"), comments,
            excerpt=clip(h.get("story_text", ""), 150),
        ))
    return items


def fetch_hackernews(cfg):
    limit = cfg.get("fetch_limit", 30)
    data = get_json(f"https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage={limit}")
    return {"status": "ok", "items": _hn_items(data)}


def fetch_lobsters(cfg):
    data = get_json("https://lobste.rs/hottest.json")
    items = []
    for s in data[: cfg.get("fetch_limit", 30)]:
        items.append(make_item(
            s.get("title", ""), s.get("url") or s.get("short_id_url"),
            (s.get("score") or 0) + (s.get("comment_count") or 0) // 2,
            f"{s.get('score', 0)}pt / {s.get('comment_count', 0)}コメント",
            s.get("created_at"), s.get("short_id_url"),
            extra=", ".join(s.get("tags", [])[:4]),
        ))
    return {"status": "ok", "items": items}


def fetch_github_trending(cfg):
    html = http_get("https://github.com/trending?since=daily")
    items = []
    for block in html.split('<article class="Box-row"')[1:]:
        m = re.search(r'<h2[^>]*>\s*<a[^>]*\shref="/([^"]+)"', block)
        if not m:
            continue
        repo = m.group(1)
        desc = re.search(r'<p class="col-9[^"]*">\s*(.*?)\s*</p>', block, re.S)
        lang = re.search(r'itemprop="programmingLanguage">([^<]+)<', block)
        today = re.search(r"([\d,]+)\s+stars?\s+today", block)
        total = re.search(r'/stargazers"[^>]*>\s*(?:<[^>]+>\s*)*([\d,]+)', block, re.S)
        stars_today = int(today.group(1).replace(",", "")) if today else 0
        total_stars = total.group(1) if total else "?"
        label = f"+{stars_today} stars today / 計{total_stars}"
        if lang:
            label += f" / {lang.group(1)}"
        items.append(make_item(
            repo, f"https://github.com/{repo}", stars_today, label,
            excerpt=clip(desc.group(1) if desc else "", 200),
            extra=lang.group(1) if lang else "",
        ))
    if not items:
        raise RuntimeError("GitHub Trending のHTML解析が0件 (ページ構造変更の可能性)")
    return {"status": "ok", "items": items[: cfg.get("fetch_limit", 30)]}


def fetch_devto(cfg):
    limit = min(cfg.get("fetch_limit", 30), 30)
    data = get_json(f"https://dev.to/api/articles?top=1&per_page={limit}")
    items = []
    for a in data:
        items.append(make_item(
            a.get("title", ""), a.get("url"),
            (a.get("positive_reactions_count") or 0) + (a.get("comments_count") or 0),
            f"{a.get('positive_reactions_count', 0)}リアクション / {a.get('comments_count', 0)}コメント",
            a.get("published_at"), a.get("url"),
            excerpt=clip(a.get("description", ""), 200),
            extra=", ".join((a.get("tag_list") or [])[:4]),
        ))
    return {"status": "ok", "items": items}


ATOM_NS = {"a": "http://www.w3.org/2005/Atom"}

TECHMEME_PML = re.compile(r'pml="(\d{6}p\d+)"')


def _techmeme_items(html, dates=None):
    """Parse the Techmeme front page. Page order is the editorial ranking
    and the site exposes no counts, so position becomes the engagement
    signal. `dates` maps permalink ids to ISO datetimes (from the RSS feed)."""
    dates = dates or {}
    chunks = TECHMEME_PML.split(html)
    stories = []
    for k in range(1, len(chunks) - 1, 2):
        pml, body = chunks[k], chunks[k + 1]
        m = re.search(r'<A[^>]*CLASS="ourh"[^>]*HREF="([^"]+)"[^>]*>(.*?)</A>',
                      body, re.S | re.I)
        if not m:
            continue  # pml spans without an ourh headline are cluster sub-links
        cites = re.findall(r"<CITE>(.*?)</CITE>", chunks[k - 1], re.S | re.I)
        # byline reads "Author / Outlet:"; keep the outlet as the chip
        outlet = clip(cites[-1], 120).rstrip(":").split("/")[-1].strip() if cites else ""
        # clip() collapses whitespace before unescaping, so the leading
        # "&nbsp; &mdash;" separator survives as "\xa0 —" — strip it here
        excerpt = clip(body[m.end():].split("</DIV>")[0], 200).lstrip("—– \xa0")
        stories.append((pml, m.group(1), m.group(2), outlet, excerpt))
    items = []
    for pos, (pml, url, headline, outlet, excerpt) in enumerate(stories):
        items.append(make_item(
            headline, url, len(stories) - pos, "",
            dates.get(pml),
            f"https://www.techmeme.com/{pml[:6]}/{pml[6:]}#a{pml}",
            excerpt=excerpt, extra=outlet,
        ))
    return items


def fetch_techmeme(cfg):
    html = http_get("https://www.techmeme.com/")
    dates = {}
    try:
        for f in _rss_items(http_get("https://www.techmeme.com/feed.xml")):
            m = re.search(r"/(\d{6})/(p\d+)", f.get("guid") or f.get("link") or "")
            if m and f.get("pubDate"):
                dates[m.group(1) + m.group(2)] = parsedate_to_datetime(f["pubDate"]).isoformat()
    except Exception:  # noqa: BLE001 - dates only affect freshness; the page suffices
        pass
    items = _techmeme_items(html, dates)
    if not items:
        raise RuntimeError("Techmeme のHTML解析が0件 (ページ構造変更の可能性)")
    return {"status": "ok", "items": items[: cfg.get("fetch_limit", 30)]}


def _hf_items(data, limit):
    items = []
    for p in data[:limit]:
        paper = p.get("paper") or {}
        pid = paper.get("id") or ""
        if not pid:
            continue
        url = f"https://huggingface.co/papers/{pid}"
        upvotes = paper.get("upvotes") or 0
        comments = p.get("numComments") or 0
        items.append(make_item(
            p.get("title") or paper.get("title", ""), url,
            upvotes + comments // 2,
            f"▲{upvotes} / {comments}コメント",
            paper.get("submittedOnDailyAt") or p.get("publishedAt"),
            url,
            excerpt=clip(paper.get("ai_summary") or paper.get("summary") or "", 200),
        ))
    return items


def fetch_hfpapers(cfg):
    limit = cfg.get("fetch_limit", 30)
    data = get_json(f"https://huggingface.co/api/daily_papers?limit={limit}")
    items = _hf_items(data, limit)
    if not items:
        # The daily list flips at UTC midnight and can be briefly empty;
        # fall back to the previous UTC day instead of failing the source.
        yday = (datetime.now(timezone.utc) - timedelta(days=1)).strftime("%Y-%m-%d")
        data = get_json(f"https://huggingface.co/api/daily_papers?date={yday}&limit={limit}")
        items = _hf_items(data, limit)
    if not items:
        raise RuntimeError("Daily Papers が0件")
    return {"status": "ok", "items": items}


# The unauthenticated RSS endpoint enforces a small per-window quota and
# reports it on every response (x-ratelimit-remaining / -reset), so all
# reddit.com requests are serialized through one gate that waits out the
# window once the quota is spent — even though callers run in thread pools.
_REDDIT_GATE = threading.Lock()
_REDDIT_SPACING = 5.0
_REDDIT_MAX_WAIT = 90.0
_reddit_next = [0.0]


def _reddit_schedule(headers):
    """Set the earliest time for the next reddit request from the response's
    quota headers; falls back to steady spacing when they are absent."""
    delay = _REDDIT_SPACING
    try:
        if headers is not None and float(headers.get("x-ratelimit-remaining") or 1) < 1:
            delay = max(delay, min(float(headers.get("x-ratelimit-reset") or 0) + 1,
                                   _REDDIT_MAX_WAIT))
    except ValueError:
        pass
    _reddit_next[0] = time.monotonic() + delay


def _reddit_get(url):
    """GET a reddit.com URL, or return "" if the quota stays exhausted."""
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    for _ in range(3):
        with _REDDIT_GATE:
            wait = _reddit_next[0] - time.monotonic()
            if wait > 0:
                time.sleep(wait)
            try:
                with urllib.request.urlopen(req, timeout=TIMEOUT) as res:
                    body = res.read().decode("utf-8", errors="replace")
                    _reddit_schedule(res.headers)
                    return body
            except urllib.error.HTTPError as e:
                if e.code != 429:
                    raise
                _reddit_schedule(e.headers)
    return ""


def _reddit_items(xml_text, sub):
    """Parse a subreddit top listing (Atom). The RSS carries no scores;
    entry order is Reddit's own top-of-day ranking, so position becomes
    the engagement signal."""
    root = safe_xml(xml_text)
    entries = root.findall("a:entry", ATOM_NS)
    items = []
    for rank, e in enumerate(entries):
        link = e.find("a:link", ATOM_NS)
        permalink = link.get("href") if link is not None else ""
        if not permalink:
            continue
        content = e.findtext("a:content", "", ATOM_NS)
        m = re.search(r'<a href="([^"]+)">\s*\[link\]', content)
        url = unescape(m.group(1)) if m else permalink
        # self-posts carry their body before the "submitted by" boilerplate
        body = re.sub(r"submitted by\s.*", "", content, flags=re.S)
        items.append(make_item(
            e.findtext("a:title", "", ATOM_NS), url,
            len(entries) - rank, "",
            e.findtext("a:published", "", ATOM_NS) or None,
            permalink,
            excerpt=clip(body, 200),
            extra=f"r/{sub}",
        ))
    return items


def fetch_reddit(cfg):
    limit = min(cfg.get("fetch_limit", 30), 25)
    items, seen_urls = [], set()
    for sub in cfg.get("subreddits", ["programming"]):
        feed = _reddit_get(f"https://www.reddit.com/r/{sub}/top/.rss?t=day&limit={limit}")
        if not feed:
            raise RuntimeError(f"r/{sub} のRSSが429続き (rate limit)")
        for it in _reddit_items(feed, sub):
            if it["comments_url"] in seen_urls:
                continue
            seen_urls.add(it["comments_url"])
            items.append(it)
    items.sort(key=lambda x: x["engagement"], reverse=True)
    return {"status": "ok", "items": items[: cfg.get("fetch_limit", 30)]}


def safe_xml(xml_text):
    # Entity-expansion (billion laughs) and XXE both require a DTD; feeds
    # from these services never legitimately contain one, so reject outright
    # instead of pulling in defusedxml as a dependency. CDATA is skipped
    # first: a changelog entry quoting "<!DOCTYPE html>" in its body is text,
    # not a declaration.
    if re.search(r"<!\s*(DOCTYPE|ENTITY)", re.sub(r"<!\[CDATA\[.*?\]\]>", "", xml_text, flags=re.S), re.I):
        raise RuntimeError("XML に DTD 宣言が含まれるため解析を拒否")
    return ET.fromstring(xml_text)


def _rss_items(xml_text):
    root = safe_xml(xml_text)
    for el in root.iter():
        if el.tag.endswith("}item") or el.tag == "item":
            fields = {}
            for c in el:
                tag = c.tag.split("}")[-1]
                if tag not in fields:
                    fields[tag] = c.text or ""
            yield fields


def fetch_hatena(cfg):
    items, seen_urls = [], set()
    for cat in cfg.get("hatena_categories", ["it"]):
        url = ("https://b.hatena.ne.jp/hotentry.rss" if cat == "all"
               else f"https://b.hatena.ne.jp/hotentry/{cat}.rss")
        for f in _rss_items(http_get(url)):
            link = f.get("link", "")
            if not link or link in seen_urls:
                continue
            seen_urls.add(link)
            count = int(f.get("bookmarkcount") or 0)
            items.append(make_item(
                f.get("title", ""), link, count, f"{count} users",
                f.get("date") or None,
                f"https://b.hatena.ne.jp/entry/{link}",
                excerpt=clip(f.get("description", ""), 200),
                extra=f.get("subject", ""),
            ))
    items.sort(key=lambda x: x["engagement"], reverse=True)
    return {"status": "ok", "items": items[: cfg.get("fetch_limit", 30)]}


def fetch_zenn(cfg):
    limit = cfg.get("fetch_limit", 30)
    data = get_json(f"https://zenn.dev/api/articles?order=daily&count={limit}")
    items = []
    for a in data.get("articles", []):
        liked = a.get("liked_count") or 0
        bookmarked = a.get("bookmarked_count") or 0
        items.append(make_item(
            a.get("title", ""), f"https://zenn.dev{a.get('path', '')}",
            liked + bookmarked,
            f"いいね{liked} / ブクマ{bookmarked}",
            a.get("published_at"),
        ))
    return {"status": "ok", "items": items}


def fetch_qiita(cfg):
    feed = http_get("https://qiita.com/popular-items/feed")
    root = safe_xml(feed)
    ns = {"a": "http://www.w3.org/2005/Atom"}
    entries = []
    for e in root.findall("a:entry", ns):
        link = e.find("a:link", ns)
        href = link.get("href") if link is not None else ""
        title = e.findtext("a:title", "", ns)
        published = e.findtext("a:published", "", ns)
        if href:
            entries.append((title, href, published))
    entries = entries[: min(cfg.get("fetch_limit", 30), 25)]

    token = os.environ.get("QIITA_ACCESS_TOKEN")
    headers = {"Authorization": f"Bearer {token}"} if token else None

    def detail(entry):
        title, href, published = entry
        m = re.search(r"/items/([0-9a-f]+)", href)
        likes = stocks = 0
        excerpt = ""
        if m:
            try:
                d = get_json(f"https://qiita.com/api/v2/items/{m.group(1)}", headers)
                likes = d.get("likes_count") or 0
                stocks = d.get("stocks_count") or 0
                excerpt = clip(d.get("body", ""), 200)
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
                pass  # keep the entry; it just scores low without counts
        return make_item(title, href, likes + stocks,
                         f"LGTM{likes} / ストック{stocks}", published, excerpt=excerpt)

    # Half the phase deadline, so a slow detail API costs Qiita some entries
    # instead of timing out the whole source.
    items = map_bounded(detail, entries, PHASE_DEADLINE / 2)
    return {"status": "ok", "items": [i for i in items if i is not PENDING]}


# --- backfill (--date) ------------------------------------------------------

BACKFILL_NOTE = "過去日付を照会できるAPIがないため取得不可"


def day_window(date_str):
    """Local-day [start, end) for date_str, as timezone-aware datetimes.

    A naive datetime's .astimezone() resolves the local offset in effect on
    that date, so this stays correct across a DST boundary.
    """
    start = datetime.strptime(date_str, "%Y-%m-%d").astimezone()
    return start, start + timedelta(days=1)


def fetch_hackernews_at(cfg, start, end):
    """Top stories submitted during the window.

    An empty query on /search ranks by Algolia's custom ranking, which for
    the HN index is points — the same popularity order as the front page.
    """
    query = urllib.parse.urlencode({
        "tags": "story",
        "numericFilters": (f"created_at_i>={int(start.timestamp())},"
                           f"created_at_i<{int(end.timestamp())}"),
        "hitsPerPage": cfg.get("fetch_limit", 30),
    })
    data = get_json(f"https://hn.algolia.com/api/v1/search?{query}")
    items = _hn_items(data)
    if not items:
        raise RuntimeError("該当期間の記事が0件")
    return {"status": "ok", "items": items}


def fetch_hfpapers_at(cfg, start, end):
    """The daily_papers API accepts a date filter, so past days are exact."""
    limit = cfg.get("fetch_limit", 30)
    date_str = start.strftime("%Y-%m-%d")
    data = get_json(f"https://huggingface.co/api/daily_papers?date={date_str}&limit={limit}")
    items = _hf_items(data, limit)
    if not items:
        return {"status": "skipped",
                "note": "この日のDaily Papersは0件 (土日祝は掲載なし)", "items": []}
    return {"status": "ok", "items": items}


BACKFILL_FETCHERS = {
    "hackernews": fetch_hackernews_at,
    "hfpapers": fetch_hfpapers_at,
}


# --- product updates --------------------------------------------------------

# Release notes of the tools the reader uses. Each product becomes one service
# of market "updates", fed by several feeds; a feed is stored under `extra`
# so the digest can name it. Entries older than updates_window_days are left
# out; entries with no per-entry date (Slack's monthly page) pass the window.

UPDATE_WINDOW_DAYS = 7
UPDATE_CONTENT_CLIP = 3000

CLAUDE_PLATFORM_URL = "https://platform.claude.com/docs/en/release-notes/overview"
CLAUDE_APPS_URL = "https://support.claude.com/en/articles/12138966-release-notes"
CLAUDE_BLOG_URL = "https://claude.com/blog"
CLAUDE_ARTICLE_URL = "https://claude.com/resources/articles/"
SLACK_HELP_URL = "https://slack.com/intl/en-gb/help/articles/115004846068-Slack-updates-and-changes"


def parse_date(text):
    """RFC 2822, ISO 8601 or "October 22, 2026" → aware datetime, else None."""
    if not text:
        return None
    text = text.strip()
    for parse in (
        lambda t: datetime.fromisoformat(t.replace("Z", "+00:00")),
        parsedate_to_datetime,
        lambda t: datetime.strptime(t, "%B %d, %Y"),
    ):
        try:
            dt = parse(text)
        except (ValueError, TypeError, IndexError):
            continue
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    return None


def _slug(text, limit=60):
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", text.lower())).strip("-")[:limit]


def _md_text(text):
    """Flatten markdown links and emphasis left after clip() stripped the HTML."""
    text = re.sub(r"!?\[([^\]]*)\]\([^)]*\)", r"\1", text)
    return re.sub(r"(\*\*|__)(.+?)\1", r"\2", text)


def _feed_entries(xml_text):
    """RSS <item> and Atom <entry> elements as dicts. Unlike _rss_items this
    keeps every <category> and reads an Atom link's href."""
    root = safe_xml(xml_text)
    for el in root.iter():
        if el.tag.split("}")[-1] not in ("item", "entry"):
            continue
        fields = {"categories": []}
        for c in el:
            tag = c.tag.split("}")[-1]
            if tag == "category":
                # WordPress wraps categories in CDATA with entities intact.
                fields["categories"].append(unescape(c.text or c.get("term") or "").strip())
            elif tag == "link" and not (c.text or "").strip():
                if c.get("rel", "alternate") == "alternate":
                    fields["link"] = c.get("href", "")
            elif tag not in fields:
                fields[tag] = c.text or ""
        yield fields


def _update_item(title, url, published, excerpt, content, source):
    item = make_item(title, url, 0, "",
                     published.astimezone(timezone.utc).isoformat() if published else None,
                     excerpt=_md_text(clip(excerpt, 200)), extra=source)
    item["content"] = _md_text(clip(content, UPDATE_CONTENT_CLIP))
    return item


def _rss_update_items(src, cutoff):
    """Entries of an RSS/Atom feed inside the window. Options: `categories`
    (keep only entries carrying one of them), `link` (regex the entry link
    must match, for feeds without categories), `skip_title` (regex),
    `title` (format with {title}), `extra` = "categories" (name the feed by
    the entry's categories), `pages` (WordPress ?paged=N, read until a page
    is older than the window)."""
    items = []
    allow = src.get("categories")
    link_re = src.get("link")
    skip = src.get("skip_title")
    for page in range(1, src.get("pages", 1) + 1):
        url = src["url"] if page == 1 else f"{src['url']}?paged={page}"
        entries = list(_feed_entries(http_get(url)))
        if not entries:
            break
        oldest = None
        for e in entries:
            published = parse_date(e.get("pubDate") or e.get("published")
                                   or e.get("updated") or e.get("date"))
            if published and (oldest is None or published < oldest):
                oldest = published
            title = clip(e.get("title", ""), 300)
            link = (e.get("link") or e.get("guid") or "").strip()
            cats = [c for c in e["categories"] if c]
            if (not link or (skip and re.search(skip, title))
                    or (link_re and not re.search(link_re, link))
                    or (allow and not set(cats) & set(allow))
                    or (published and published < cutoff)):
                continue
            if src.get("title"):
                title = src["title"].format(title=title)
            source = ", ".join(cats[:3]) if src.get("extra") == "categories" and cats else src["name"]
            desc = e.get("description") or e.get("summary") or ""
            items.append(_update_item(title, link, published, desc,
                                      e.get("encoded") or e.get("content") or desc, source))
        if oldest is not None and oldest < cutoff:
            break
    return items


def _github_release_items(releases, src, cutoff):
    """Stable releases inside the window; drafts and prereleases (Codex alphas,
    Orca mobile builds) are left out."""
    items = []
    for r in releases:
        if r.get("draft") or r.get("prerelease"):
            continue
        published = parse_date(r.get("published_at"))
        if published and published < cutoff:
            continue
        version = (r.get("name") or r.get("tag_name") or "").strip()
        body = r.get("body") or ""
        items.append(_update_item(f"{src['name']} {version}".strip(), r.get("html_url") or "",
                                  published, body, body, src["name"]))
    return items


def _github_update_items(src, cutoff):
    """Releases inside the window, reading further pages (`pages`, default 1)
    until a page ends before the window — prereleases can outnumber the
    stable releases many times over."""
    headers = {"Accept": "application/vnd.github+json"}
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    items = []
    for page in range(1, src.get("pages", 1) + 1):
        data = get_json(f"https://api.github.com/repos/{src['repo']}/releases"
                        f"?per_page={src.get('per_page', 20)}&page={page}", headers)
        if not data:
            break
        items.extend(_github_release_items(data, src, cutoff))
        oldest = min((parse_date(r.get("published_at")) for r in data if r.get("published_at")),
                     default=None)
        if oldest is None or oldest < cutoff:
            break
    return items


def _claude_platform_items(md, cutoff):
    """One item per dated section of the markdown page ("### October 22, 2026"
    followed by bullets), newest first; the anchor matches the rendered page."""
    items = []
    parts = re.split(r"^###\s+(.+?)\s*$", md, flags=re.M)
    for k in range(1, len(parts) - 1, 2):
        heading, body = parts[k].strip(), parts[k + 1]
        published = parse_date(heading)
        if published is None:
            continue
        if published < cutoff:
            break
        bullets = [clip(b, 600) for b in re.findall(r"^\*\s+(.+)$", body, flags=re.M)]
        if not bullets:
            continue
        items.append(_update_item(f"Claude Platform release notes ({heading})",
                                  f"{CLAUDE_PLATFORM_URL}#{_slug(heading)}", published,
                                  bullets[0], " ".join(bullets), "Platform"))
    return items


def _claude_apps_items(html, cutoff):
    """Entries sit under <h3 id>date</h3> as one all-bold title paragraph
    followed by description paragraphs; several entries can share a date."""
    items = []
    chunks = re.split(r'<h3[^>]*\bid="([^"]+)"[^>]*>(.*?)</h3>', html, flags=re.S)
    for k in range(1, len(chunks) - 2, 3):
        anchor, heading, section = chunks[k], clip(chunks[k + 1], 100), chunks[k + 2]
        published = parse_date(heading)
        if published is None:
            continue
        if published < cutoff:
            break
        entries, title, desc = [], None, []
        for raw in re.findall(r"<p>(.*?)</p>", section, flags=re.S):
            text = clip(raw, 1500)
            if not text:
                continue
            if re.fullmatch(r"\s*<b>.*?</b>\s*", raw, flags=re.S):
                if title:
                    entries.append((title, desc))
                title, desc = text, []
            elif title:
                desc.append(text)
        if title:
            entries.append((title, desc))
        for title, desc in entries:
            text = " ".join(desc)
            items.append(_update_item(title, f"{CLAUDE_APPS_URL}#{anchor}-{_slug(title)}",
                                      published, text, text, "Claude Apps"))
    return items


def _claude_blog_items(html, cutoff):
    """Posts of the claude.com blog listing. The page has no feed; its posts
    ride in the Next.js flight data as blogPost objects carrying slug, date
    (day only), category and excerpt. A listing with no post at all means the
    page changed shape, so it raises rather than reporting a quiet day."""
    chunks = re.findall(r'self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)', html)
    flight = "".join(json.loads(c) for c in chunks)
    decoder = json.JSONDecoder()
    posts, items = {}, []
    for m in re.finditer(r'\{"_id":"[^"]+","_type":"blogPost"', flight):
        try:
            post, _ = decoder.raw_decode(flight, m.start())
        except json.JSONDecodeError:
            continue
        if post.get("slug"):
            posts.setdefault(post["slug"], post)
    if not posts:
        raise ValueError("no blogPost in the claude.com blog listing")
    for slug, post in posts.items():
        published = parse_date(post.get("date"))
        if (post.get("externalUrl") or "product-updates" not in (post.get("categorySlugs") or [])
                or not published or published < cutoff):
            continue
        excerpt = post.get("excerpt") or ""
        items.append(_update_item(post.get("title", ""), CLAUDE_ARTICLE_URL + slug,
                                  published, excerpt, excerpt, "Blog"))
    return items


def _slack_help_items(html, months=2):
    """Feature entries (<h3 id>) of the newest `months` month sections (<h2>)
    of the help-centre changelog. Entries are dated by month only, so
    published_at stays None and the month goes into the feed name."""
    items = []
    body = html.split('class="article_body"', 1)[-1]
    for section in re.split(r"<h2[^>]*>", body)[1:months + 1]:
        month = clip(section.split("</h2>", 1)[0], 40)
        for m in re.finditer(r'<h3[^>]*\bid="([^"]+)"[^>]*>(.*?)</h3>(.*?)(?=<h3|\Z)',
                             section, flags=re.S):
            title = clip(m.group(2), 300)
            if not title:
                continue
            desc = clip(re.split(r"<div|<footer|</article", m.group(3), maxsplit=1)[0], UPDATE_CONTENT_CLIP)
            items.append(_update_item(title, f"{SLACK_HELP_URL}#{m.group(1)}", None,
                                      desc, desc, f"What's new · {month}"))
    return items


UPDATE_FETCHERS = {
    "rss": _rss_update_items,
    "github": _github_update_items,
    "claude_platform": lambda src, cutoff: _claude_platform_items(
        http_get(CLAUDE_PLATFORM_URL + ".md"), cutoff),
    "claude_apps": lambda src, cutoff: _claude_apps_items(http_get(CLAUDE_APPS_URL), cutoff),
    "claude_blog": lambda src, cutoff: _claude_blog_items(http_get(CLAUDE_BLOG_URL), cutoff),
    "slack_help": lambda src, cutoff: _slack_help_items(http_get(SLACK_HELP_URL)),
}

UPDATE_PRODUCTS = [
    {"id": "claude", "label": "Claude", "sources": [
        {"kind": "github", "repo": "anthropics/claude-code", "name": "Claude Code"},
        {"kind": "claude_platform", "name": "Platform"},
        {"kind": "claude_apps", "name": "Claude Apps"},
        # Enterprise and vertical launches (legal, finance) are announced only here.
        {"kind": "claude_blog", "name": "Blog"},
    ]},
    {"id": "openai", "label": "OpenAI", "sources": [
        # Alphas ship several times a day, so look further back for the stable ones.
        {"kind": "github", "repo": "openai/codex", "name": "Codex CLI", "per_page": 40},
        # The CLI releases also appear here without a body; GitHub covers them.
        {"kind": "rss", "url": "https://developers.openai.com/codex/changelog/rss.xml",
         "name": "Codex / ChatGPT", "skip_title": r"^Codex CLI Release:"},
        # The newsroom mixes customer stories and research in; Product is the launches.
        {"kind": "rss", "url": "https://openai.com/news/rss.xml", "name": "News",
         "categories": ["Product"]},
    ]},
    {"id": "devin", "label": "Devin", "sources": [
        {"kind": "rss", "url": "https://docs.devin.ai/release-notes/overview/rss.xml",
         "name": "Release notes", "title": "Devin release notes ({title})"},
        # Launches such as Devin Review 2.0 are announced only here; Product
        # leaves out the engineering posts and customer stories.
        {"kind": "rss", "url": "https://devin.ai/rss.xml", "name": "Blog",
         "categories": ["product"]},
    ]},
    {"id": "cursor", "label": "Cursor", "sources": [
        {"kind": "rss", "url": "https://cursor.com/changelog/rss.xml", "name": "Changelog"},
        # Grok Bot and model availability are announced here, not in the changelog.
        {"kind": "rss", "url": "https://forum.cursor.com/c/announcements/11.rss", "name": "Forum"},
    ]},
    {"id": "github_changelog", "label": "GitHub", "sources": [
        # 10 entries per page; a busy week needs a few pages.
        {"kind": "rss", "url": "https://github.blog/changelog/feed/", "name": "Changelog",
         "pages": 4, "extra": "categories"},
    ]},
    {"id": "orca", "label": "Orca", "sources": [
        {"kind": "github", "repo": "stablyai/orca", "name": "Orca"},
    ]},
    {"id": "slack", "label": "Slack", "sources": [
        {"kind": "slack_help", "name": "What's new"},
        {"kind": "rss", "url": "https://docs.slack.dev/changelog/rss.xml", "name": "Platform"},
        # New products (Slack Frontline, the Slack Code API) are announced only
        # here. The feed has no categories and is mostly evergreen SEO posts,
        # so keep the news / developers paths; the monthly Feature Drop recaps
        # the help-centre entries already collected.
        {"kind": "rss", "url": "https://slack.com/blog/rss", "name": "Blog",
         "link": r"^https://slack\.com/blog/(news|developers)/", "skip_title": r"^Slack Feature Drop"},
    ]},
]


def placed_update_urls(cfg, date):
    """URLs already written to an `updates` block of the site's run files —
    the source of truth for what the digest has shown, so a run carries only
    what appeared since the previous one. Every file, not just the latest
    days: an undated entry (Slack's help page lists two months) never leaves
    the window, so a shorter lookback shows it again. The file of `date`
    itself is skipped: a same-day re-run overwrites it and must keep what it
    placed."""
    repo = cfg.get("site_repo")
    if not repo:
        return set()
    runs = Path(repo).expanduser() / "apps" / "trends" / "src" / "content" / "runs"
    if not runs.is_dir():
        return set()
    urls = set()
    for path in runs.glob("*.json"):
        if path.stem == date:
            continue
        try:
            run = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        for product in run.get("updates", []):
            urls.update(it.get("url", "") for it in product.get("items", []))
    return urls


def update_cutoff(cfg, now=None):
    """Start of the window, floored to midnight UTC so day-dated entries
    (release-note pages) on the boundary day are kept."""
    now = now or datetime.now(timezone.utc)
    days = cfg.get("updates_window_days", UPDATE_WINDOW_DAYS)
    return (now - timedelta(days=days)).replace(hour=0, minute=0, second=0, microsecond=0)


def fetch_updates(product, cfg):
    """Run every feed of one product. A failed feed is named in the note
    while the others still count; only all feeds failing fails the product."""
    cutoff = update_cutoff(cfg)
    items, failed, urls = [], [], set()
    for src in product["sources"]:
        try:
            fetched = UPDATE_FETCHERS[src["kind"]](src, cutoff)
        except Exception as e:  # noqa: BLE001 - isolate one feed of the product
            failed.append(f"{src['name']} ({type(e).__name__}: {e})")
            continue
        for it in fetched:
            if it["url"] not in urls:
                urls.add(it["url"])
                items.append(it)
    if failed and len(failed) == len(product["sources"]):
        raise RuntimeError("; ".join(failed))
    # UTC ISO strings, so the lexicographic order is chronological; undated last.
    items.sort(key=lambda x: x.get("published_at") or "", reverse=True)
    note = f"取得失敗: {'; '.join(failed)}" if failed else ""
    return {"status": "ok", "note": note, "items": items}


SERVICES = [
    {"id": "hackernews", "label": "Hacker News", "market": "global", "fetch": fetch_hackernews},
    {"id": "lobsters", "label": "Lobsters", "market": "global", "fetch": fetch_lobsters},
    {"id": "reddit", "label": "Reddit", "market": "global", "fetch": fetch_reddit},
    {"id": "github", "label": "GitHub Trending", "market": "global", "fetch": fetch_github_trending},
    {"id": "devto", "label": "dev.to", "market": "global", "fetch": fetch_devto},
    {"id": "techmeme", "label": "Techmeme", "market": "global", "fetch": fetch_techmeme},
    {"id": "hfpapers", "label": "Hugging Face Daily Papers", "market": "global", "fetch": fetch_hfpapers},
    {"id": "hatena", "label": "はてなブックマーク", "market": "japan", "fetch": fetch_hatena},
    {"id": "zenn", "label": "Zenn", "market": "japan", "fetch": fetch_zenn},
    {"id": "qiita", "label": "Qiita", "market": "japan", "fetch": fetch_qiita},
] + [
    {"id": p["id"], "label": p["label"], "market": "updates", "fetch": partial(fetch_updates, p)}
    for p in UPDATE_PRODUCTS
]


# --- discussion comments ------------------------------------------------------

COMMENT_LIMIT = 8
COMMENT_CLIP = 300


def fetch_hn_comments(item):
    m = re.search(r"id=(\d+)", item.get("comments_url") or "")
    if not m:
        return []
    data = get_json(f"https://hn.algolia.com/api/v1/items/{m.group(1)}")
    out = []
    for child in data.get("children") or []:
        text = clip(child.get("text") or "", COMMENT_CLIP)
        if text:
            out.append(text)
        if len(out) >= COMMENT_LIMIT:
            break
    return out


def fetch_lobsters_comments(item):
    m = re.search(r"/s/([0-9a-z]+)", item.get("comments_url") or "")
    if not m:
        return []
    data = get_json(f"https://lobste.rs/s/{m.group(1)}.json")
    out = []
    for comment in data.get("comments") or []:
        text = clip(comment.get("comment_plain") or comment.get("comment") or "", COMMENT_CLIP)
        if text:
            out.append(text)
        if len(out) >= COMMENT_LIMIT:
            break
    return out


def fetch_hatena_comments(item):
    # jsonlite returns the latest bookmarks; commented ones are a minority,
    # so scan the whole page and keep the first COMMENT_LIMIT with text.
    url = "https://b.hatena.ne.jp/entry/jsonlite/?url=" + urllib.parse.quote(item["url"], safe="")
    data = get_json(url)
    out = []
    for bookmark in (data or {}).get("bookmarks") or []:
        text = clip(bookmark.get("comment") or "", COMMENT_CLIP)
        if text:
            out.append(text)
        if len(out) >= COMMENT_LIMIT:
            break
    return out


def fetch_reddit_comments(item):
    url = (item.get("comments_url") or "").rstrip("/")
    if "reddit.com" not in url:
        return []
    feed = _reddit_get(f"{url}/.rss?limit={COMMENT_LIMIT * 2}")
    if not feed:
        return []
    out = []
    for e in safe_xml(feed).findall("a:entry", ATOM_NS):
        # entries mix the post itself (t3_) with comments (t1_)
        if not e.findtext("a:id", "", ATOM_NS).startswith("t1_"):
            continue
        text = clip(e.findtext("a:content", "", ATOM_NS), COMMENT_CLIP)
        if text:
            out.append(text)
        if len(out) >= COMMENT_LIMIT:
            break
    return out


COMMENT_FETCHERS = {
    "hackernews": fetch_hn_comments,
    "lobsters": fetch_lobsters_comments,
    "hatena": fetch_hatena_comments,
    "reddit": fetch_reddit_comments,
}


def _attach(services, fetchers, top_n, key):
    """Run per-item fetchers over the top items of matching services and
    store truthy results under `key`. Failures leave the item untouched;
    enrichment is best-effort by design."""
    if top_n <= 0:
        return

    jobs = []
    for svc in services:
        fetcher = fetchers.get(svc["id"])
        if fetcher is None or svc["status"] != "ok":
            continue
        jobs.extend((fetcher, item) for item in svc["items"][:top_n])

    def run_job(job):
        fetcher, item = job
        try:
            return fetcher(item)
        except Exception:  # noqa: BLE001 - enrichment is best-effort
            return None

    results = map_bounded(run_job, jobs, PHASE_DEADLINE)
    for (_, item), value in zip(jobs, results):
        if value and value is not PENDING:
            item[key] = value


def attach_comments(services, cfg):
    _attach(services, COMMENT_FETCHERS, cfg.get("comments_top_n", 10), "comments")


# --- article content --------------------------------------------------------

# Sources without a comment fetcher get the article body instead, so the
# digest can summarize the article itself at the same depth.

CONTENT_CLIP = 2000


def fetch_github_content(item):
    m = re.search(r"github\.com/([^/?#]+/[^/?#]+)", item["url"] or "")
    if not m:
        return ""
    text = http_get(f"https://api.github.com/repos/{m.group(1)}/readme",
                    headers={"Accept": "application/vnd.github.raw+json"})
    return clip(text, CONTENT_CLIP)


def fetch_devto_content(item):
    m = re.search(r"dev\.to/([^/?#]+/[^/?#]+)", item["url"] or "")
    if not m:
        return ""
    data = get_json(f"https://dev.to/api/articles/{m.group(1)}")
    return clip(data.get("body_markdown") or "", CONTENT_CLIP)


def fetch_zenn_content(item):
    m = re.search(r"zenn\.dev/[^/]+/articles/([^/?#]+)", item["url"] or "")
    if not m:
        return ""
    data = get_json(f"https://zenn.dev/api/articles/{m.group(1)}")
    return clip((data.get("article") or {}).get("body_html") or "", CONTENT_CLIP)


def fetch_qiita_content(item):
    m = re.search(r"/items/([0-9a-f]+)", item["url"] or "")
    if not m:
        return ""
    token = os.environ.get("QIITA_ACCESS_TOKEN")
    headers = {"Authorization": f"Bearer {token}"} if token else None
    data = get_json(f"https://qiita.com/api/v2/items/{m.group(1)}", headers)
    return clip(data.get("body") or "", CONTENT_CLIP)


def fetch_hfpapers_content(item):
    m = re.search(r"papers/([^/?#]+)", item["url"] or "")
    if not m:
        return ""
    data = get_json(f"https://huggingface.co/api/papers/{m.group(1)}")
    return clip(data.get("summary") or "", CONTENT_CLIP)


CONTENT_FETCHERS = {
    "github": fetch_github_content,
    "devto": fetch_devto_content,
    "zenn": fetch_zenn_content,
    "qiita": fetch_qiita_content,
    "hfpapers": fetch_hfpapers_content,
}


def attach_article_content(services, cfg):
    _attach(services, CONTENT_FETCHERS, cfg.get("articles_top_n", 10), "content")


# --- scoring / state --------------------------------------------------------


def add_base_scores(items, now):
    """base_score = engagement percentile within the service batch (75%)
    + freshness decay (25%), on a 0-100 scale. Tied engagements share the
    mean percentile of their rank range so ties (common on low-count
    sources) cannot arbitrarily invert the source's own ordering. Interest
    weighting is applied later by Claude using the profile."""
    n = len(items)
    if n == 0:
        return
    order = sorted(range(n), key=lambda i: items[i]["engagement"])
    i = 0
    while i < n:
        j = i
        while j + 1 < n and items[order[j + 1]]["engagement"] == items[order[i]]["engagement"]:
            j += 1
        pct = ((i + j) / 2) / (n - 1) if n > 1 else 1.0
        for idx in (order[k] for k in range(i, j + 1)):
            h = hours_ago(items[idx].get("published_at"), now)
            fresh = (0.75 if h is None else
                     1.0 if h < 6 else 0.9 if h < 12 else
                     0.75 if h < 24 else 0.55 if h < 48 else 0.35)
            items[idx]["base_score"] = round(100 * (0.75 * pct + 0.25 * fresh))
        i = j + 1


def apply_seen(items, seen, today):
    for it in items:
        first = seen.get(it["url"])
        it["seen_before"] = bool(first and first < today)
        if not first:
            seen[it["url"]] = today


def bootstrap(state_dir, skill_dir):
    state_dir.mkdir(parents=True, exist_ok=True)
    created = []
    for name, default in (("config.json", "default-config.json"),
                          ("profile.md", "default-profile.md")):
        dst = state_dir / name
        if not dst.exists():
            shutil.copy(skill_dir / "assets" / default, dst)
            created.append(name)
    return created


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--skill-dir", required=True, type=Path)
    parser.add_argument("--state-dir", default=STATE_DIR_DEFAULT, type=Path)
    parser.add_argument("--date", help="過去日付を遡って取得 (YYYY-MM-DD)")
    parser.add_argument("--force", action="store_true",
                        help="--date で既存の raw.json を上書きする")
    args = parser.parse_args()

    created = bootstrap(args.state_dir, args.skill_dir)
    config_path = args.state_dir / "config.json"
    try:
        cfg = json.loads(config_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        return f"config.json が不正な JSON です ({config_path}): {e}"
    disabled = set(cfg.get("disabled_sources", []))
    unknown = sorted(disabled - {s["id"] for s in SERVICES})
    if unknown:
        print(f"WARNING: disabled_sources に未知の id があります: {', '.join(unknown)}")
    # Left out of the run rather than reported as skipped: a skipped service
    # still renders a notice on the site, a disabled one must not show at all.
    active = [s for s in SERVICES if s["id"] not in disabled]

    today = datetime.now().astimezone().strftime("%Y-%m-%d")
    target = args.date or today
    try:
        window = day_window(target)
    except ValueError:
        return f"--date は YYYY-MM-DD 形式で指定してください: {args.date}"
    # Asking for today by date is just a normal run; only the past needs the
    # reduced source set.
    backfill = target < today

    # Freshness is measured against the end of the target day so that a
    # backfilled run scores the same way the live run would have.
    now = window[1] if backfill else datetime.now(timezone.utc)
    run_dir = args.state_dir / "runs" / target
    raw_path = run_dir / "raw.json"
    if backfill and raw_path.exists() and not args.force:
        return (f"{raw_path} が既に存在します。全ソース揃った実行結果を"
                "縮小版で潰さないよう中断しました。上書きするには --force を付けてください")
    run_dir.mkdir(parents=True, exist_ok=True)

    seen_path = args.state_dir / "seen.json"
    seen = json.loads(seen_path.read_text(encoding="utf-8")) if seen_path.exists() else {}
    placed = placed_update_urls(cfg, target)

    def run(svc):
        fetch = BACKFILL_FETCHERS.get(svc["id"]) if backfill else svc["fetch"]
        if fetch is None:
            return {"status": "skipped", "note": BACKFILL_NOTE, "items": []}
        try:
            return fetch(cfg, *window) if backfill else fetch(cfg)
        except Exception as e:  # noqa: BLE001 - isolate any source failure
            return {"status": "error", "note": f"{type(e).__name__}: {e}", "items": []}

    timeout_note = f"{PHASE_DEADLINE:.0f}秒以内に取得が終わらず打ち切り"
    results = [
        {"status": "error", "note": timeout_note, "items": []} if res is PENDING else res
        for res in map_bounded(run, active, PHASE_DEADLINE)
    ]

    keep = cfg.get("items_per_service", 10) * 2
    services = []
    dropped = {}
    for svc, res in zip(active, results):
        items = res.get("items", [])
        if svc["market"] == "updates":
            # Release notes carry no engagement, so there is no score; the
            # order stays newest first. An entry already placed in a run file
            # is dropped, which leaves exactly what appeared since the
            # previous run. The seen history is left alone: the run files
            # are the record.
            fresh = [it for it in items if it["url"] not in placed]
            dropped[svc["id"]] = len(items) - len(fresh)
            items = fresh
            for it in items:
                it["base_score"] = 0
                it["seen_before"] = False
        else:
            add_base_scores(items, now)
            items.sort(key=lambda x: x.get("base_score", 0), reverse=True)
            items = items[:keep]
            apply_seen(items, seen, target)
        services.append({
            "id": svc["id"], "label": svc["label"], "market": svc["market"],
            "status": res["status"], "note": res.get("note", ""), "items": items,
        })

    attach_comments(services, cfg)
    attach_article_content(services, cfg)

    raw_path.write_text(json.dumps({
        "date": target,
        "fetched_at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "backfill": backfill,
        "items_per_service": cfg.get("items_per_service", 10),
        "services": services,
    }, ensure_ascii=False, indent=1), encoding="utf-8")

    # seen.json is written only after raw.json succeeds: URLs marked seen
    # without a surviving raw file would never surface in any digest. A
    # backfill never writes it — recording a past date out of order would
    # rewrite "first seen" for URLs later runs already claimed.
    if not backfill:
        if len(seen) > 8000:
            seen = dict(sorted(seen.items(), key=lambda kv: kv[1], reverse=True)[:6000])
        seen_path.write_text(json.dumps(seen, ensure_ascii=False), encoding="utf-8")

    if created:
        print(f"BOOTSTRAPPED: {', '.join(created)} を {args.state_dir} に作成 (要ユーザー確認)")
    if backfill:
        print(f"BACKFILL: {target} を遡って取得 (対応ソースのみ。他は skipped)")
    if disabled - set(unknown):
        print(f"DISABLED: {', '.join(sorted(disabled - set(unknown)))} (config.json の disabled_sources)")
    for s in services:
        note = f" — {s['note']}" if s["note"] else ""
        if dropped.get(s["id"]):
            note = f" (掲載済み {dropped[s['id']]} 件を除外){note}"
        print(f"{s['id']:<16} {s['status']:<8} {len(s['items']):>3} items{note}")
    print(f"raw: {raw_path}")
    print(f"run_dir: {run_dir}")

    # Partial failures are tolerated by design, but a run that produced
    # nothing to digest must fail loudly. Backfill deliberately skips most
    # sources, so judge it on the ones it actually attempted.
    attempted = [s for s in services if s["status"] != "skipped"]
    if not attempted or all(s["status"] == "error" for s in attempted):
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
