#!/usr/bin/env python3
"""
Fetch the official ATP singles ranking via ESPN's public ATP API.

ESPN serves live Top 150 rankings; ranks 151..300 are preserved from the
previous snapshot (excluding anyone who entered the Top 150) so the 300-player
roster, historical bios, and Chinese localisations remain complete.

    python3 pyscripts/fetch_rankings.py
"""

from __future__ import annotations

from datetime import datetime, timezone

import espn_atp
from wtalib import env_int, log, read_json, write_json

DEPTH = env_int("ATP_RANK_DEPTH", 300)


def main() -> int:
    log("rankings", f"Fetching the ATP singles ranking via ESPN API (depth {DEPTH})…")

    existing = read_json("rankings-singles.json", {"players": []}) or {"players": []}
    as_of, live_rows = espn_atp.fetch_rankings()
    if not live_rows:
        raise SystemExit("ESPN rankings endpoint returned no players")

    seen: set[str] = set()
    players: list[dict] = []
    for row in live_rows[:DEPTH]:
        if row["id"] in seen:
            continue
        seen.add(row["id"])
        players.append(row)

    # Fill 151..DEPTH from the existing snapshot while keeping points non-increasing.
    last_pts = players[-1]["points"] if players else 0
    for old in existing.get("players", []):
        if len(players) >= DEPTH:
            break
        if old.get("id") in seen:
            continue
        seen.add(old["id"])
        kept = dict(old)
        kept["points"] = min(int(kept.get("points") or 0), last_pts)
        last_pts = kept["points"]
        players.append(kept)

    for index, player in enumerate(players, start=1):
        player["rank"] = index

    payload = {
        "source": "ESPN ATP Rankings API (with cached 151-300 tail)",
        "sourceUrl": espn_atp.RANKINGS_URL,
        "tour": "ATP",
        "asOf": as_of,
        "generatedAt": _now(),
        "depth": len(players),
        "players": players,
    }
    write_json("data/rankings-singles.json", payload)
    write_json(
        "data/players-index.json",
        [{"i": p["id"], "n": p["name"], "c": p["country"], "r": p["rank"], "p": p["points"]}
         for p in players],
    )

    top = players[0] if players else None
    log("rankings", f"Done — {len(players)} players ({len(live_rows)} live), asOf {as_of}"
                    + (f", No.1 {top['name']} ({top['points']} pts)" if top else ""))
    return 0


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


if __name__ == "__main__":
    raise SystemExit(main())
