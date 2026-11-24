import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from uuid import UUID

from app.config import ARCHIVE_RETENTION_DAYS, DATABASE_URL, SQLITE_PATH


def database_kind() -> str:
    return "postgresql" if DATABASE_URL else "sqlite"


def _connect() -> sqlite3.Connection:
    if DATABASE_URL:
        raise RuntimeError("PostgreSQL is configured but no PostgreSQL driver is installed.")
    path = Path(SQLITE_PATH)
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database() -> None:
    if DATABASE_URL:
        return
    with _connect() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS conversations (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                archived INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
            );
            """
        )


def check_database() -> bool:
    try:
        if DATABASE_URL:
            return False
        with _connect() as connection:
            connection.execute("SELECT 1").fetchone()
        return True
    except Exception:
        return False


def ensure_conversation(session_id: str, title: str) -> None:
    UUID(session_id)
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as connection:
        connection.execute(
            "INSERT OR IGNORE INTO conversations (id, title, archived, created_at, updated_at) VALUES (?, ?, 0, ?, ?)",
            (session_id, title, now, now),
        )


def add_chat_message(session_id: str, role: str, content: str) -> None:
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as connection:
        connection.execute(
            "INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, ?, ?, ?)",
            (session_id, role, content, now),
        )
        connection.execute(
            "UPDATE conversations SET updated_at = ? WHERE id = ?", (now, session_id)
        )


def get_chat_history(session_id: str) -> list[dict[str, str]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY id",
            (session_id,),
        ).fetchall()
    return [{"role": row["role"], "content": row["content"]} for row in rows]


def list_conversations() -> list[dict[str, Any]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT id, title, created_at, updated_at FROM conversations WHERE archived = 0 ORDER BY updated_at DESC"
        ).fetchall()
    return [dict(row) for row in rows]


def get_conversation_messages(session_id: str) -> list[dict[str, Any]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT id, role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY id",
            (session_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def rename_conversation(session_id: str, title: str) -> bool:
    with _connect() as connection:
        cursor = connection.execute(
            "UPDATE conversations SET title = ? WHERE id = ?", (title, session_id)
        )
    return cursor.rowcount > 0


def delete_conversation(session_id: str) -> bool:
    with _connect() as connection:
        cursor = connection.execute(
            "UPDATE conversations SET archived = 1 WHERE id = ?", (session_id,)
        )
    return cursor.rowcount > 0


def archive_conversation(session_id: str) -> bool:
    with _connect() as connection:
        cursor = connection.execute(
            "UPDATE conversations SET archived = 1 WHERE id = ?", (session_id,)
        )
    return cursor.rowcount > 0


def restore_conversation(session_id: str) -> bool:
    with _connect() as connection:
        cursor = connection.execute(
            "UPDATE conversations SET archived = 0 WHERE id = ?", (session_id,)
        )
    return cursor.rowcount > 0


def list_archived_conversations() -> list[dict[str, Any]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT id, title, created_at, updated_at FROM conversations WHERE archived = 1 ORDER BY updated_at DESC"
        ).fetchall()
    return [dict(row) for row in rows]


def get_archive_status(session_id: str) -> dict[str, Any] | None:
    with _connect() as connection:
        row = connection.execute(
            "SELECT archived, updated_at FROM conversations WHERE id = ?", (session_id,)
        ).fetchone()
    if row is None or not row["archived"]:
        return None
    expires = datetime.fromisoformat(row["updated_at"]) + timedelta(
        days=ARCHIVE_RETENTION_DAYS
    )
    return {"archived": True, "expires_at": expires.isoformat()}


def purge_expired_archives() -> None:
    cutoff = (datetime.now(timezone.utc) - timedelta(days=ARCHIVE_RETENTION_DAYS)).isoformat()
    with _connect() as connection:
        expired = connection.execute(
            "SELECT id FROM conversations WHERE archived = 1 AND updated_at < ?", (cutoff,)
        ).fetchall()
        for row in expired:
            connection.execute("DELETE FROM messages WHERE conversation_id = ?", (row["id"],))
            connection.execute("DELETE FROM conversations WHERE id = ?", (row["id"],))
