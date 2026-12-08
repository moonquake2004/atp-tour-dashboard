#!/usr/bin/env python3
"""Export all ATP Tour JSON snapshots in data/ into data/atp_tour.db."""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
DB_PATH = DATA / "atp_tour.db"


def load(name: str):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def main() -> int:
    rankings = load("rankings-singles.json")
    bios = load("bios.json")
    legends = load("legends.json")
    titles = load("titles.json")
    calendar = load("calendar.json")
    h2h = load("h2h.json")
    daily = load("results-daily.json")
    zh = load("zh.json")
    zh_players = zh.get("players", {})
    zh_tourns = zh.get("tournaments", {})

    if DB_PATH.exists():
        DB_PATH.unlink()

    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.executescript("""
    PRAGMA journal_mode = WAL;
    CREATE TABLE players (
        id TEXT PRIMARY KEY, rank INTEGER, name TEXT NOT NULL, zh_name TEXT,
        country TEXT, flag TEXT, points INTEGER, move INTEGER, age INTEGER,
        height INTEGER, weight INTEGER, hand TEXT, high_rank INTEGER,
        career_won INTEGER, career_lost INTEGER, titles_count INTEGER, retired INTEGER
    );
    CREATE TABLE tournaments (
        path TEXT PRIMARY KEY, name TEXT NOT NULL, zh_name TEXT, year INTEGER,
        date TEXT, level TEXT, surface TEXT, prize INTEGER, currency TEXT,
        draw INTEGER, played INTEGER, winner_id TEXT, winner_name TEXT
    );
    CREATE TABLE daily_matches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_date TEXT, tournament TEXT, tournament_path TEXT,
        winner_id TEXT, winner_name TEXT, loser_id TEXT, loser_name TEXT,
        sets INTEGER, score TEXT
    );
    CREATE TABLE h2h (
        pair_key TEXT PRIMARY KEY, player_a TEXT, player_b TEXT,
        a_wins INTEGER, b_wins INTEGER, total_meetings INTEGER
    );
    CREATE INDEX idx_dm_date ON daily_matches(match_date);
    CREATE INDEX idx_dm_winner ON daily_matches(winner_id);
    CREATE INDEX idx_dm_loser ON daily_matches(loser_id);
    """)

    rank_map = {str(p["id"]): p for p in rankings.get("players", [])}
    merged = {**legends, **bios}
    p_rows = []
    for pid in sorted(set(rank_map.keys()) | set(merged.keys())):
        r = rank_map.get(pid, {})
        b = merged.get(pid, {})
        car = b.get("career") or {}
        p_rows.append((
            pid, r.get("rank") or b.get("rank"), r.get("name") or b.get("name") or pid,
            zh_players.get(pid), r.get("country") or b.get("country"), r.get("flag") or b.get("flag"),
            r.get("points") or b.get("points"), r.get("move"), b.get("age"),
            b.get("height"), b.get("weight"), b.get("hand"), b.get("highRank"),
            car.get("w"), car.get("l"), len(titles.get(pid, [])), 1 if b.get("retired") else 0,
        ))
    cur.executemany("INSERT INTO players VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", p_rows)

    t_rows = []
    for ev in calendar.get("events", []):
        w = ev.get("winner") or {}
        t_rows.append((
            ev.get("path"), ev.get("name"), zh_tourns.get(ev.get("name")), ev.get("year"),
            ev.get("date"), ev.get("level"), ev.get("surface"), ev.get("prize"), ev.get("currency"),
            ev.get("draw"), 1 if ev.get("played") else 0, w.get("id"), w.get("name"),
        ))
    cur.executemany("INSERT OR IGNORE INTO tournaments VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)", t_rows)

    m_rows = []
    for d, obj in daily.items():
        for m in obj.get("matches", []):
            w = m.get("winner") or {}
            l = m.get("loser") or {}
            sc = " ".join(str(x) for x in (m.get("score") or [])) if isinstance(m.get("score"), list) else str(m.get("score") or "")
            m_rows.append((d, m.get("tournament"), m.get("tournamentPath"), w.get("id"), w.get("name"), l.get("id"), l.get("name"), m.get("sets"), sc))
    cur.executemany("INSERT INTO daily_matches (match_date, tournament, tournament_path, winner_id, winner_name, loser_id, loser_name, sets, score) VALUES (?,?,?,?,?,?,?,?,?)", m_rows)

    h_rows = []
    for pk, rec in h2h.items():
        h_rows.append((pk, rec["a"], rec["b"], rec["aWins"], rec["bWins"], len(rec.get("meetings", []))))
    cur.executemany("INSERT INTO h2h VALUES (?,?,?,?,?,?)", h_rows)

    conn.commit()
    conn.close()
    print(f"ATP SQLite exported: {DB_PATH} ({DB_PATH.stat().st_size / 1048576:.2f} MB)")
    print(f"  players={len(p_rows)}, tournaments={len(t_rows)}, daily_matches={len(m_rows)}, h2h={len(h_rows)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
