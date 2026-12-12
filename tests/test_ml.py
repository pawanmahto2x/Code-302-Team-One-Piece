"""Unit and contract tests for Phase 2 & 2B ML training, inference, MMR, and evaluation."""

import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from ml.clean_and_enrich import GENERIC_TAGS
from ml.inference import recommend_courses


def test_english_default_and_include_non_english():
    recs_en = recommend_courses(query="marketing digital", user_skills=["Digital Marketing"], top_k=20)
    assert len(recs_en) > 0
    assert all(r["language"] == "English" for r in recs_en)

    recs_all = recommend_courses(query="ciencia de datos python", top_k=50, include_non_english=True)
    assert any(r["language"] != "English" for r in recs_all)


def test_generic_tags_excluded_from_skill_overlap():
    recs = recommend_courses(
        query="machine learning",
        user_skills=["Critical Thinking", "Problem Solving", "Analytical Thinking"],
        top_k=5,
    )
    assert len(recs) == 5
    for r in recs:
        assert r["skill_overlap"] == 0.0
        assert r["matched_skills"] == []
        assert all(s not in GENERIC_TAGS for s in r["matched_skills"])


def test_mmr_reranking_returns_valid_distinct_courses():
    plain = recommend_courses(query="data science python", user_skills=["Python", "Data Science"], top_k=5, use_mmr=False)
    mmr = recommend_courses(query="data science python", user_skills=["Python", "Data Science"], top_k=5, use_mmr=True, mmr_lambda=0.7)
    assert len(mmr) == 5
    assert len({r["course_id"] for r in mmr}) == 5
    assert mmr[0]["course_id"] == plain[0]["course_id"]


def test_eval_metrics_structure_and_latency():
    eval_path = ROOT / "models" / "eval_metrics.json"
    assert eval_path.exists()
    data = json.loads(eval_path.read_text(encoding="utf-8"))
    assert data["split"]["total_queries"] >= 20
    assert data["split"]["tuning_count"] > 0
    assert data["split"]["test_count"] > 0
    assert data["split"]["hard_paraphrased_count"] == 6
    assert len(data["ablation_test"]) >= 7
    assert len(data["hard_paraphrased_subset"]) >= 7
    for row in data["ablation_test"]:
        assert "title_keywords" in row
        assert "ndcg_at_5_ci95" in row["title_keywords"]
        assert row["role_skill_coverage_sanity_check"]["status"] == "saturated_sanity_check"
        assert "mean_bayesian_rating" in row
        assert "difficulty_match_rate" in row
        assert "catalog_coverage_24_plus_15_pct" in row
    assert data["cluster_diagnostics"]["n_clusters"] == 12
    assert -1.0 <= data["cluster_diagnostics"]["silhouette_score_cosine"] <= 1.0
    assert data["latency_ms"]["p95_ms"] < 150.0
    assert "saturated sanity check" in data["interpretation"].lower()
