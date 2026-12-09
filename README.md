# ATP Tour Data Center · ATP 男子职业网球数据中心

**Live:** <https://moonquake2004.github.io/atp-tour-dashboard/>

An independent, open-source, **bilingual (English / 简体中文)** interactive analytics platform for
the **ATP Tour** — singles world rankings, multi-season surface trajectories, 5-axis player radar,
AI match predictor, any-vs-any head-to-head lab, Legends Vault, deep clutch/surface leaderboards,
and interactive tournament bracket trees.

Data pipeline built with the **Python standard library** (plus SQLite export via `pyscripts/export_sqlite.py`);
frontend built with zero-dependency **vanilla ES modules + custom SVG telemetry**.

---

## Interactive Data Center (`web/` & `docs/`)

The dashboard uses progressive lazy-loading over the committed `/data/*.json` snapshots, featuring
a **Studio UI Motion** Championship Hardcourt Broadcast UI (`web/js/motion.js`), mobile-responsive
390px+ layout, instant `⌘K` / `/` global search, bilingual country localization, and live `双语 / 中文 / EN` switching:

- **Tactile Motion & Geometry (`studio-ui-motion`):** Zero-rerender 3D spring-tilt glass cards with pointer specular highlights, vertical mechanical `0–9` odometers, shared-layout sliding spring pills for navigation and filters, animated SVG radial gauges, and `prefers-reduced-motion` support.
- **Complete Paired Match Scores:** Tournament draws, daily match logs, and H2H timelines parse full paired set scores and tiebreak points (e.g. `6-7(4) 6-3 6-2`).

| View | 中文 | Contents |
| --- | --- | --- |
| `#overview` | 总览 | 12-col Hero Command Stage, Fanned Top-3 Contenders Stack, World No.1 spotlight, 2×2 concentric telemetry matrix with radial gauges, Top 10 table, and recent champions wall |
| `#rankings` | 排名战力 | Top 300 searchable/sortable rankings with bilingual nations + animated multi-season rank, points, and win % trajectory chart |
| `#players` | 球员实验室 | 5-axis surface & pedigree radar, season win % & ranking trajectories, Grand Slam & Titles honour wall, surface splits, and 2026 match log |
| `#h2h` | 交手对比 | Any-vs-Any Top 300 H2H lab, dual 5-axis radar overlay, serve/return telemetry, surface bars, and meeting timeline |
| `#predict` | AI 预测 | Multi-factor ATP match predictor (Bo5 Grand Slam & Bo3 Tour) with auditable 5-step reasoning trail |
| `#analytics` | 深度榜单 | 9 official surface/season boards, Deep Telemetry (Hold+Break, Ace/DF, Tiebreak %, Decider %, Comeback %, Bagels, vs Top 10, vs Lefties), Form Index & Streaks, Career Leaders, and 18 ATP Legends Vault |
| `#calendar` | 赛程签表 | 2026/2027 tour calendar with official prize pools, estimated payouts, and interactive `QF→SF→F` bracket trees with Champion Path highlighting |

> The legacy Python static HTML generator (`pyscripts/build_site.py`) and local SQLite exporter (`pyscripts/export_sqlite.py` → `data/atp_tour.db`) remain available in `pyscripts/`.

---

## Data sources

**ATP's own site could not be used.** `www.atptour.com` answers every request with
`HTTP 403` behind a Cloudflare challenge — a plain `curl` and a scripted browser
both fail — and there is no public JSON API (`api.atptour.com` does not resolve).
Unlike the WTA, whose public feed powers the companion project, the ATP publishes
nothing an automated build can read.

This dashboard is therefore built from two sources that republish the official
data, both verified current at build time:

| Source | Used for | Notes |
| --- | --- | --- |
| **Tennis Explorer** | Rankings, complete results, event draws, player records | `robots.txt` permits everything read here (it excludes only `/redirect/`, `/terms-of-use/` and `/contact/`) |
| **Tennis Abstract** (Jeff Sackmann) | Official ranking cross-reference, Elo ratings | Its `/jsplayers/` and `/jsmatches/` paths are **disallowed by robots.txt** and are deliberately never requested |
| **Wikidata** | Chinese player names (property **P536** = ATP player id) | Matched by name, then normalised to Simplified Chinese |

### Career boards include retired champions

The career leaderboards answer "who has won the most", so they span both the
current ranking table and the retired greats — otherwise the list reads as an
active-players-only table and Federer's 103, Nadal's 92 and Sampras' 33 are
missing while Djokovic's 101 appears to lead.

Retired champions are discovered rather than guessed: profile slugs are
harvested from the tournament archive (where the source itself links each
player), then each candidate is confirmed by parsing the page, and a record is
kept only when the parsed **singles** title count clears 15.  A surname-only
lookup would have been wrong — `borg` resolves to Sofie Borg and `wawrinka` to a
different Wawrinka.

Titles are counted from the `single_*` rows of each player's title table: the
same table also carries `double_*` rows, and summing both had put the doubles
specialist Jonas Bjorkman (40) above Agassi.  Retired players appear only on the
career boards, marked with a "retired" badge — the season boards stay
active-only, since a retired player has no current-season record to rank.

### What each page contributes

| Page | Fields taken |
| --- | --- |
| `/ranking/atp-men/?page=N` | Rank, movement, name, country, points (50 per page) |
| `/results/?type=atp-single&year=&month=&day=` | Every completed match of the day, grouped under its event |
| `/<slug>/<year>/atp-men/` | Complete draw with round codes and titles; surface and prize money from the event header |
| `/player/<slug>/` | Country, height/weight, age and birthdate, handedness, career-high rank, W/L by season and surface, titles by season, portrait |

### Constraints that shaped the design

1. **The daily listing carries no surface and no round.** Surface and prize money
   appear only in an event's own header (`(74,292,561 €, grass, men)`), and the
   round appears only in the draw, so both are merged back into the calendar.
2. **Match rows are pairs.** Each match is two `<tr>` elements sharing an id stem
   (`s10` and `s10b`); the winner is the row whose id does *not* end in `b`. The
   `fRow` class that looks like a winner marker only appears on some rows, and the
   `<strong>` tag marks *the page's own player*, not the winner.
3. **Player slugs are not uniform.** Most are `<name>-<hash>` but some are a bare
   name, some carry a multi-part surname, and some end in an empty segment — so
   the **full slug** is the player id, because taking the last dash segment makes
   `reis-da-silva` and `dutra-da-silva` collide.
4. **Responses are occasionally truncated** (`IncompleteRead`). The HTTP layer
   reads in chunks over `http.client` and falls back to `curl`; without it a
   300-player run silently loses a handful of records.
5. **The source publishes no serve statistics** — no aces, double faults or
   first-serve percentages. Rather than invent them, the statistics panel is built
   from what the tour does publish: wins, win rate, titles, per-surface win rates
   and weekly ranking movement.

### Chinese localisation

| Dataset | Source |
| --- | --- |
| Player names | **Wikidata P536**, matched by folded token set so name order, accents and hyphens do not matter |
| Traditional → Simplified | **MediaWiki `zh-hans` variant converter** |
| Countries, tour events, rounds, surfaces, levels | Curated terminology tables |
| Challenger host cities | **Wikidata**, restricted to items that are actually cities |
| A minority of ranked players | Curated transliterations following each source language's conventions |

Anything still unmatched falls back to the English name rather than showing a
guess.

---

## Project layout

```
atp-dashboard/
├── pyscripts/                    Python pipeline (standard library only)
│   ├── wtalib.py                 HTTP client, politeness gate, TLS discovery, file helpers
│   ├── te.py                     Tennis Explorer client and every page parser
│   ├── atp_terms.py              Chinese terminology and curated transliterations
│   ├── fetch_rankings.py         official singles ranking
│   ├── fetch_players.py          biographies, season records, titles
│   ├── fetch_calendar.py         season calendar: dates, surface, prize
│   ├── fetch_results.py          day-by-day crawl → complete results + event registry
│   ├── fetch_events.py           complete per-event draws
│   ├── fetch_h2h.py              folds results into a pairwise index
│   ├── fetch_zh.py               Chinese names (Wikidata + variant conversion)
│   ├── derive.py                 leaderboards, and surface backfill from draws
│   ├── generate_data.py          → data/atp.js, atp-events.js, atp-h2h*.js
│   ├── render.py                 formatting and bilingual primitives
│   ├── templates.py              document shell, header, footer
│   ├── pages.py                  the seven panels and the detail page kinds
│   ├── build_site.py             → docs/ (pre-rendered pages + SEO files)
│   ├── verify.py                 snapshot integrity, incl. a W/L cross-check
│   ├── verify_dashboard.py       payload integrity
│   ├── check_links.py            verifies every internal link resolves
│   ├── build.py                  full refresh orchestrator
│   ├── refresh_rankings.py       weekly refresh (the whole pipeline)
│   └── serve.py                  threaded preview server
├── site-py/assets/               stylesheet and social card
├── data/                         generated snapshots (committed)
└── docs/                         generated site (served by GitHub Pages)
```

---

## Local development

Requires **Python 3.11+**. No packages to install.

```bash
# regenerate the payload and the site
python3 pyscripts/generate_data.py
python3 pyscripts/build_site.py

# preview (threaded; a page requests hundreds of portraits)
python3 pyscripts/serve.py            # http://127.0.0.1:4174
```

### Refreshing data

```bash
# full refresh: rankings, the season calendar, every result, the 300 player
# records, every draw and the site
python3 pyscripts/build.py

# weekly refresh: the same pipeline with the depth the schedule needs
# (player records re-fetched, results kept to the current season)
python3 pyscripts/refresh_rankings.py

# verify only
python3 pyscripts/verify.py && python3 pyscripts/verify_dashboard.py && python3 pyscripts/check_links.py
```

Every fetch step supports **resuming**: records already stored are not re-fetched,
so a run interrupted by a network hiccup can simply be repeated.

A refresh is only current if it includes the day-by-day results crawl.  A
rankings-only run leaves the results feed frozen at the last time that crawl
happened, which is exactly how the site once showed a month-old match list beside
a current ranking table.  The weekly job therefore runs the whole pipeline; it
re-fetches player records (their season W/L and title counts never move on their
own) and re-reads draws for events played in the last ten days, so a bracket
captured mid-tournament is completed once its later rounds exist.

Environment variables: `ATP_RANK_DEPTH` (300), `ATP_PLAYER_LIMIT` (300),
`ATP_MATCH_SEASONS` (4), `ATP_RESULT_SEASONS` (2), `ATP_EVENT_LIMIT` (400),
`ATP_RESULT_LIMIT` (1500), `ATP_H2H_MAX` (24), `ATP_PLAYER_WORKERS` (2),
`ATP_EVENT_WORKERS` (2).

The fetcher is deliberately polite: two concurrent requests with a 1.1-second
spacing gate and exponential backoff. Please keep the defaults modest.

---

## Deploying

Published with **GitHub Pages** from the `docs/` folder:

1. `python3 pyscripts/build_site.py` regenerates `docs/`.
2. Commit and push to the default branch.
3. **Settings → Pages** → *Deploy from a branch* → `main` / `/docs`.

`.github/workflows/refresh.yml` refreshes the rankings every Monday, when the ATP
publishes its new list.

---

## Interpretation notes

- **Ranking weeks.** The ATP publishes rankings on Mondays; the date shown is the
  week the snapshot belongs to.
- **Movement.** The arrow compares this week with the previous published week,
  exactly as the ranking table reports it.
- **Season W–L.** Counted from the official results. The verification suite
  cross-checks it against the win/loss table on each player's own page — two
  independently scraped sources — and requires them to agree.
- **Surface.** Taken from each event's own header, which is the only place the
  source states it. A handful of exhibition series publish no surface.
- **Titles.** Counted from the title table on each player's page, split into main
  tour and lower level.  Only the `single_*` rows count towards a singles title
  board; the table's `double_*` rows are the doubles tally.
- **Exhibitions.** The source lists exhibition and training series alongside tour
  events. They are excluded from the calendar, because they run intermittently all
  season and a "tournament" built from them would span hundreds of days.

## Licence and attribution

- **Code:** MIT — see [LICENSE](LICENSE).
- **Data:** not covered by the MIT licence. Rankings, results, draws and player
  records are republished from **Tennis Explorer** and **Tennis Abstract**, and
  ultimately originate with the **ATP**. Used here for non-commercial
  informational purposes with attribution. Chinese names come from **Wikidata**
  (CC0). Player portraits are loaded directly from the source's image host and are
  not redistributed.

This project is **not affiliated with the ATP**. For authoritative information
always consult [atptour.com](https://www.atptour.com).
