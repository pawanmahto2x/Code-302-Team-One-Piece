"""Hybrid course recommendation inference engine for Code302."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Iterable

import joblib
import numpy as np
import pandas as pd
from sklearn.preprocessing import normalize

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from ml.clean_and_enrich import DIFFICULTY_MAP, GENERIC_TAGS

MODEL_PATH = ROOT / "models" / "recommender_pipeline.joblib"

_PIPELINE_CACHE: dict | None = None

DEFAULT_WEIGHTS = (0.55, 0.20, 0.15, 0.10)
NO_SKILL_WEIGHTS = (0.75, 0.00, 0.15, 0.10)


def get_pipeline(model_path: Path = MODEL_PATH, force_reload: bool = False) -> dict:
    global _PIPELINE_CACHE
    if _PIPELINE_CACHE is None or force_reload:
        if not model_path.exists():
            from ml.train import train_pipeline

            train_pipeline(model_path=model_path)
        _PIPELINE_CACHE = joblib.load(model_path)
    return _PIPELINE_CACHE


def _parse_skills_list(skills_str: str) -> list[str]:
    return [t.strip() for t in str(skills_str).split("|") if t.strip()]


def _min_max_norm(arr: np.ndarray) -> np.ndarray:
    if len(arr) == 0:
        return arr
    lo = float(arr.min())
    hi = float(arr.max())
    if hi - lo < 1e-12:
        return np.ones_like(arr, dtype=float) if hi > 0 else np.zeros_like(arr, dtype=float)
    return (arr - lo) / (hi - lo)


def _filter_mask(
    courses: pd.DataFrame,
    include_non_english: bool = False,
    difficulty: str | None = None,
    certificate_type: str | None = None,
    organization: str | None = None,
    exclude_skills: Iterable[str] | None = None,
    exclude_domains: Iterable[str] | None = None,
) -> np.ndarray:
    mask = np.ones(len(courses), dtype=bool)
    if not include_non_english:
        mask &= (courses["language"] == "English").to_numpy()
    if difficulty:
        mask &= (courses["course_difficulty"].str.lower() == difficulty.strip().lower()).to_numpy()
    if certificate_type:
        mask &= (courses["course_Certificate_type"].str.upper() == certificate_type.strip().upper()).to_numpy()
    if organization:
        org_q = organization.strip().lower()
        mask &= courses["course_organization"].str.lower().str.contains(org_q, regex=False).to_numpy()
    if exclude_domains:
        ex_doms = {d.strip().lower() for d in exclude_domains if d.strip()}
        if ex_doms:
            mask &= (~courses["domain_category"].str.lower().isin(ex_doms)).to_numpy()
    if exclude_skills:
        ex_set = {s.strip().lower() for s in exclude_skills if s and s.strip()}
        if ex_set:
            has_excluded = courses["skill_tags"].fillna("").apply(
                lambda s: any(t.strip().lower() in ex_set for t in str(s).split("|") if t.strip())
            )
            mask &= (~has_excluded).to_numpy()
    return mask


def _mmr_select(
    candidate_positions: np.ndarray,
    scores: np.ndarray,
    svd_norm_cand: np.ndarray,
    top_k: int,
    mmr_lambda: float = 0.7,
) -> list[int]:
    """Maximal Marginal Relevance (MMR) selection balancing relevance and SVD diversity."""
    if len(candidate_positions) <= 1 or top_k <= 1:
        return candidate_positions[:top_k].tolist()

    pool_size = min(len(candidate_positions), max(top_k * 5, 30))
    pool = candidate_positions[:pool_size]
    rel = scores[pool]
    rel_norm = _min_max_norm(rel)

    selected: list[int] = [int(pool[0])]
    remaining = list(range(1, len(pool)))

    while len(selected) < top_k and remaining:
        sel_vecs = svd_norm_cand[selected]
        best_pos = -1
        best_mmr = -1e9
        for r_idx in remaining:
            cand_idx = int(pool[r_idx])
            sims = sel_vecs @ svd_norm_cand[cand_idx]
            max_sim = float(np.max(sims))
            mmr_score = mmr_lambda * float(rel_norm[r_idx]) - (1.0 - mmr_lambda) * max_sim
            if mmr_score > best_mmr:
                best_mmr = mmr_score
                best_pos = r_idx
        selected.append(int(pool[best_pos]))
        remaining.remove(best_pos)

    return selected


def recommend_courses(
    query: str = "",
    user_skills: Iterable[str] | None = None,
    target_difficulty: str | None = None,
    difficulty: str | None = None,
    certificate_type: str | None = None,
    organization: str | None = None,
    exclude_skills: Iterable[str] | None = None,
    exclude_domains: Iterable[str] | None = None,
    top_k: int = 10,
    include_non_english: bool = False,
    weights: tuple[float, float, float, float] | None = None,
    scoring_mode: str = "hybrid",
    use_mmr: bool = False,
    mmr_lambda: float = 0.7,
    model_path: Path = MODEL_PATH,
) -> list[dict]:
    """Recommend courses using the trained TF-IDF/SVD + Hybrid scoring engine.

    scoring_mode:
      - 'hybrid': weighted combination of SVD ContentSim, SkillOverlap, BayesianNorm, DifficultyFit
      - 'tfidf_only': cosine similarity in raw TF-IDF space (for baseline evaluation)
      - 'popularity_only': ranked purely by bayesian_norm (for baseline evaluation)
    """
    pipe = get_pipeline(model_path=model_path)
    courses: pd.DataFrame = pipe["courses"]

    mask = _filter_mask(
        courses,
        include_non_english=include_non_english,
        difficulty=difficulty,
        certificate_type=certificate_type,
        organization=organization,
        exclude_skills=exclude_skills,
        exclude_domains=exclude_domains,
    )
    cand_indices = np.where(mask)[0]
    if len(cand_indices) == 0:
        return []

    cand_df = courses.iloc[cand_indices]

    # Filter generic filler tags from query skills (Decision 6)
    raw_skills = [s.strip() for s in (user_skills or []) if s and s.strip()]
    clean_skills = [s for s in raw_skills if s not in GENERIC_TAGS]
    clean_skill_lookup = {s.lower(): s for s in clean_skills}

    query_text = " ".join(part for part in [query.strip(), " ".join(clean_skills)] if part).strip()
    if not query_text:
        query_text = " ".join(raw_skills) if raw_skills else "career skills course"

    # Compute SVD ContentSim (cosine similarity in L2-normalized SVD space, min-max normalized)
    q_tfidf = pipe["tfidf"].transform([query_text])
    q_svd = pipe["svd"].transform(q_tfidf)
    q_svd_norm = normalize(q_svd, norm="l2")[0]
    svd_cand = pipe["svd_norm"][cand_indices]
    raw_svd_sim = svd_cand @ q_svd_norm
    content_sim = _min_max_norm(raw_svd_sim)

    # Compute SkillOverlap (excluding generic filler tags)
    matched_skills_list: list[list[str]] = []
    skill_overlap = np.zeros(len(cand_indices), dtype=float)
    n_q_skills = len(clean_skill_lookup)
    for idx_pos, tags_str in enumerate(cand_df["skill_tags"].fillna("")):
        tags = _parse_skills_list(tags_str)
        non_generic = [t for t in tags if t not in GENERIC_TAGS]
        matched = [t for t in non_generic if t.lower() in clean_skill_lookup]
        matched_skills_list.append(matched)
        if n_q_skills > 0:
            skill_overlap[idx_pos] = len(matched) / n_q_skills

    # Bayesian quality term (already 0-1 normalized)
    bayesian_norm = cand_df["bayesian_norm"].to_numpy(dtype=float)

    # DifficultyFit term
    if target_difficulty and target_difficulty.strip().title() in DIFFICULTY_MAP:
        t_score = DIFFICULTY_MAP[target_difficulty.strip().title()]
        d_scores = cand_df["difficulty_score"].to_numpy(dtype=float)
        difficulty_fit = np.clip(1.0 - np.abs(t_score - d_scores) / 2.0, 0.0, 1.0)
    else:
        difficulty_fit = np.ones(len(cand_indices), dtype=float)

    # Select final score according to scoring_mode and weights
    if scoring_mode == "popularity_only":
        final_scores = bayesian_norm
    elif scoring_mode == "tfidf_only":
        tfidf_cand = pipe["tfidf_matrix"][cand_indices]
        q_tfidf_norm = normalize(q_tfidf, norm="l2")
        raw_tfidf_sim = (tfidf_cand @ q_tfidf_norm.T).toarray().ravel()
        final_scores = _min_max_norm(raw_tfidf_sim)
    else:
        if weights is not None:
            w_c, w_s, w_q, w_d = weights
            if n_q_skills == 0 and w_s > 0:
                # Shift unused skill weight to content similarity when no skills are supplied
                w_c = w_c + w_s
                w_s = 0.0
        elif n_q_skills > 0:
            w_c, w_s, w_q, w_d = DEFAULT_WEIGHTS
        else:
            w_c, w_s, w_q, w_d = NO_SKILL_WEIGHTS

        final_scores = (
            w_c * content_sim
            + w_s * skill_overlap
            + w_q * bayesian_norm
            + w_d * difficulty_fit
        )

    # Sort descending by final_score, tie-break by bayesian_norm then course_id
    order = np.lexsort((
        -cand_df["course_id"].to_numpy(dtype=int),
        -bayesian_norm,
        -final_scores,
    ))
    k_limit = max(1, min(top_k, len(order)))
    if use_mmr and scoring_mode == "hybrid":
        top_order = _mmr_select(order, final_scores, svd_cand, top_k=k_limit, mmr_lambda=mmr_lambda)
    else:
        top_order = order[:k_limit]

    results: list[dict] = []
    for pos in top_order:
        row = cand_df.iloc[pos]
        matched = matched_skills_list[pos]
        c_sim = float(content_sim[pos])
        s_ov = float(skill_overlap[pos])
        b_norm = float(bayesian_norm[pos])
        d_fit = float(difficulty_fit[pos])
        f_score = float(final_scores[pos])

        why: list[str] = []
        if matched:
            why.append(f"Matches: {', '.join(matched[:3])}")
        if c_sim >= 0.70:
            why.append("Strong semantic topic match")
        if b_norm >= 0.75:
            why.append(f"Top-rated ({row['course_rating']:.1f}★, {int(row['enrolled_count']):,} learners)")
        if target_difficulty and d_fit >= 0.75:
            why.append(f"{row['course_difficulty']} level fit")
        if not why:
            why.append(f"{row['domain_category']} relevance")

        results.append(
            {
                "course_id": int(row["course_id"]),
                "course_title": str(row["course_title"]),
                "course_organization": str(row["course_organization"]),
                "course_Certificate_type": str(row["course_Certificate_type"]),
                "course_difficulty": str(row["course_difficulty"]),
                "difficulty_score": float(row["difficulty_score"]),
                "course_rating": float(row["course_rating"]),
                "enrolled_count": int(row["enrolled_count"]),
                "bayesian_rating": round(float(row["bayesian_rating"]), 4),
                "bayesian_norm": round(b_norm, 4),
                "language": str(row["language"]),
                "domain_category": str(row["domain_category"]),
                "skill_tags": _parse_skills_list(row["skill_tags"]),
                "enriched_description": str(row["enriched_description"]),
                "cluster_id": int(row["cluster_id"]),
                "match_score": round(f_score, 4),
                "raw_cosine_sim": round(float(raw_svd_sim[pos]), 4),
                "content_sim": round(c_sim, 4),
                "skill_overlap": round(s_ov, 4),
                "difficulty_fit": round(d_fit, 4),
                "matched_skills": matched,
                "why_recommended": why,
            }
        )

    return results


if __name__ == "__main__":
    import time

    for label, q, sk, diff in [
        ("ML Engineer", "machine learning deep learning python", ["Python", "Machine Learning", "Deep Learning"], "Intermediate"),
        ("Data Analyst", "sql data visualization excel business analytics", ["SQL", "Excel", "Data Visualization"], "Beginner"),
        ("Cloud Engineer", "aws google cloud kubernetes devops", ["Cloud Computing", "AWS", "Google Cloud"], "Intermediate"),
    ]:
        t0 = time.perf_counter()
        recs = recommend_courses(query=q, user_skills=sk, target_difficulty=diff, top_k=5)
        ms = (time.perf_counter() - t0) * 1000
        print(f"\n=== Query: {label} ({ms:.2f} ms) ===")
        for r in recs:
            print(f"  [{r['match_score']:.3f}] {r['course_title']} ({r['course_organization']}, {r['course_difficulty']}) | matched={r['matched_skills']}")
