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

        # 2. Roles + Skills catalog
        r = client.get("/api/roles")
        assert r.status_code == 200
        assert r.json()["count"] == 15

        sk = client.get("/api/skills")
        assert sk.status_code == 200
        skd = sk.json()
        assert skd["count"] >= 140
        skill_names = {item["skill"] for item in skd["skills"]}
        assert "Python" in skill_names
        assert "Critical Thinking" not in skill_names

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

        del_res = client.delete(f"/api/roadmaps/{saved_id}")
        assert del_res.status_code == 200
        assert del_res.json()["deleted"] is True
        del_missing = client.delete(f"/api/roadmaps/{saved_id}")
        assert del_missing.status_code == 404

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
    ordered = [c for st in rm.stages for c in st.courses]
    titles = [c.course_title for c in ordered]

    py_idx = next(
        (i for i, c in enumerate(ordered) if "Python" in c.skill_tags or "python" in c.course_title.lower() or "programming" in c.course_title.lower()),
        None,
    )
    stanford_idx = next(
        (i for i, c in enumerate(ordered) if "machine learning (stanford" in c.course_title.lower()),
        None,
    )
    dl_indices = [
        i
        for i, c in enumerate(ordered)
        if ("Deep Learning" in c.skill_tags or "deep learning" in c.course_title.lower() or "neural network" in c.course_title.lower())
        and "machine learning (stanford" not in c.course_title.lower()
    ]

    assert py_idx is not None, f"Missing Python/intro course in {titles}"
    assert stanford_idx is not None, f"Missing Stanford Machine Learning in {titles}"
    if dl_indices:
        first_dl = min(dl_indices)
        assert py_idx < first_dl, f"Python ({titles[py_idx]}) must precede DL ({titles[first_dl]})"
        assert stanford_idx < first_dl, f"Stanford ML ({titles[stanford_idx]}) must precede DL ({titles[first_dl]})"

    # Stage 3 holds highest-tier or highest-difficulty courses
    s1_max_tier = max(c.prerequisite_tier for c in rm.stages[0].courses)
    s3_min_tier = min(c.prerequisite_tier for c in rm.stages[2].courses)
    assert s1_max_tier <= s3_min_tier


def test_specialization_component_dedupe():
    from backend.agent import generate_roadmap, is_specialization_component_pair, load_roles

    pwc_course = {
        "course_organization": "PwC",
        "course_title": "Data Visualization with Advanced Excel",
        "course_Certificate_type": "COURSE",
    }
    pwc_spec = {
        "course_organization": "PwC",
        "course_title": "Data Analysis and Presentation Skills: the PwC Approach",
        "course_Certificate_type": "SPECIALIZATION",
    }
    assert is_specialization_component_pair(pwc_course, pwc_spec)

    for role_name in load_roles():
        rm = generate_roadmap(target_role=role_name, user_skills=[], experience_level="Beginner", weekly_hours=10)
        courses = [c.model_dump() for st in rm.stages for c in st.courses]
        for i in range(len(courses)):
            for j in range(i + 1, len(courses)):
                assert not is_specialization_component_pair(courses[i], courses[j]), (
                    f"{role_name} kept specialization/component pair: {courses[i]['course_title']} & {courses[j]['course_title']}"
                )


def test_tensorflow_series_ordering_ml_engineer():
    from backend.agent import _apply_same_org_series_order, generate_roadmap

    # 1. Beginner -> ML Engineer (no-skills persona):
    #    - Dedicated Python/programming-basics course seeded in Stage 1 (not dropped if Tier-0 weak match)
    #    - Introduction to TensorFlow appears globally before Convolutional Neural Networks
    rm_beg = generate_roadmap(
        target_role="ML Engineer",
        user_skills=[],
        experience_level="Beginner",
        weekly_hours=10,
    )
    s1_titles = [c.course_title.lower() for c in rm_beg.stages[0].courses]
    assert any(
        k in t
        for t in s1_titles
        for k in ("python basics", "crash course on python", "programming for everybody", "programming fundamentals")
    ), f"Expected dedicated Python/programming-basics course in Stage 1, got {s1_titles}"

    beg_titles = [c.course_title for st in rm_beg.stages for c in st.courses]
    beg_intro = next((i for i, t in enumerate(beg_titles) if "introduction to tensorflow" in t.lower()), None)
    beg_cnn = next((i for i, t in enumerate(beg_titles) if "convolutional neural networks" in t.lower()), None)
    assert beg_intro is not None, f"Missing Introduction to TensorFlow in {beg_titles}"
    assert beg_cnn is not None, f"Missing Convolutional Neural Networks in {beg_titles}"
    assert beg_intro < beg_cnn, f"Expected Introduction to TensorFlow ({beg_intro}) before CNN ({beg_cnn}) in {beg_titles}"

    # 2. End-to-end ML Engineer (SYIT Student persona): Introduction to TensorFlow must precede CNN in TensorFlow
    rm = generate_roadmap(
        target_role="ML Engineer",
        user_skills=["Python", "Statistics"],
        experience_level="Beginner",
        weekly_hours=10,
    )
    titles = [c.course_title for st in rm.stages for c in st.courses]
    intro_idx = next((i for i, t in enumerate(titles) if "introduction to tensorflow" in t.lower()), None)
    cnn_idx = next((i for i, t in enumerate(titles) if "convolutional neural networks in tensorflow" in t.lower()), None)
    assert intro_idx is not None, f"Missing Introduction to TensorFlow in {titles}"
    assert cnn_idx is not None, f"Missing Convolutional Neural Networks in TensorFlow in {titles}"
    assert intro_idx < cnn_idx, f"Expected Introduction to TensorFlow ({intro_idx}) before CNN ({cnn_idx}) in {titles}"

    # 2. Direct within-stage check when CNN has a higher match score than Intro to TensorFlow
    within_stage = _apply_same_org_series_order([
        {
            "course_title": "Convolutional Neural Networks in TensorFlow",
            "course_organization": "deeplearning.ai",
            "prerequisite_tier": 2,
        },
        {
            "course_title": "Introduction to TensorFlow for Artificial Intelligence, Machine Learning, and Deep Learning",
            "course_organization": "deeplearning.ai",
            "prerequisite_tier": 2,
        },
    ])
    assert within_stage[0]["course_title"].lower().startswith("introduction to tensorflow")


def test_non_it_security_courses_excluded_from_cybersecurity():
    import pandas as pd
    from backend.agent import generate_roadmap

    df = pd.read_csv("data/processed/courses_enriched.csv")
    for cid in (460, 721):
        row = df[df["course_id"] == cid].iloc[0]
        assert row["domain_category"] == "Humanities & Social Sciences"
        tags = set(str(row["skill_tags"]).split("|"))
        assert not (tags & {"Cybersecurity", "Cloud Security", "Incident Response"})

    rm = generate_roadmap(target_role="Cybersecurity Analyst", user_skills=[], experience_level="Beginner", weekly_hours=10)
    titles = {c.course_title.lower() for st in rm.stages for c in st.courses}
    assert "security & safety challenges in a globalized world" not in titles
    assert "international security management" not in titles


def test_goal_text_and_popular_endpoint():
    with TestClient(app) as client:
        rm = client.post(
            "/api/roadmap",
            json={
                "target_role": "ML Engineer",
                "user_skills": ["Python"],
                "experience_level": "Beginner",
                "weekly_hours": 10,
                "goal_text": "computer vision",
            },
        )
        assert rm.status_code == 200
        rmd = rm.json()
        assert rmd["goal_text"] == "computer vision"

        pop = client.get("/api/popular?domain=Data%20%26%20AI&level=Beginner&limit=6")
        assert pop.status_code == 200
        pd_data = pop.json()
        assert len(pd_data["popular_with_learners"]) == 6
        assert len(pd_data["top_rated"]) == 6
        for item in pd_data["popular_with_learners"] + pd_data["top_rated"]:
            assert item["language"] == "English"
            assert item["domain_category"] == "Data & AI"
            assert item["course_difficulty"] == "Beginner"
        enrolled = [c["enrolled_count"] for c in pd_data["popular_with_learners"]]
        assert enrolled == sorted(enrolled, reverse=True)
        bayes = [c["bayesian_rating"] for c in pd_data["top_rated"]]
        assert bayes == sorted(bayes, reverse=True)

        pop_all = client.get("/api/popular?limit=10")
        assert pop_all.status_code == 200
        for item in pop_all.json()["popular_with_learners"] + pop_all.json()["top_rated"]:
            assert item["language"] == "English"
            assert item["domain_category"] != "General"

        # Cache-Control headers + gzip compression
        eda_fig = client.get("/reports/eda/insights.json", headers={"Accept-Encoding": "gzip"})
        assert eda_fig.status_code == 200
        assert "max-age=3600" in eda_fig.headers.get("cache-control", "")
        root_res = client.get("/")
        if root_res.status_code == 200:
            assert root_res.headers.get("cache-control") == "no-cache"



