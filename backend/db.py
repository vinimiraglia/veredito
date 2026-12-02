"""SQLite 24h URL analysis cache and persistent analysis history."""

from __future__ import annotations
import json
import os
import sqlite3
import time
from pathlib import Path
from typing import Any

DEFAULT_DB_PATH = Path(os.environ.get("VEREDITO_DB_PATH", Path(__file__).resolve().parent.parent / "veredito.db"))
CACHE_TTL_SECONDS = 24 * 60 * 60


class VereditoDB:
    def __init__(self, db_path: Path | str = DEFAULT_DB_PATH):
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path))
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS url_cache (
                    clean_url TEXT PRIMARY KEY,
                    payload_json TEXT NOT NULL,
                    created_at INTEGER NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS analysis_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    clean_url TEXT NOT NULL,
                    title TEXT NOT NULL,
                    cidade TEXT NOT NULL,
                    bairro TEXT NOT NULL,
                    preco REAL NOT NULL,
                    area REAL NOT NULL,
                    goal TEXT NOT NULL DEFAULT 'moradia',
                    payload_json TEXT NOT NULL,
                    created_at INTEGER NOT NULL
                )
                """
            )

    def get_cached(self, clean_url: str, ttl: int = CACHE_TTL_SECONDS) -> dict[str, Any] | None:
        now = int(time.time())
        with self._connect() as conn:
            row = conn.execute(
                "SELECT payload_json, created_at FROM url_cache WHERE clean_url = ?",
                (clean_url,),
            ).fetchone()
            if not row:
                return None
            if now - int(row["created_at"]) > ttl:
                conn.execute("DELETE FROM url_cache WHERE clean_url = ?", (clean_url,))
                return None
            return json.loads(row["payload_json"])

    def set_cached(self, clean_url: str, payload: dict[str, Any]) -> None:
        now = int(time.time())
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO url_cache (clean_url, payload_json, created_at)
                VALUES (?, ?, ?)
                ON CONFLICT(clean_url) DO UPDATE SET
                    payload_json = excluded.payload_json,
                    created_at = excluded.created_at
                """,
                (clean_url, json.dumps(payload, ensure_ascii=False), now),
            )

    def record_history(self, clean_url: str, prop: dict[str, Any], goal: str = "moradia") -> int:
        now = int(time.time())
        with self._connect() as conn:
            # Keep history de-duplicated by clean_url (most recent on top)
            conn.execute("DELETE FROM analysis_history WHERE clean_url = ?", (clean_url,))
            cur = conn.execute(
                """
                INSERT INTO analysis_history
                    (clean_url, title, cidade, bairro, preco, area, goal, payload_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    clean_url,
                    str(prop.get("nome", "Imóvel")),
                    str(prop.get("cidade", "")),
                    str(prop.get("bairro", "")),
                    float(prop.get("preco", 0)),
                    float(prop.get("m2Min", 0)),
                    goal,
                    json.dumps(prop, ensure_ascii=False),
                    now,
                ),
            )
            return int(cur.lastrowid)

    def list_history(self, limit: int = 30) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT id, clean_url, title, cidade, bairro, preco, area, goal, payload_json, created_at "
                "FROM analysis_history ORDER BY created_at DESC LIMIT ?",
                (limit,),
            ).fetchall()
            out = []
            for r in rows:
                out.append(
                    {
                        "id": r["id"],
                        "url": r["clean_url"],
                        "title": r["title"],
                        "cidade": r["cidade"],
                        "bairro": r["bairro"],
                        "preco": r["preco"],
                        "area": r["area"],
                        "goal": r["goal"],
                        "property": json.loads(r["payload_json"]),
                        "createdAt": r["created_at"],
                    }
                )
            return out

    def delete_history(self, item_id: int) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM analysis_history WHERE id = ?", (item_id,))
            return cur.rowcount > 0

    def stats(self) -> dict[str, int]:
        with self._connect() as conn:
            cache_cnt = conn.execute("SELECT COUNT(*) FROM url_cache").fetchone()[0]
            hist_cnt = conn.execute("SELECT COUNT(*) FROM analysis_history").fetchone()[0]
            return {"cache_entries": int(cache_cnt), "history_entries": int(hist_cnt)}
