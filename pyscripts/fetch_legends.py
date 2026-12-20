#!/usr/bin/env python3
"""
Preserve career records for retired champions.

Tennis Explorer is retired, so existing legends.json records are preserved
without attempting to re-crawl archive HTML pages.

    python3 pyscripts/fetch_legends.py
"""

from __future__ import annotations

from wtalib import log, read_json


def main() -> int:
    existing = read_json("legends.json", {}) or {}
    log("legends", f"Done — preserved {len(existing)} retired champions from snapshot.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
