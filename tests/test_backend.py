"""Integration tests for Phase 3 SQLite DB, Career Agent, and FastAPI endpoints."""

from pathlib import Path
import sys

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from backend.agent import compute_agent_role_coverage
from backend.main import app


def test_all_endpoints_and_sqlite_persistence():
    with TestClient(app) as client:
        # 1. Health + DB tables
        h = client.get("/api/health")
        assert h.status_code == 200
        hd = h.json()
        assert hd["status"] == "ok"
        assert hd["model_loaded"] is True
        assert hd["db_tables"]["courses"] == 891
        assert hd["roles_count"] == 15

        # 2. Roles
        r = client.get("/api/roles")
        assert r.status_code == 200
        assert r.json()["count"] == 15

        # 3. Direct ML recommend
        rec = client.post(
            "/api/recommend",
            json={
                "query": "machine learning deep learning python",
                "skills": ["Python", "Machine Learning"],
                "target_difficulty": "Intermediate",
                "use_mmr": True,
                "top_k": 5,
            },
        )
        assert rec.status_code == 200
        recd = rec.json()
        assert recd["count"] == 5
        assert recd["latency_ms"] < 150.0
        assert all(c["language"] == "English" for c in recd["recommendations"])

        # 4. Catalog-gap role roadmap (Cybersecurity Analyst has Cryptography & Privacy gaps)
        rm = client.post(
            "/api/roadmap",
            json={
                "target_role": "Cybersecurity Analyst",
                "user_skills": ["Networking"],
                "experience_level": "Beginner",
                "weekly_hours": 10,
            },
        )
        assert rm.status_code == 200
        rmd = rm.json()
        assert "Cryptography" in rmd["skill_gap"]["catalog_gaps"]
        assert "Privacy" in rmd["skill_gap"]["catalog_gaps"]
        assert rmd["skill_gap"]["catalog_gap_notice"] is not None
        assert [s["stage_name"] for s in rmd["stages"]] == ["Foundations", "Core Skills", "Career Capstone"]
        assert 4 <= rmd["total_courses"] <= 6
        assert all(len(s["courses"]) >= 1 for s in rmd["stages"])

        # 5. Save & list roadmaps in SQLite
        sv = client.post(
            "/api/roadmaps",
            json={
                "name": "Cybersecurity Demo Plan",
                "target_role": "Cybersecurity Analyst",
                "experience_level": "Beginner",
                "weekly_hours": 10,
                "user_skills": ["Networking"],
                "roadmap": rmd,
            },
        )
        assert sv.status_code == 200
        saved_id = sv.json()["id"]

        lst = client.get("/api/roadmaps")
        assert lst.status_code == 200
        assert any(item["id"] == saved_id for item in lst.json()["items"])

        # 6. Deterministic agent chat without API key
        base_constraints = {
            "target_role": "ML Engineer",
            "user_skills": ["Statistics"],
            "experience_level": "Beginner",
            "weekly_hours": 10,
            "exclude_skills": [],
            "organization": None,
            "difficulty": None,
            "include_non_english": False,
        }
        c1 = client.post(
            "/api/agent/chat",
            json={"session_id": "test-s1", "message": "Skip Python and only beginner courses", "constraints": base_constraints},
        )
        assert c1.status_code == 200
        c1d = c1.json()
        assert c1d["llm_used"] is False
        assert "Python" in c1d["constraints"]["exclude_skills"] or c1d["constraints"]["difficulty"] == "Beginner"

        c2 = client.post(
            "/api/agent/chat",
            json={"session_id": "test-s1", "message": "Why this course?", "constraints": c1d["constraints"]},
        )
        assert c2.status_code == 200
        assert c2.json()["intent"] == "why_course"
        assert "ContentSim" in c2.json()["reply"]

        c3 = client.post(
            "/api/agent/chat",
            json={"session_id": "test-s1", "message": "Only courses from IBM", "constraints": c1d["constraints"]},
        )
        assert c3.status_code == 200
        assert c3.json()["intent"] == "filter_organization"
        assert c3.json()["constraints"]["organization"] == "IBM"

        # 7. Metrics (incl. agent_role_coverage)
        met = client.get("/api/metrics")
        assert met.status_code == 200
        metd = met.json()
        arc = metd["agent_role_coverage"]
        assert arc["n_roles"] == 15
        assert arc["skill_coverage_label"] == "completeness check (tag-based, circular)"
        assert arc["mean_non_circular_title_relevance_pct"] >= 60.0
        assert arc["mean_available_core_coverage_pct"] >= 80.0

        # 8. EDA endpoint & static figure
        eda = client.get("/api/eda")
        assert eda.status_code == 200
        ed = eda.json()
        assert len(ed["figures"]) == 9
        assert 8 <= len(ed["insights"]) <= 10
        img = client.get(ed["figures"][0]["url"])
        assert img.status_code == 200
        assert img.headers["content-type"].startswith("image/png")


def test_end_to_end_15_role_coverage():
    cov = compute_agent_role_coverage()
    assert cov["n_roles"] == 15
    for r in cov["roles"]:
        assert 4 <= r["n_courses"] <= 6
        assert r["unique_clusters"] >= 2


def test_prerequisite_ordering_ml_engineer():
    from backend.agent import generate_roadmap

    rm = generate_roadmap(target_role="ML Engineer", user_skills=[], experience_level="Beginner", weekly_hours=10)
    stage1 = rm.stages[0].courses
    assert len(stage1) >= 1
    first = stage1[0]
    first_tags = set(first.skill_tags)
    first_title = first.course_title.lower()
    assert ("Python" in first_tags or "intro" in first_title or "what is" in first_title or first.prerequisite_tier == 0), (
        f"Expected Python/intro tier-0 course first in Stage 1, got {first.course_title}"
    )
    # No deep-learning course may appear before the tier-0 foundation course
    assert "Deep Learning" not in first_tags and "deep learning" not in first_title
    # Stage 1 difficulty <= Stage 3 difficulty
    s1_max = max(c.difficulty_score for c in rm.stages[0].courses)
    s3_min = min(c.difficulty_score for c in rm.stages[2].courses)
    assert s1_max <= s3_min

