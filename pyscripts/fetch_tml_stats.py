#!/usr/bin/env python3
"""
Fetch open-source ATP match statistics & ranking history from Tennismylife/TML-Database
(2023–2026 CSVs) and aggregate into data/season-stats.json and data/ranking-history.json
matching our ranked ATP players.
"""

from __future__ import annotations

import csv
import io
import json
import re
import subprocess
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
RAW_URL = "https://raw.githubusercontent.com/Tennismylife/TML-Database/master/{year}.csv"
YEARS = [2023, 2024, 2025, 2026]


def norm_name(s: str) -> str:
    return re.sub(r"[^a-z]", "", (s or "").lower())


def to_float(v: str) -> float:
    try:
        return float(v) if v not in ("", None, "NA") else 0.0
    except ValueError:
        return 0.0


def main() -> int:
    rankings = json.loads((DATA / "rankings-singles.json").read_text(encoding="utf-8"))
    players = rankings.get("players", [])
    name_to_id: dict[str, str] = {}
    for p in players:
        name_to_id[norm_name(p["name"])] = str(p["id"])
        # Also map reversed "Last First" or without middle names
        parts = p["name"].split()
        if len(parts) >= 2:
            name_to_id.setdefault(norm_name(parts[0] + " " + parts[-1]), str(p["id"]))

    agg_2026 = defaultdict(lambda: {
        "matches": 0, "aces": 0.0, "doubleFaults": 0.0,
        "svpt": 0.0, "firstIn": 0.0, "firstWon": 0.0, "secondWon": 0.0,
        "svGms": 0.0, "bpSaved": 0.0, "bpFaced": 0.0,
        "retGms": 0.0, "retBpChances": 0.0, "retBpConv": 0.0,
    })
    hist_map: dict[str, dict[str, tuple[int, int]]] = defaultdict(dict)

    for yr in YEARS:
        url = RAW_URL.format(year=yr)
        print(f"[tml] Fetching {url}…", flush=True)
        text = subprocess.check_output(["curl", "-fsSL", url], timeout=60).decode("utf-8", errors="replace")

        reader = csv.DictReader(io.StringIO(text))
        rows_count = 0
        for row in reader:
            rows_count += 1
            raw_date = str(row.get("tourney_date") or "")
            iso_date = f"{raw_date[:4]}-{raw_date[4:6]}-{raw_date[6:8]}" if len(raw_date) == 8 else ""

            for side, opp in (("w", "l"), ("l", "w")):
                pname = row.get("winner_name" if side == "w" else "loser_name", "")
                pid = name_to_id.get(norm_name(pname))
                if not pid:
                    parts = pname.split()
                    if len(parts) >= 2:
                        pid = name_to_id.get(norm_name(parts[0] + " " + parts[-1]))
                if not pid:
                    continue

                rk = int(to_float(row.get("winner_rank" if side == "w" else "loser_rank")))
                pts = int(to_float(row.get("winner_rank_points" if side == "w" else "loser_rank_points")))
                if iso_date and rk > 0:
                    hist_map[pid][iso_date] = (rk, pts)

                if yr in (2025, 2026) and row.get(f"{side}_svpt") not in ("", None):
                    st = agg_2026[pid]
                    st["matches"] += 1
                    st["aces"] += to_float(row.get(f"{side}_ace"))
                    st["doubleFaults"] += to_float(row.get(f"{side}_df"))
                    st["svpt"] += to_float(row.get(f"{side}_svpt"))
                    st["firstIn"] += to_float(row.get(f"{side}_1stIn"))
                    st["firstWon"] += to_float(row.get(f"{side}_1stWon"))
                    st["secondWon"] += to_float(row.get(f"{side}_2ndWon"))
                    st["svGms"] += to_float(row.get(f"{side}_SvGms"))
                    st["bpSaved"] += to_float(row.get(f"{side}_bpSaved"))
                    st["bpFaced"] += to_float(row.get(f"{side}_bpFaced"))

                    opp_gms = to_float(row.get(f"{opp}_SvGms"))
                    opp_bpf = to_float(row.get(f"{opp}_bpFaced"))
                    opp_bps = to_float(row.get(f"{opp}_bpSaved"))
                    st["retGms"] += opp_gms
                    st["retBpChances"] += opp_bpf
                    st["retBpConv"] += max(0.0, opp_bpf - opp_bps)

        print(f"  ✓ parsed {rows_count} matches for {yr}")

    # Build season-stats.json
    season_stats = {}
    for pid, s in agg_2026.items():
        if s["svpt"] <= 0:
            continue
        second_played = max(1.0, s["svpt"] - s["firstIn"])
        sv_gms = max(1.0, s["svGms"])
        ret_gms = max(1.0, s["retGms"])
        bp_lost = max(0.0, s["bpFaced"] - s["bpSaved"])

        season_stats[pid] = {
            "year": "2025-2026",
            "matches": s["matches"],
            "aces": int(s["aces"]),
            "doubleFaults": int(s["doubleFaults"]),
            "serviceGamesPlayed": int(s["svGms"]),
            "firstServePct": round((s["firstIn"] / s["svpt"]) * 100, 1),
            "firstServeWonPct": round((s["firstWon"] / max(1.0, s["firstIn"])) * 100, 1),
            "secondServeWonPct": round((s["secondWon"] / second_played) * 100, 1),
            "serviceGamesWonPct": round(((sv_gms - bp_lost) / sv_gms) * 100, 1),
            "breakPointsSavedPct": round((s["bpSaved"] / max(1.0, s["bpFaced"])) * 100, 1) if s["bpFaced"] > 0 else 65.0,
            "returnGamesWonPct": round((s["retBpConv"] / ret_gms) * 100, 1),
            "breakPointsConvertedPct": round((s["retBpConv"] / max(1.0, s["retBpChances"])) * 100, 1) if s["retBpChances"] > 0 else 40.0,
        }

    # Build ranking-history.json
    ranking_history = {}
    for pid, dates_dict in hist_map.items():
        ranking_history[pid] = [[d, rk, pts] for d, (rk, pts) in sorted(dates_dict.items())]

    (DATA / "season-stats.json").write_text(json.dumps(season_stats, ensure_ascii=False), encoding="utf-8")
    (DATA / "ranking-history.json").write_text(json.dumps(ranking_history, ensure_ascii=False), encoding="utf-8")

    print(f"[tml] Done — season-stats: {len(season_stats)} players, ranking-history: {len(ranking_history)} players")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
