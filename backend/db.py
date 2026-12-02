"""Dual-backend persistence layer: PostgreSQL / Supabase (via DATABASE_URL) with automatic SQLite local fallback.
Stores 24h URL analysis cache, user analysis history, and imported Prefeitura ITBI transactions."""

from __future__ import annotations
import json
import os
import sqlite3
import time
from pathlib import Path
from typing import Any

DEFAULT_DB_PATH = Path(os.environ.get("VEREDITO_DB_PATH", Path(__file__).resolve().parent.parent / "veredito.db"))
CACHE_TTL_SECONDS = 24 * 60 * 60


def _normalize_pg_url(url: str) -> str:
    clean = url.strip()
    if clean.startswith("postgres://"):
        return "postgresql://" + clean[len("postgres://") :]
    return clean


class VereditoDB:
    def __init__(self, db_path: Path | str | None = None, database_url: str | None = None):
        env_url = (database_url if database_url is not None else os.environ.get("DATABASE_URL", "")).strip()
        # Only use PostgreSQL when no explicit local SQLite path was passed (keeps pytest tmp_path isolated)
        use_pg = bool(env_url.startswith(("postgres://", "postgresql://")) and db_path is None)

        self.backend_kind = "postgresql" if use_pg else "sqlite"
        self.database_url = _normalize_pg_url(env_url) if use_pg else ""
        self.db_path = Path(db_path) if db_path is not None else DEFAULT_DB_PATH
        if self.backend_kind == "sqlite":
            self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _ph(self, sql: str) -> str:
        """Translate '?' placeholders to '%s' when running on PostgreSQL."""
        return sql.replace("?", "%s") if self.backend_kind == "postgresql" else sql

    def _connect(self):
        if self.backend_kind == "postgresql":
            import psycopg
            from psycopg.rows import dict_row

            return psycopg.connect(self.database_url, row_factory=dict_row)
        conn = sqlite3.connect(str(self.db_path))
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        id_col = "SERIAL PRIMARY KEY" if self.backend_kind == "postgresql" else "INTEGER PRIMARY KEY AUTOINCREMENT"
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS url_cache (
                    clean_url TEXT PRIMARY KEY,
                    payload_json TEXT NOT NULL,
                    created_at BIGINT NOT NULL
                )
                """
            )
            conn.execute(
                f"""
                CREATE TABLE IF NOT EXISTS analysis_history (
                    id {id_col},
                    clean_url TEXT NOT NULL,
                    title TEXT NOT NULL,
                    cidade TEXT NOT NULL,
                    bairro TEXT NOT NULL,
                    preco DOUBLE PRECISION NOT NULL,
                    area DOUBLE PRECISION NOT NULL,
                    goal TEXT NOT NULL DEFAULT 'moradia',
                    payload_json TEXT NOT NULL,
                    created_at BIGINT NOT NULL
                )
                """
            )
            conn.execute(
                f"""
                CREATE TABLE IF NOT EXISTS itbi_transactions (
                    id {id_col},
                    slug TEXT NOT NULL,
                    bairro TEXT NOT NULL,
                    cidade TEXT NOT NULL,
                    street TEXT NOT NULL,
                    area_m2 DOUBLE PRECISION NOT NULL,
                    deed_value DOUBLE PRECISION NOT NULL,
                    deed_pm2 INTEGER NOT NULL,
                    tx_date TEXT NOT NULL,
                    source TEXT NOT NULL DEFAULT 'itbi_csv_prefeitura'
                )
                """
            )
            conn.execute("CREATE INDEX IF NOT EXISTS idx_itbi_slug ON itbi_transactions(slug)")
            if self.backend_kind == "postgresql":
                conn.commit()

    def get_cached(self, clean_url: str, ttl: int = CACHE_TTL_SECONDS) -> dict[str, Any] | None:
        now = int(time.time())
        with self._connect() as conn:
            row = conn.execute(
                self._ph("SELECT payload_json, created_at FROM url_cache WHERE clean_url = ?"),
                (clean_url,),
            ).fetchone()
            if not row:
                return None
            if now - int(row["created_at"]) > ttl:
                conn.execute(self._ph("DELETE FROM url_cache WHERE clean_url = ?"), (clean_url,))
                if self.backend_kind == "postgresql":
                    conn.commit()
                return None
            return json.loads(row["payload_json"])

    def set_cached(self, clean_url: str, payload: dict[str, Any]) -> None:
        now = int(time.time())
        with self._connect() as conn:
            conn.execute(
                self._ph(
                    """
                    INSERT INTO url_cache (clean_url, payload_json, created_at)
                    VALUES (?, ?, ?)
                    ON CONFLICT(clean_url) DO UPDATE SET
                        payload_json = excluded.payload_json,
                        created_at = excluded.created_at
                    """
                ),
                (clean_url, json.dumps(payload, ensure_ascii=False), now),
            )
            if self.backend_kind == "postgresql":
                conn.commit()

    def record_history(self, clean_url: str, prop: dict[str, Any], goal: str = "moradia") -> int:
        now = int(time.time())
        params = (
            clean_url,
            str(prop.get("nome", "Imóvel")),
            str(prop.get("cidade", "")),
            str(prop.get("bairro", "")),
            float(prop.get("preco", 0)),
            float(prop.get("m2Min", 0)),
            goal,
            json.dumps(prop, ensure_ascii=False),
            now,
        )
        with self._connect() as conn:
            conn.execute(self._ph("DELETE FROM analysis_history WHERE clean_url = ?"), (clean_url,))
            if self.backend_kind == "postgresql":
                row = conn.execute(
                    """
                    INSERT INTO analysis_history
                        (clean_url, title, cidade, bairro, preco, area, goal, payload_json, created_at)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                    RETURNING id
                    """,
                    params,
                ).fetchone()
                conn.commit()
                return int(row["id"])
            cur = conn.execute(
                """
                INSERT INTO analysis_history
                    (clean_url, title, cidade, bairro, preco, area, goal, payload_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                params,
            )
            return int(cur.lastrowid)

    def list_history(self, limit: int = 30) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                self._ph(
                    "SELECT id, clean_url, title, cidade, bairro, preco, area, goal, payload_json, created_at "
                    "FROM analysis_history ORDER BY created_at DESC LIMIT ?"
                ),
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
            cur = conn.execute(self._ph("DELETE FROM analysis_history WHERE id = ?"), (item_id,))
            if self.backend_kind == "postgresql":
                conn.commit()
            return cur.rowcount > 0

    def insert_itbi_transactions(self, rows: list[tuple[Any, ...]]) -> int:
        if not rows:
            return 0
        sql = self._ph(
            """
            INSERT INTO itbi_transactions (slug, bairro, cidade, street, area_m2, deed_value, deed_pm2, tx_date, source)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """
        )
        with self._connect() as conn:
            if self.backend_kind == "postgresql":
                with conn.cursor() as cur:
                    cur.executemany(sql, rows)
                conn.commit()
            else:
                conn.executemany(sql, rows)
        return len(rows)

    def list_itbi_transactions(self, slug: str, limit: int = 80) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                self._ph(
                    """
                    SELECT street, area_m2, deed_value, deed_pm2, tx_date, source
                    FROM itbi_transactions
                    WHERE slug = ?
                    ORDER BY id DESC
                    LIMIT ?
                    """
                ),
                (slug, limit),
            ).fetchall()
            return [dict(r) for r in rows]

    def stats(self) -> dict[str, Any]:
        with self._connect() as conn:
            c1 = conn.execute("SELECT COUNT(*) AS cnt FROM url_cache").fetchone()
            c2 = conn.execute("SELECT COUNT(*) AS cnt FROM analysis_history").fetchone()
            c3 = conn.execute("SELECT COUNT(*) AS cnt FROM itbi_transactions").fetchone()
            cache_cnt = int(c1["cnt"]) if isinstance(c1, dict) or hasattr(c1, "keys") else int(c1[0])
            hist_cnt = int(c2["cnt"]) if isinstance(c2, dict) or hasattr(c2, "keys") else int(c2[0])
            itbi_cnt = int(c3["cnt"]) if isinstance(c3, dict) or hasattr(c3, "keys") else int(c3[0])
            return {
                "db_backend": self.backend_kind,
                "cache_entries": cache_cnt,
                "history_entries": hist_cnt,
                "itbi_entries": itbi_cnt,
            }
