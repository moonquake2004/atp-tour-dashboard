#!/usr/bin/env python3
"""
Update per-player records from rankings and ESPN athlete profiles.

Preserves existing historical bios, career W/L, and title counts while
updating rank/points/move and filling profiles for newly ranked players.

    python3 pyscripts/fetch_players.py
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed

import espn_atp
from wtalib import env_int, log, read_json, write_json

LIMIT = env_int("ATP_PLAYER_LIMIT", 300)
WORKERS = env_int("ATP_PLAYER_WORKERS", 4)
REFRESH = env_int("ATP_PLAYER_REFRESH", 0)


def main() -> int:
    rankings = read_json("rankings-singles.json", {"players": []})
    targets = rankings["players"][:LIMIT]
    if not targets:
        raise SystemExit("no rankings — run fetch_rankings.py first")

    bios: dict = read_json("bios.json", {}) or {}
    balances: dict = read_json("season-records.json", {}) or {}
    titles: dict = read_json("titles.json", {}) or {}

    # Always sync rank/points/move/photo/age on existing bios from live rankings.
    for p in targets:
        pid = p["id"]
        if pid in bios:
            b = bios[pid]
            b["rank"] = p["rank"]
            b["points"] = p["points"]
            b["move"] = p.get("move", 0)
            if p.get("headshot") and not b.get("photo"):
                b["photo"] = p["headshot"]
            if p.get("age") and not b.get("age"):
                b["age"] = p["age"]

    need_fetch = [p for p in targets if (REFRESH or p["id"] not in bios) and p.get("espnId")]
    if not need_fetch:
        write_json("data/bios.json", {k: bios[k] for k in sorted(bios)})
        log("players", f"Done — synced {len(bios)} biographies from live rankings.")
        return 0

    log("players", f"Fetching ESPN profiles for {len(need_fetch)} players…")
    failures = 0

    def handle(player: dict) -> None:
        prof = espn_atp.fetch_athlete_profile(str(player.get("espnId") or ""))
        pid = player["id"]
        cur = bios.get(pid, {})
        bios[pid] = {
            "id": pid,
            "slug": player.get("slug") or cur.get("slug") or pid.split("-")[0],
            "name": player["name"],
            "country": cur.get("country") or player.get("country") or "",
            "flag": cur.get("flag") or player.get("flag") or "",
            "rank": player["rank"],
            "highRank": cur.get("highRank") or player["rank"],
            "highRankDoubles": cur.get("highRankDoubles"),
            "points": player["points"],
            "move": player.get("move", 0),
            "age": prof.get("age") or player.get("age") or cur.get("age"),
            "birth": cur.get("birth") or "",
            "height": prof.get("height") or cur.get("height"),
            "weight": cur.get("weight"),
            "hand": prof.get("hand") or cur.get("hand") or "",
            "photo": cur.get("photo") or prof.get("headshot") or player.get("headshot") or "",
            "career": cur.get("career") or {},
            "careerBySurface": cur.get("careerBySurface") or {},
        }
        balances.setdefault(pid, {})
        titles.setdefault(pid, [])

    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        futures = {pool.submit(handle, p): p for p in need_fetch}
        for future in as_completed(futures):
            try:
                future.result()
            except Exception as err:  # noqa: BLE001
                failures += 1
                print(f"  ! {futures[future]['name']}: {err}")

    write_json("data/bios.json", {k: bios[k] for k in sorted(bios)})
    write_json("data/season-records.json", {k: balances[k] for k in sorted(balances)})
    write_json("data/titles.json", {k: titles[k] for k in sorted(titles)})

    log("players", f"Done — {len(bios)} biographies, {len(balances)} season records"
                   + (f", {failures} failures" if failures else ""))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
