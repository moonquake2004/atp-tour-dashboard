#!/usr/bin/env python3
"""
Fetch and merge the ATP tour calendar via ESPN's public scoreboard API.

Preserves existing calendar metadata (surfaces, prize money, legacy paths)
and merges newly scheduled or completed tournaments from ESPN.

    python3 pyscripts/fetch_calendar.py
"""

from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone

import espn_atp
from wtalib import log, read_json, write_json

SLAM_SLUGS = {"australian-open", "french-open", "wimbledon", "us-open"}


def _slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", (name or "").lower()).strip("-") or "atp-event"


def _level_from_event(ev: dict, slug: str) -> str:
    if ev.get("major") or slug in SLAM_SLUGS or any(s in slug for s in SLAM_SLUGS):
        return "Grand Slam"
    if "finals" in slug or "next-gen" in slug:
        return "Tour Finals"
    if any(k in slug for k in ("davis-cup", "united-cup", "laver-cup")):
        return "Team Cup"
    return "ATP Tour"


def main() -> int:
    log("calendar", "Refreshing the ATP tour calendar via ESPN API…")

    existing = read_json("calendar.json", {"events": []}) or {"events": []}
    by_path: dict[str, dict] = {}
    by_key: dict[tuple[str, str], str] = {}

    for ev in existing.get("events", []):
        path = ev.get("path") or ""
        if not path:
            continue
        by_path[path] = ev
        key = (re.sub(r"[^a-z0-9]", "", (ev.get("name") or "").lower()), (ev.get("date") or "")[:7])
        by_key[key] = path

    today = datetime.now(timezone.utc).date()
    start = (today - timedelta(days=21)).isoformat()
    end = (today + timedelta(days=45)).isoformat()
    espn_events = espn_atp.fetch_scoreboard(start, end)

    added = 0
    for ev in espn_events:
        name = (ev.get("name") or "").strip()
        ev_date = (ev.get("date") or "")[:10]
        if not name or not ev_date:
            continue
        year = int(ev_date[:4])
        slug = _slugify(name)
        key = (re.sub(r"[^a-z0-9]", "", name.lower()), ev_date[:7])
        path = by_key.get(key) or f"/{slug}/{year}/atp-men/"
        played = (ev.get("status") or {}).get("type", {}).get("state") == "post"

        winner = ""
        for g in ev.get("groupings") or []:
            if "singles" in (g.get("grouping", {}).get("slug") or "").lower():
                for c in g.get("competitions") or []:
                    if espn_atp.map_round((c.get("round") or {}).get("displayName") or "") == "F":
                        for comp in c.get("competitors") or []:
                            if comp.get("winner"):
                                winner = (comp.get("athlete") or {}).get("displayName") or ""

        if path in by_path:
            cur = by_path[path]
            cur["played"] = cur.get("played") or played
            if winner and not cur.get("winner"):
                cur["winner"] = winner
            cur["espnId"] = str(ev.get("id") or cur.get("espnId") or "")
        else:
            by_path[path] = {
                "path": path,
                "slug": slug,
                "name": name,
                "date": ev_date,
                "year": year,
                "surface": "",
                "prize": "",
                "level": _level_from_event(ev, slug),
                "type": "main",
                "played": played,
                "winner": winner,
                "espnId": str(ev.get("id") or ""),
            }
            added += 1

    events = sorted(by_path.values(), key=lambda e: (e.get("date") or "", e.get("name") or ""))
    write_json("data/calendar.json", {
        "source": "ESPN ATP Scoreboard API (merged with historical calendar)",
        "sourceUrl": espn_atp.SCOREBOARD_URL,
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        "events": events,
    })

    played_cnt = sum(1 for e in events if e.get("played"))
    upcoming = len(events) - played_cnt
    log("calendar", f"Done — {len(events)} events ({added} new, {played_cnt} played, {upcoming} scheduled)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
