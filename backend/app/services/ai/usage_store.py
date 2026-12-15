from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta, timezone, tzinfo
import random
import sqlite3
from threading import Lock
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from app.core.auth import get_supabase_admin_client
from app.core.config import settings


class UsageStoreUnavailableError(Exception):
    """Raised when the configured persistent usage store cannot be reached."""


@dataclass(frozen=True)
class ReserveResult:
    allowed: bool
    limit_hit_key: str | None = None
    counts: dict[str, int] = field(default_factory=dict)


def get_usage_timezone() -> tzinfo:
    tz_name = settings.ai_usage_timezone.strip() or "Africa/Nairobi"
    try:
        return ZoneInfo(tz_name)
    except ZoneInfoNotFoundError:
        if tz_name == "Africa/Nairobi":
            return timezone(timedelta(hours=3), name="EAT")
        return timezone.utc


def get_usage_day(now: datetime | None = None) -> date:
    """Return today's date in the configured AI_USAGE_TIMEZONE."""
    tz = get_usage_timezone()
    current = now if now is not None else datetime.now(timezone.utc)
    if current.tzinfo is None:
        current = current.replace(tzinfo=timezone.utc)
    return current.astimezone(tz).date()


def get_next_reset_info(now: datetime | None = None) -> tuple[str, str]:
    """Return (ISO-8601 next midnight timestamp, short timezone label e.g. 'EAT')."""
    tz = get_usage_timezone()
    current = now if now is not None else datetime.now(timezone.utc)
    if current.tzinfo is None:
        current = current.replace(tzinfo=timezone.utc)
    local_now = current.astimezone(tz)
    next_day = local_now.date() + timedelta(days=1)
    next_midnight = datetime.combine(next_day, time.min, tzinfo=tz)
    tz_label = local_now.tzname() or settings.ai_usage_timezone
    return next_midnight.isoformat(), tz_label


class UsageStore(ABC):
    """Atomic, persistent interface for daily AI quota counters."""

    @abstractmethod
    def try_reserve(
        self,
        keys_with_limits: list[tuple[str, int]],
        day: date,
    ) -> ReserveResult:
        """Reserve 1 unit on every key iff ALL keys are below their limits."""

    @abstractmethod
    def release(self, keys: list[str], day: date) -> None:
        """Release 1 unit on each key (used when provider fails on our side)."""

    @abstractmethod
    def get_counts(self, keys: list[str], day: date) -> dict[str, int]:
        """Read current counts for the given keys on `day`."""


class InMemoryUsageStore(UsageStore):
    """Thread-safe in-memory UsageStore for unit tests."""

    def __init__(self) -> None:
        self._lock = Lock()
        self._counts: dict[tuple[str, date], int] = {}

    def try_reserve(
        self,
        keys_with_limits: list[tuple[str, int]],
        day: date,
    ) -> ReserveResult:
        with self._lock:
            for key, limit in keys_with_limits:
                if self._counts.get((key, day), 0) >= limit:
                    return ReserveResult(allowed=False, limit_hit_key=key)

            updated: dict[str, int] = {}
            for key, _limit in keys_with_limits:
                next_val = self._counts.get((key, day), 0) + 1
                self._counts[(key, day)] = next_val
                updated[key] = next_val
            return ReserveResult(allowed=True, counts=updated)

    def release(self, keys: list[str], day: date) -> None:
        with self._lock:
            for key in keys:
                cur = self._counts.get((key, day), 0)
                if cur > 0:
                    self._counts[(key, day)] = cur - 1

    def get_counts(self, keys: list[str], day: date) -> dict[str, int]:
        with self._lock:
            return {key: self._counts.get((key, day), 0) for key in keys}

    def reset(self) -> None:
        with self._lock:
            self._counts.clear()


class SqliteUsageStore(UsageStore):
    """SQLite UsageStore for local development only (WAL mode, atomic transactions)."""

    def __init__(self, db_path: str) -> None:
        self._db_path = db_path
        self._lock = Lock()
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self._db_path, timeout=5.0, isolation_level=None)
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA busy_timeout=5000;")
        return conn

    def _init_db(self) -> None:
        try:
            with self._connect() as conn:
                conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS ai_usage (
                        key TEXT NOT NULL,
                        usage_day TEXT NOT NULL,
                        count INTEGER NOT NULL DEFAULT 0,
                        updated_at TEXT NOT NULL,
                        PRIMARY KEY (key, usage_day)
                    )
                    """
                )
        except sqlite3.Error as exc:
            raise UsageStoreUnavailableError(
                "AI usage tracking is temporarily unavailable. Please try again in a moment."
            ) from exc

    def try_reserve(
        self,
        keys_with_limits: list[tuple[str, int]],
        day: date,
    ) -> ReserveResult:
        day_str = day.isoformat()
        now_str = datetime.now(timezone.utc).isoformat()
        with self._lock:
            try:
                with self._connect() as conn:
                    conn.execute("BEGIN IMMEDIATE;")
                    try:
                        for key, limit in keys_with_limits:
                            row = conn.execute(
                                "SELECT count FROM ai_usage WHERE key = ? AND usage_day = ?",
                                (key, day_str),
                            ).fetchone()
                            cur = int(row[0]) if row else 0
                            if cur >= limit:
                                conn.execute("ROLLBACK;")
                                return ReserveResult(allowed=False, limit_hit_key=key)

                        updated: dict[str, int] = {}
                        for key, _limit in keys_with_limits:
                            conn.execute(
                                """
                                INSERT INTO ai_usage (key, usage_day, count, updated_at)
                                VALUES (?, ?, 1, ?)
                                ON CONFLICT(key, usage_day) DO UPDATE SET
                                    count = ai_usage.count + 1,
                                    updated_at = excluded.updated_at
                                """,
                                (key, day_str, now_str),
                            )
                            row = conn.execute(
                                "SELECT count FROM ai_usage WHERE key = ? AND usage_day = ?",
                                (key, day_str),
                            ).fetchone()
                            updated[key] = int(row[0]) if row else 1

                        if random.random() < 0.05:
                            cutoff = (day - timedelta(days=14)).isoformat()
                            conn.execute(
                                "DELETE FROM ai_usage WHERE usage_day < ?",
                                (cutoff,),
                            )

                        conn.execute("COMMIT;")
                        return ReserveResult(allowed=True, counts=updated)
                    except Exception:
                        conn.execute("ROLLBACK;")
                        raise
            except sqlite3.Error as exc:
                raise UsageStoreUnavailableError(
                    "AI usage tracking is temporarily unavailable. Please try again in a moment."
                ) from exc

    def release(self, keys: list[str], day: date) -> None:
        if not keys:
            return
        day_str = day.isoformat()
        now_str = datetime.now(timezone.utc).isoformat()
        with self._lock:
            try:
                with self._connect() as conn:
                    conn.execute("BEGIN IMMEDIATE;")
                    for key in keys:
                        conn.execute(
                            """
                            UPDATE ai_usage
                            SET count = MAX(count - 1, 0), updated_at = ?
                            WHERE key = ? AND usage_day = ?
                            """,
                            (now_str, key, day_str),
                        )
                    conn.execute("COMMIT;")
            except sqlite3.Error:
                pass

    def get_counts(self, keys: list[str], day: date) -> dict[str, int]:
        if not keys:
            return {}
        day_str = day.isoformat()
        with self._lock:
            try:
                with self._connect() as conn:
                    placeholders = ",".join("?" for _ in keys)
                    rows = conn.execute(
                        f"SELECT key, count FROM ai_usage WHERE usage_day = ? AND key IN ({placeholders})",
                        [day_str, *keys],
                    ).fetchall()
                    found = {str(r[0]): int(r[1]) for r in rows}
                    return {k: found.get(k, 0) for k in keys}
            except sqlite3.Error as exc:
                raise UsageStoreUnavailableError(
                    "AI usage tracking is temporarily unavailable. Please try again in a moment."
                ) from exc


class SupabaseUsageStore(UsageStore):
    """Persistent atomic UsageStore backed by Supabase Postgres RPCs."""

    def _client(self):
        client = get_supabase_admin_client()
        if client is None:
            raise UsageStoreUnavailableError(
                "AI usage tracking is temporarily unavailable. Please try again in a moment."
            )
        return client

    def try_reserve(
        self,
        keys_with_limits: list[tuple[str, int]],
        day: date,
    ) -> ReserveResult:
        try:
            client = self._client()
            keys = [k for k, _ in keys_with_limits]
            limits = [lim for _, lim in keys_with_limits]
            resp = client.rpc(
                "reserve_ai_usage",
                {
                    "p_keys": keys,
                    "p_limits": limits,
                    "p_day": day.isoformat(),
                },
            ).execute()
            data = resp.data if isinstance(resp.data, dict) else {}
            allowed = bool(data.get("allowed", False))
            if not allowed:
                return ReserveResult(
                    allowed=False,
                    limit_hit_key=data.get("limit_hit_key"),
                )
            raw_counts = data.get("counts") or {}
            return ReserveResult(
                allowed=True,
                counts={str(k): int(v) for k, v in raw_counts.items()},
            )
        except UsageStoreUnavailableError:
            raise
        except Exception as exc:
            raise UsageStoreUnavailableError(
                "AI usage tracking is temporarily unavailable. Please try again in a moment."
            ) from exc

    def release(self, keys: list[str], day: date) -> None:
        if not keys:
            return
        try:
            client = self._client()
            client.rpc(
                "release_ai_usage",
                {"p_keys": keys, "p_day": day.isoformat()},
            ).execute()
        except Exception:
            pass

    def get_counts(self, keys: list[str], day: date) -> dict[str, int]:
        if not keys:
            return {}
        try:
            client = self._client()
            resp = (
                client.table("ai_usage")
                .select("key,count")
                .eq("usage_day", day.isoformat())
                .in_("key", keys)
                .execute()
            )
            rows = resp.data if isinstance(resp.data, list) else []
            found = {str(r["key"]): int(r["count"]) for r in rows}
            return {k: found.get(k, 0) for k in keys}
        except UsageStoreUnavailableError:
            raise
        except Exception as exc:
            raise UsageStoreUnavailableError(
                "AI usage tracking is temporarily unavailable. Please try again in a moment."
            ) from exc


_store_lock = Lock()
_cached_store: UsageStore | None = None
_cached_store_kind: str | None = None


def reset_usage_store_cache() -> None:
    """Reset cached UsageStore instance (used in tests)."""
    global _cached_store, _cached_store_kind
    with _store_lock:
        if isinstance(_cached_store, InMemoryUsageStore):
            _cached_store.reset()
        _cached_store = None
        _cached_store_kind = None


def get_usage_store() -> UsageStore:
    """Return the configured UsageStore instance."""
    global _cached_store, _cached_store_kind
    kind = settings.effective_ai_usage_store
    with _store_lock:
        if _cached_store is not None and _cached_store_kind == kind:
            return _cached_store
        if kind == "memory":
            _cached_store = InMemoryUsageStore()
        elif kind == "sqlite":
            _cached_store = SqliteUsageStore(settings.ai_sqlite_path)
        elif kind == "supabase":
            _cached_store = SupabaseUsageStore()
        else:
            raise UsageStoreUnavailableError(
                f"Unknown AI_USAGE_STORE '{kind}'."
            )
        _cached_store_kind = kind
        return _cached_store
