"""
ESPN ATP API adapter replacing the retired Tennis Explorer HTML scraper.

Fetches live ATP singles rankings (Top 150), tournament scoreboards/results,
and athlete profiles from ESPN's public JSON endpoints, while mapping player
identities back to existing repository IDs so historical bios, titles, H2H,
and Chinese localisations remain intact.

Standard library only.
"""

from __future__ import annotations

import json
import re
import subprocess
import unicodedata
import urllib.request
from datetime import date, datetime, timezone
from typing import Any

from wtalib import SSL_CONTEXT, read_json

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"


def get_json(url: str, timeout: int = 30) -> dict[str, Any]:
    """Fetch JSON from ESPN API with SSL_CONTEXT and curl fallback."""
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=SSL_CONTEXT) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except Exception:
        out = subprocess.check_output(["curl", "-fsSL", "-A", UA, url], timeout=timeout)
        return json.loads(out.decode("utf-8"))

RANKINGS_URL = "https://site.api.espn.com/apis/site/v2/sports/tennis/atp/rankings?limit=300"
SCOREBOARD_URL = "https://site.api.espn.com/apis/site/v2/sports/tennis/atp/scoreboard"
ATHLETE_URL = "https://site.web.api.espn.com/apis/common/v3/sports/tennis/atp/athletes/{id}"

# Common IOC / ESPN 3-letter codes -> (English country name, ISO-2 flag code)
IOC_COUNTRY: dict[str, tuple[str, str]] = {
    "ARG": ("Argentina", "AR"), "AUS": ("Australia", "AU"), "AUT": ("Austria", "AT"),
    "BEL": ("Belgium", "BE"), "BIH": ("Bosnia and Herzegovina", "BA"), "BLR": ("Belarus", "BY"),
    "BOL": ("Bolivia", "BO"), "BRA": ("Brazil", "BR"), "BUL": ("Bulgaria", "BG"),
    "CAN": ("Canada", "CA"), "CHI": ("Chile", "CL"), "CHN": ("China", "CN"),
    "COL": ("Colombia", "CO"), "CRO": ("Croatia", "HR"), "CZE": ("Czech Republic", "CZ"),
    "DEN": ("Denmark", "DK"), "ECU": ("Ecuador", "EC"), "ESP": ("Spain", "ES"),
    "EST": ("Estonia", "EE"), "FIN": ("Finland", "FI"), "FRA": ("France", "FR"),
    "GBR": ("Great Britain", "GB"), "GEO": ("Georgia", "GE"), "GER": ("Germany", "DE"),
    "GRE": ("Greece", "GR"), "HKG": ("Hong Kong", "HK"), "HUN": ("Hungary", "HU"), "IND": ("India", "IN"),
    "ITA": ("Italy", "IT"), "JPN": ("Japan", "JP"), "KAZ": ("Kazakhstan", "KZ"),
    "KOR": ("South Korea", "KR"), "LAT": ("Latvia", "LV"), "LTU": ("Lithuania", "LT"),
    "MEX": ("Mexico", "MX"), "MON": ("Monaco", "MC"), "NED": ("Netherlands", "NL"),
    "NOR": ("Norway", "NO"), "NZL": ("New Zealand", "NZ"), "PAR": ("Paraguay", "PY"), "PER": ("Peru", "PE"),
    "POL": ("Poland", "PL"), "POR": ("Portugal", "PT"), "ROU": ("Romania", "RO"),
    "RSA": ("South Africa", "ZA"), "RUS": ("Russia", "RU"), "SER": ("Serbia", "RS"), "SRB": ("Serbia", "RS"),
    "SUI": ("Switzerland", "CH"), "SVK": ("Slovakia", "SK"), "SWE": ("Sweden", "SE"),
    "TPE": ("Chinese Taipei", "TW"), "TUN": ("Tunisia", "TN"), "TUR": ("Turkey", "TR"),
    "UKR": ("Ukraine", "UA"), "URU": ("Uruguay", "UY"), "USA": ("USA", "US"),
}

ROUND_MAP = {
    "final": "F",
    "semifinal": "SF",
    "semifinals": "SF",
    "quarterfinal": "QF",
    "quarterfinals": "QF",
    "round of 16": "4R",
    "4th round": "4R",
    "round of 32": "3R",
    "3rd round": "3R",
    "round of 64": "2R",
    "2nd round": "2R",
    "round of 128": "1R",
    "1st round": "1R",
    "qualifying 1st round": "Q1",
    "qualifying 2nd round": "Q2",
    "qualifying 3rd round": "Q3",
    "qualifying final": "Q3",
    "round robin": "RR",
}


def norm_name(name: str) -> str:
    """Fold accents and punctuation for fuzzy player-name matching."""
    s = unicodedata.normalize("NFKD", name or "")
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    return re.sub(r"[^a-z]", "", s.lower())


def build_player_lookup() -> dict[str, dict[str, Any]]:
    """Map normalized English name variants to existing player metadata."""
    lookup: dict[str, dict[str, Any]] = {}
    token_index: list[tuple[set[str], dict[str, Any]]] = []

    def _register(pid: str, name: str, country: str = "", flag: str = "", slug: str = "") -> None:
        if not pid or not name or "-espn" in pid:
            return
        entry = {"id": pid, "name": name, "country": country, "flag": flag, "slug": slug or pid.split("-")[0]}
        lookup.setdefault(norm_name(name), entry)
        parts = [norm_name(t) for t in re.split(r"[\s\-]+", name) if t]
        if len(parts) >= 2:
            lookup.setdefault("".join(parts), entry)
            lookup.setdefault(parts[0] + parts[-1], entry)
            lookup.setdefault(parts[-1] + parts[0], entry)
            lookup.setdefault("".join(sorted(parts)), entry)
            token_index.append((set(parts), entry))

    for pid, b in (read_json("bios.json", {}) or {}).items():
        _register(pid, b.get("name", ""), b.get("country", ""), b.get("flag", ""), b.get("slug", ""))
    for p in (read_json("rankings-singles.json", {"players": []}) or {}).get("players", []):
        _register(p.get("id", ""), p.get("name", ""), p.get("country", ""), p.get("flag", ""), p.get("slug", ""))
    for item in (read_json("players-index.json", []) or []):
        _register(item.get("i", ""), item.get("n", ""), item.get("c", ""))
    lookup["_tokens"] = token_index  # type: ignore[assignment]
    return lookup


def resolve_player(name: str, espn_id: str = "", ioc: str = "", lookup: dict[str, dict[str, Any]] | None = None) -> dict[str, Any]:
    """Resolve an ESPN athlete to an existing repo player ID or a deterministic fallback."""
    if lookup is None:
        lookup = build_player_lookup()
    key = norm_name(name)
    if key in lookup:
        return lookup[key]
    parts = [norm_name(t) for t in re.split(r"[\s\-]+", name or "") if t]
    for cand in (
        "".join(parts),
        (parts[0] + parts[-1]) if len(parts) >= 2 else "",
        (parts[-1] + parts[0]) if len(parts) >= 2 else "",
        "".join(sorted(parts)) if parts else "",
    ):
        if cand and cand in lookup:
            return lookup[cand]
    # Subset token match (e.g. "Chak Lam Coleman Wong" vs "Coleman Wong", "Daniel Merida Aguilar" vs "Daniel Merida")
    if len(parts) >= 2:
        pset = set(parts)
        for existing_tokens, entry in lookup.get("_tokens", []):  # type: ignore[arg-type]
            if len(existing_tokens) >= 2 and (existing_tokens <= pset or pset <= existing_tokens):
                return entry
    cname, cflag = IOC_COUNTRY.get((ioc or "").upper(), (ioc or "", ""))
    slug = re.sub(r"[^a-z0-9]+", "-", (parts[-1] if parts else "player").lower()).strip("-") or "player"
    pid = f"{slug}-espn{espn_id}" if espn_id else f"{slug}-{norm_name(name)[:6]}"
    return {"id": pid, "name": name, "country": cname, "flag": cflag, "slug": slug}


def map_round(label: str) -> str:
    """Normalize an ESPN round display name to short tour code."""
    key = (label or "").strip().lower()
    if key in ROUND_MAP:
        return ROUND_MAP[key]
    if "semifinal" in key:
        return "SF"
    if "quarterfinal" in key:
        return "QF"
    if "final" in key and "qualifying" not in key:
        return "F"
    if "qualifying" in key:
        return "Q1"
    return "1R"


def format_linescores(winner_lines: list[dict], loser_lines: list[dict]) -> list[str]:
    """Convert ESPN linescore arrays into paired set tokens like ['7-5', '7-6(7)']."""
    tokens: list[str] = []
    for w_set, l_set in zip(winner_lines or [], loser_lines or []):
        wv = w_set.get("value")
        lv = l_set.get("value")
        if wv is None or lv is None:
            continue
        tok = f"{int(wv)}-{int(lv)}"
        tb_w = w_set.get("tiebreak")
        tb_l = l_set.get("tiebreak")
        if tb_w is not None and tb_l is not None:
            tok += f"({int(min(tb_w, tb_l))})"
        elif tb_l is not None:
            tok += f"({int(tb_l)})"
        elif tb_w is not None:
            tok += f"({int(tb_w)})"
        tokens.append(tok)
    return tokens


def fetch_rankings() -> tuple[str, list[dict[str, Any]]]:
    """Fetch live ATP Top 150 rankings from ESPN."""
    data = get_json(RANKINGS_URL)
    rankings = (data.get("rankings") or [{}])[0]
    raw_update = (rankings.get("update") or "")[:10]
    if raw_update:
        d = date.fromisoformat(raw_update)
        monday = d.fromordinal(d.toordinal() - d.weekday()).isoformat()
    else:
        today = datetime.now(timezone.utc).date()
        monday = today.fromordinal(today.toordinal() - today.weekday()).isoformat()

    lookup = build_player_lookup()
    rows: list[dict[str, Any]] = []
    for item in rankings.get("ranks") or []:
        cur = int(item.get("current") or 0)
        prev = int(item.get("previous") or 0)
        pts = int(round(float(item.get("points") or 0)))
        ath = item.get("athlete") or {}
        name = (ath.get("displayName") or "").strip()
        if not cur or not name:
            continue
        espn_id = str(ath.get("id") or "")
        ioc = str(ath.get("citizenshipCountry") or "").upper()
        resolved = resolve_player(name, espn_id=espn_id, ioc=ioc, lookup=lookup)
        cname, cflag = IOC_COUNTRY.get(ioc, (resolved["country"], resolved["flag"]))
        move = (prev - cur) if prev > 0 else 0
        move_dir = "up" if move > 0 else ("down" if move < 0 else "flat")
        rows.append({
            "rank": cur,
            "id": resolved["id"],
            "slug": resolved["slug"],
            "name": resolved["name"] or name,
            "country": resolved["country"] or cname,
            "flag": resolved["flag"] or cflag,
            "points": pts,
            "move": move,
            "moveDir": move_dir,
            "espnId": espn_id,
            "headshot": ath.get("headshot") or "",
            "age": ath.get("age"),
        })
    return monday, rows


def fetch_scoreboard(start_date: str, end_date: str) -> list[dict[str, Any]]:
    """Fetch ATP scoreboard events between YYYY-MM-DD start_date and end_date."""
    s = start_date.replace("-", "")
    e = end_date.replace("-", "")
    data = get_json(f"{SCOREBOARD_URL}?dates={s}-{e}")
    return data.get("events") or []


def fetch_athlete_profile(espn_id: str) -> dict[str, Any]:
    """Fetch basic athlete bio from ESPN."""
    if not espn_id:
        return {}
    try:
        data = get_json(ATHLETE_URL.format(id=espn_id))
    except Exception:
        return {}
    ath = data.get("athlete") or {}
    hand = (ath.get("hand") or {}).get("displayValue") or ""
    height_in = ath.get("height")
    height_cm = round(float(height_in) * 2.54) if isinstance(height_in, (int, float)) and height_in > 0 else None
    return {
        "age": ath.get("age"),
        "hand": hand.lower() if hand else "",
        "height": height_cm,
        "headshot": (ath.get("headshot") or {}).get("href") or "",
    }
