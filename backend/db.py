"""SQLite persistence layer (stdlib sqlite3) in data/app.db."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "data" / "app.db"
ENRICHED_CSV = ROOT / "data" / "processed" / "courses_enriched.csv"


def get_connection(db_path: Path = DB_PATH) -> sqlite3.Connection:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: Path = DB_PATH, csv_path: Path = ENRICHED_CSV) -> dict[str, int]:
    """Create tables (courses, saved_roadmaps, chat_sessions) and seed courses from CSV."""
    conn = get_connection(db_path)
    try:
        cur = conn.cursor()
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS courses (
                course_id INTEGER PRIMARY KEY,
                course_title TEXT NOT NULL,
                course_organization TEXT NOT NULL,
                course_Certificate_type TEXT NOT NULL,
                course_difficulty TEXT NOT NULL,
                difficulty_score REAL NOT NULL,
                course_rating REAL NOT NULL,
                enrolled_count INTEGER NOT NULL,
                log_enrolled REAL NOT NULL,
                bayesian_rating REAL NOT NULL,
                bayesian_norm REAL NOT NULL,
                language TEXT NOT NULL,
                domain_category TEXT NOT NULL,
                skill_tags TEXT NOT NULL,
                n_skills INTEGER NOT NULL,
                enriched_description TEXT NOT NULL
            )
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS saved_roadmaps (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                target_role TEXT NOT NULL,
                experience_level TEXT NOT NULL,
                weekly_hours INTEGER NOT NULL,
                user_skills_json TEXT NOT NULL,
                roadmap_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS chat_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT NOT NULL,
                user_message TEXT NOT NULL,
                intent TEXT NOT NULL,
                agent_reply TEXT NOT NULL,
                constraints_json TEXT NOT NULL,
                roadmap_json TEXT,
                created_at TEXT NOT NULL
            )
            """
        )

        # Seed courses table idempotently if empty or row count differs
        existing_count = cur.execute("SELECT COUNT(*) FROM courses").fetchone()[0]
        if csv_path.exists():
            df = pd.read_csv(csv_path)
            if existing_count != len(df):
                cur.execute("DELETE FROM courses")
                rows = [
                    (
                        int(r["course_id"]),
                        str(r["course_title"]),
                        str(r["course_organization"]),
                        str(r["course_Certificate_type"]),
                        str(r["course_difficulty"]),
                        float(r["difficulty_score"]),
                        float(r["course_rating"]),
                        int(r["enrolled_count"]),
                        float(r["log_enrolled"]),
                        float(r["bayesian_rating"]),
                        float(r["bayesian_norm"]),
                        str(r["language"]),
                        str(r["domain_category"]),
                        str(r["skill_tags"]),
                        int(r["n_skills"]),
                        str(r["enriched_description"]),
                    )
                    for _, r in df.iterrows()
                ]
                cur.executemany(
                    """
                    INSERT INTO courses (
                        course_id, course_title, course_organization, course_Certificate_type,
                        course_difficulty, difficulty_score, course_rating, enrolled_count,
                        log_enrolled, bayesian_rating, bayesian_norm, language,
                        domain_category, skill_tags, n_skills, enriched_description
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    rows,
                )
        conn.commit()
        return get_db_stats(db_path)
    finally:
        conn.close()


def get_db_stats(db_path: Path = DB_PATH) -> dict[str, int]:
    conn = get_connection(db_path)
    try:
        courses_cnt = conn.execute("SELECT COUNT(*) FROM courses").fetchone()[0]
        roadmaps_cnt = conn.execute("SELECT COUNT(*) FROM saved_roadmaps").fetchone()[0]
        chats_cnt = conn.execute("SELECT COUNT(*) FROM chat_sessions").fetchone()[0]
        return {
            "courses": int(courses_cnt),
            "saved_roadmaps": int(roadmaps_cnt),
            "chat_sessions": int(chats_cnt),
        }
    finally:
        conn.close()


def save_roadmap(
    name: str,
    target_role: str,
    experience_level: str,
    weekly_hours: int,
    user_skills: list[str],
    roadmap: dict,
    db_path: Path = DB_PATH,
) -> dict:
    created_at = datetime.now(timezone.utc).isoformat()
    conn = get_connection(db_path)
    try:
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO saved_roadmaps (
                name, target_role, experience_level, weekly_hours,
                user_skills_json, roadmap_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                name,
                target_role,
                experience_level,
                int(weekly_hours),
                json.dumps(user_skills, ensure_ascii=False),
                json.dumps(roadmap, ensure_ascii=False),
                created_at,
            ),
        )
        conn.commit()
        row_id = int(cur.lastrowid)
        return {
            "id": row_id,
            "name": name,
            "target_role": target_role,
            "experience_level": experience_level,
            "weekly_hours": int(weekly_hours),
            "user_skills": user_skills,
            "roadmap": roadmap,
            "created_at": created_at,
        }
    finally:
        conn.close()


def list_saved_roadmaps(db_path: Path = DB_PATH) -> list[dict]:
    conn = get_connection(db_path)
    try:
        rows = conn.execute(
            "SELECT * FROM saved_roadmaps ORDER BY id DESC"
        ).fetchall()
        out = []
        for row in rows:
            out.append(
                {
                    "id": int(row["id"]),
                    "name": str(row["name"]),
                    "target_role": str(row["target_role"]),
                    "experience_level": str(row["experience_level"]),
                    "weekly_hours": int(row["weekly_hours"]),
                    "user_skills": json.loads(row["user_skills_json"]),
                    "roadmap": json.loads(row["roadmap_json"]),
                    "created_at": str(row["created_at"]),
                }
            )
        return out
    finally:
        conn.close()


def delete_saved_roadmap(roadmap_id: int, db_path: Path = DB_PATH) -> bool:
    conn = get_connection(db_path)
    try:
        cur = conn.cursor()
        cur.execute("DELETE FROM saved_roadmaps WHERE id = ?", (int(roadmap_id),))
        conn.commit()
        return cur.rowcount > 0
    finally:
        conn.close()


def log_chat_turn(
    session_id: str,
    user_message: str,
    intent: str,
    agent_reply: str,
    constraints: dict,
    roadmap: dict | None = None,
    db_path: Path = DB_PATH,
) -> int:
    created_at = datetime.now(timezone.utc).isoformat()
    conn = get_connection(db_path)
    try:
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO chat_sessions (
                session_id, user_message, intent, agent_reply,
                constraints_json, roadmap_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                session_id,
                user_message,
                intent,
                agent_reply,
                json.dumps(constraints, ensure_ascii=False),
                json.dumps(roadmap, ensure_ascii=False) if roadmap is not None else None,
                created_at,
            ),
        )
        conn.commit()
        return int(cur.lastrowid)
    finally:
        conn.close()
