#!/usr/bin/env python3
"""
Update ATP tournament draws via ESPN's public scoreboard API.

Preserves all existing draws in data/event-matches.json and updates recent or
newly added ESPN-backed tournaments without failing on retired legacy paths.

    python3 pyscripts/fetch_events.py
"""

from __future__ import annotations

from datetime import date, timedelta

import espn_atp
from generate_data import EXHIBITION_MARKERS
from wtalib import env_int, log, read_json, write_json

LIMIT = env_int("ATP_EVENT_LIMIT", 400)
RECENT_DAYS = env_int("ATP_EVENT_RECENT_DAYS", 10)

ROUND_TITLES = {
    "F": "Final", "SF": "Semifinals", "QF": "Quarterfinals",
    "4R": "Round of 16", "3R": "Round of 32", "2R": "Round of 64", "1R": "Round of 128",
    "RR": "Round Robin", "Q3": "Qualifying 3rd", "Q2": "Qualifying 2nd", "Q1": "Qualifying 1st",
}
ROUND_ORDER = ["F", "SF", "QF", "4R", "3R", "2R", "1R", "RR", "Q3", "Q2", "Q1"]
ROUND_ORDERS = {"F": 9, "SF": 8, "QF": 7, "4R": 6, "3R": 5, "2R": 4, "1R": 3, "RR": 2, "Q3": 1, "Q2": 1, "Q1": 1}


def _build_draw_from_espn(ev: dict, lookup: dict[str, dict]) -> list[dict]:
    by_code: dict[str, list[dict]] = {}
    ev_date = (ev.get("date") or "")[:10]
    for g in ev.get("groupings") or []:
        g_slug = (g.get("grouping", {}).get("slug") or "").lower()
        if "singles" not in g_slug or "double" in g_slug:
            continue
        for comp in g.get("competitions") or []:
            if ((comp.get("status") or {}).get("type") or {}).get("state") != "post":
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
            score = espn_atp.format_linescores(w_comp.get("linescores") or [], l_comp.get("linescores") or [])
            if not score:
                continue
            code = espn_atp.map_round((comp.get("round") or {}).get("displayName") or "")
            w_res = espn_atp.resolve_player((w_ath.get("displayName") or "").strip(), str(w_ath.get("id") or ""), lookup=lookup)
            l_res = espn_atp.resolve_player((l_ath.get("displayName") or "").strip(), str(l_ath.get("id") or ""), lookup=lookup)
            by_code.setdefault(code, []).append({
                "date": (comp.get("date") or comp.get("startDate") or ev_date)[:10],
                "time": (comp.get("date") or comp.get("startDate") or "")[11:16],
                "winner": {"id": w_res["id"], "slug": w_res["slug"], "name": w_res["name"], "seed": ""},
                "loser": {"id": l_res["id"], "slug": l_res["slug"], "name": l_res["name"], "seed": ""},
                "sets": len(score),
                "score": score,
            })

    rounds = []
    for code in ROUND_ORDER:
        if code in by_code:
            rounds.append({"code": code, "title": ROUND_TITLES.get(code, code), "order": ROUND_ORDERS.get(code, 0), "matches": by_code[code]})
    return rounds


def main() -> int:
    tournaments = read_json("tournaments.json", {}) or {}
    if not tournaments:
        raise SystemExit("no tournaments — run fetch_results.py first")

    existing: dict = read_json("event-matches.json", {}) or {}
    wanted = [
        t for t in tournaments.values()
        if t.get("matches")
        and not any(m in (t.get("name") or "").lower() for m in EXHIBITION_MARKERS)
    ]
    wanted.sort(key=lambda t: (t["year"], t["dates"][0] if t.get("dates") else ""), reverse=True)
    wanted = wanted[:LIMIT]

    recent_cutoff = (date.today() - timedelta(days=RECENT_DAYS)).isoformat()
    todo = [
        t for t in wanted
        if t.get("espnId") and (t["path"] not in existing or (max(t.get("dates") or [""]) >= recent_cutoff))
    ]
    if not todo:
        log("events", f"Nothing to fetch — all {len(existing)} draws already stored and current.")
        return 0

    log("events", f"Updating {len(todo)} ESPN-backed draws…")
    lookup = espn_atp.build_player_lookup()
    updated = 0
    for t in todo:
        dates = sorted(t.get("dates") or [])
        if not dates:
            continue
        espn_events = espn_atp.fetch_scoreboard(dates[0], dates[-1])
        match_ev = next((e for e in espn_events if str(e.get("id") or "") == str(t.get("espnId"))), None)
        if not match_ev:
            continue
        rounds = _build_draw_from_espn(match_ev, lookup)
        if not rounds:
            continue
        total = sum(len(r["matches"]) for r in rounds)
        existing[t["path"]] = {
            "path": t["path"],
            "name": t["name"],
            "year": t["year"],
            "level": t["level"],
            "surface": t.get("surface") or "",
            "prize": t.get("prize") or "",
            "dates": dates,
            "matches": total,
            "rounds": rounds,
        }
        updated += 1

    write_json("data/event-matches.json", {k: existing[k] for k in sorted(existing)})
    log("events", f"Done — {len(existing)} draws stored ({updated} updated).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
