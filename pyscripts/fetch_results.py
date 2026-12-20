#!/usr/bin/env python3
"""
Crawl pending ATP tour days via ESPN's public scoreboard API.

Preserves existing daily results in data/results-daily.json and fetches any
missing dates from the last stored day up to today.

    python3 pyscripts/fetch_results.py
"""

from __future__ import annotations

import re
from datetime import date, datetime, timedelta, timezone

import espn_atp
from wtalib import env_int, log, read_json, write_json

SEASONS = env_int("ATP_RESULT_SEASONS", 1)
SEASON = env_int("ATP_SEASON", datetime.now(timezone.utc).year)
TODAY = datetime.now(timezone.utc).date()

SLAM_SLUGS = {"australian-open", "french-open", "wimbledon", "us-open"}


def _slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", (name or "").lower()).strip("-") or "atp-event"


def _parse_espn_matches(events: list[dict], lookup: dict[str, dict]) -> dict[str, dict]:
    """Group completed Men's Singles ESPN competitions by YYYY-MM-DD."""
    by_day: dict[str, dict] = {}
    for ev in events:
        ev_name = (ev.get("name") or "").strip()
        ev_date = (ev.get("date") or "")[:10]
        year = int(ev_date[:4]) if len(ev_date) >= 4 else TODAY.year
        slug = _slugify(ev_name)
        path = f"/{slug}/{year}/atp-men/"
        espn_id = str(ev.get("id") or "")

        for g in ev.get("groupings") or []:
            g_slug = (g.get("grouping", {}).get("slug") or "").lower()
            if "singles" not in g_slug or "double" in g_slug:
                continue
            for comp in g.get("competitions") or []:
                status_type = (comp.get("status") or {}).get("type") or {}
                if status_type.get("state") != "post":
                    continue
                competitors = comp.get("competitors") or []
                if len(competitors) != 2:
                    continue
                winners = [c for c in competitors if c.get("winner")]
                losers = [c for c in competitors if not c.get("winner")]
                if len(winners) != 1 or len(losers) != 1:
                    continue
                w_comp, l_comp = winners[0], losers[0]
                w_ath = w_comp.get("athlete") or {}
                l_ath = l_comp.get("athlete") or {}
                w_name = (w_ath.get("displayName") or "").strip()
                l_name = (l_ath.get("displayName") or "").strip()
                if not w_name or not l_name:
                    continue

                score = espn_atp.format_linescores(w_comp.get("linescores") or [], l_comp.get("linescores") or [])
                if not score:
                    detail = (status_type.get("shortDetail") or status_type.get("description") or "").upper()
                    if "WALKOVER" in detail or "W/O" in detail:
                        score = ["W/O"]
                    elif "RET" in detail:
                        score = ["RET"]
                    else:
                        continue

                mday = (comp.get("date") or comp.get("startDate") or ev_date)[:10]
                mtime = (comp.get("date") or comp.get("startDate") or "")[11:16]
                w_res = espn_atp.resolve_player(w_name, str(w_ath.get("id") or ""), lookup=lookup)
                l_res = espn_atp.resolve_player(l_name, str(l_ath.get("id") or ""), lookup=lookup)

                day_bucket = by_day.setdefault(mday, {"tournaments": {}, "matches": []})
                t_info = day_bucket["tournaments"].setdefault(path, {
                    "path": path,
                    "name": ev_name,
                    "flag": "",
                    "surface": "",
                    "matches": 0,
                    "espnId": espn_id,
                })
                t_info["matches"] += 1
                day_bucket["matches"].append({
                    "winner": {"id": w_res["id"], "slug": w_res["slug"], "name": w_res["name"], "seed": ""},
                    "loser": {"id": l_res["id"], "slug": l_res["slug"], "name": l_res["name"], "seed": ""},
                    "sets": len(score),
                    "score": score,
                    "tournament": ev_name,
                    "tournamentPath": path,
                    "time": mtime,
                })
    return by_day


def main() -> int:
    store: dict = read_json("results-daily.json", {}) or {}
    tournaments: dict = read_json("tournaments.json", {}) or {}

    days: list[str] = []
    for year in range(SEASON, SEASON - SEASONS, -1):
        start = date(year, 1, 1)
        end = TODAY if year == SEASON else date(year, 12, 31)
        cursor = start
        while cursor <= end:
            days.append(cursor.isoformat())
            cursor += timedelta(days=1)

    pending = [d for d in days if d not in store]
    log("results", f"{len(days)} days in range, {len(pending)} still to fetch (resuming via ESPN API).")
    if not pending:
        _summarise(store, tournaments)
        return 0

    lookup = espn_atp.build_player_lookup()
    # Fetch pending date range in 7-day chunks from ESPN scoreboard.
    chunk_start = date.fromisoformat(pending[0])
    last_day = date.fromisoformat(pending[-1])
    parsed_by_day: dict[str, dict] = {}
    while chunk_start <= last_day:
        chunk_end = min(chunk_start + timedelta(days=6), last_day)
        events = espn_atp.fetch_scoreboard(chunk_start.isoformat(), chunk_end.isoformat())
        chunk_parsed = _parse_espn_matches(events, lookup)
        parsed_by_day.update(chunk_parsed)
        chunk_start = chunk_end + timedelta(days=1)

    for day in pending:
        parsed = parsed_by_day.get(day, {"tournaments": {}, "matches": []})
        store[day] = parsed
        year = int(day[:4])
        for path, event in parsed["tournaments"].items():
            entry = tournaments.setdefault(path, {
                "path": path,
                "name": event["name"],
                "flag": event["flag"],
                "surface": event["surface"],
                "year": year,
                "dates": [],
                "matches": 0,
                "level": _level(path),
                "espnId": event.get("espnId", ""),
            })
            if day not in entry["dates"]:
                entry["dates"].append(day)
            if event.get("espnId") and not entry.get("espnId"):
                entry["espnId"] = event["espnId"]
            entry["matches"] += event["matches"]

    _finalise(store, tournaments)
    _summarise(store, tournaments)
    return 0


def _save(store: dict, tournaments: dict) -> None:
    write_json("data/results-daily.json", {k: store[k] for k in sorted(store)})
    for entry in tournaments.values():
        entry["dates"].sort()
    write_json("data/tournaments.json", {k: tournaments[k] for k in sorted(tournaments)})


def _finalise(store: dict, tournaments: dict) -> None:
    """Idempotent closing step: recompute match totals, guard the caps, persist."""
    _recompute_matches(store, tournaments)
    _enforce_caps(tournaments)
    _save(store, tournaments)


def _recompute_matches(store: dict, tournaments: dict) -> None:
    for entry in tournaments.values():
        entry["matches"] = 0
    for day_value in store.values():
        for path, event in (day_value.get("tournaments") or {}).items():
            entry = tournaments.get(path)
            if entry is None:
                continue
            entry["matches"] += event.get("matches") or 0


LEVEL_MATCH_CAPS = {
    "Grand Slam": 900,
    "ATP Tour": 900,
    "Challenger": 900,
    "Tour Finals": 60,
    "Olympics": 300,
    "Team Cup": 1200,
}
DEFAULT_MATCH_CAP = 900


def _cap_for(level: str) -> int:
    return LEVEL_MATCH_CAPS.get(level, DEFAULT_MATCH_CAP)


def _enforce_caps(tournaments: dict) -> None:
    for path, entry in tournaments.items():
        cap = _cap_for(entry.get("level") or "")
        total = entry.get("matches") or 0
        if total > cap:
            log("results", f"CAP exceeded: {path} reports {total} matches (> {cap}); clamping to {cap}.")
            entry["matches"] = cap


def _summarise(store: dict, tournaments: dict) -> None:
    total_matches = sum(len(v["matches"]) for v in store.values())
    log("results", f"Done — {len(store)} days, {len(tournaments)} tournaments, {total_matches} matches.")


def _level(path: str) -> str:
    slug = path.strip("/").split("/")[0]
    if slug in SLAM_SLUGS:
        return "Grand Slam"
    if "next-gen" in slug or slug in ("masters-cup", "atp-finals", "tour-finals"):
        return "Tour Finals"
    if slug.startswith(("davis-cup", "united-cup", "atp-cup")):
        return "Team Cup"
    if "challenger" in slug:
        return "Challenger"
    if slug in ("olympics", "olympic-games"):
        return "Olympics"
    return "ATP Tour"


if __name__ == "__main__":
    raise SystemExit(main())
