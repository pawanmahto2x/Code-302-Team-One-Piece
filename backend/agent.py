"""Career Counselor Agent: skill-gap analysis, MMR-deduped 3-stage roadmap, and rule-based chat."""

from __future__ import annotations

import json
import re
import sys
import time
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.db import log_chat_turn
from backend.schemas import (
    AgentChatResponse,
    AgentConstraints,
    CourseRecommendation,
    RoadmapResponse,
    RoadmapStage,
    SkillGapResult,
    TimelineEstimate,
)
from ml.clean_and_enrich import GENERIC_TAGS, SKILL_TAXONOMY
from ml.inference import get_pipeline, recommend_courses

ROLES_JSON = ROOT / "data" / "career_roles.json"

DURATION_HOURS: dict[str, int] = {
    "COURSE": 15,
    "SPECIALIZATION": 60,
    "PROFESSIONAL CERTIFICATE": 100,
}

CERT_RANK: dict[str, int] = {
    "COURSE": 0,
    "SPECIALIZATION": 1,
    "PROFESSIONAL CERTIFICATE": 2,
}

STAGE_NAMES = ["Foundations", "Core Skills", "Career Capstone"]

_ROLES_CACHE: dict[str, dict] | None = None


def load_roles(force_reload: bool = False) -> dict[str, dict]:
    global _ROLES_CACHE
    if _ROLES_CACHE is None or force_reload:
        if not ROLES_JSON.exists():
            from ml.build_roles import build_roles

            build_roles()
        _ROLES_CACHE = json.loads(ROLES_JSON.read_text(encoding="utf-8"))
    return _ROLES_CACHE


def resolve_role_name(target_role: str) -> str:
    roles = load_roles()
    if target_role in roles:
        return target_role
    low = target_role.strip().lower()
    for name in roles:
        if name.lower() == low:
            return name
    for name in roles:
        if low in name.lower() or name.lower() in low:
            return name
    aliases = {
        "ml": "ML Engineer",
        "machine learning": "ML Engineer",
        "data analyst": "Data Analyst",
        "data scientist": "Data Scientist",
        "data engineer": "Data Engineer",
        "ai engineer": "AI Engineer",
        "software": "Software Engineer",
        "web developer": "Full Stack Web Developer",
        "full stack": "Full Stack Web Developer",
        "frontend": "Full Stack Web Developer",
        "cloud": "Cloud Engineer",
        "devops": "DevOps & SRE Engineer",
        "sre": "DevOps & SRE Engineer",
        "cybersecurity": "Cybersecurity Analyst",
        "security": "Cybersecurity Analyst",
        "product manager": "Product Manager",
        "ux": "UX/UI Designer",
        "ui": "UX/UI Designer",
        "finance": "Business & Financial Analyst",
        "financial": "Business & Financial Analyst",
        "marketing": "Digital Marketing Specialist",
        "healthcare": "Healthcare Data & Informatics Specialist",
    }
    for alias, mapped in aliases.items():
        if alias in low and mapped in roles:
            return mapped
    raise ValueError(f"Unknown career role '{target_role}'. Available roles: {list(roles.keys())}")


def analyze_skill_gap(target_role: str, user_skills: list[str]) -> tuple[SkillGapResult, dict]:
    roles = load_roles()
    role_name = resolve_role_name(target_role)
    role_info = roles[role_name]

    core_skills: list[str] = role_info["core_skills"]
    adv_skills: list[str] = role_info["advanced_skills"]
    all_role_skills = core_skills + adv_skills
    counts: dict[str, int] = role_info.get("skill_course_counts", {})
    catalog_gaps: list[str] = role_info.get("catalog_gaps", [])
    thin_coverage: list[str] = role_info.get("thin_coverage", [])

    # Exclude generic filler tags from skill-gap matching (Decision 6)
    clean_user = {s.strip().lower() for s in user_skills if s and s.strip() and s.strip() not in GENERIC_TAGS}

    matched: list[str] = []
    missing_available: list[str] = []
    for skill in all_role_skills:
        if skill.lower() in clean_user:
            matched.append(skill)
        elif counts.get(skill, 0) > 0:
            missing_available.append(skill)

    readiness = round((len(matched) / len(all_role_skills)) * 100.0, 1) if all_role_skills else 0.0

    notice_parts: list[str] = []
    if catalog_gaps:
        notice_parts.append(
            f"Catalog gap notice: {', '.join(catalog_gaps)} currently have 0 courses in this catalog snapshot—no unrelated courses were substituted."
        )
    if thin_coverage:
        notice_parts.append(
            f"Thin coverage (1–2 courses): {', '.join(thin_coverage)}."
        )

    gap = SkillGapResult(
        target_role=role_name,
        role_description=role_info["description"],
        matched_skills=matched,
        missing_skills=missing_available,
        catalog_gaps=catalog_gaps,
        thin_coverage=thin_coverage,
        readiness_score=readiness,
        catalog_gap_notice=" ".join(notice_parts) if notice_parts else None,
    )
    return gap, role_info


def _base_title_key(title: str) -> str:
    t = re.sub(r"\s*\[[^\]]+\]$", "", title.strip())
    t = re.sub(r"\s*\([^)]+\)$", "", t)
    t = re.sub(r"\s*:\s*part\s+\w+$", "", t, flags=re.IGNORECASE)
    return re.sub(r"[^a-z0-9]+", " ", t.lower()).strip()


TIER_0_SKILLS: set[str] = {
    "Programming Fundamentals",
    "Python",
    "Excel",
    "SQL",
    "Statistics",
    "Mathematics",
    "IT Support",
    "Networking",
    "HTML & CSS",
    "Accounting",
    "Healthcare Fundamentals",
    "Linear Algebra",
    "Calculus",
    "Probability",
}

TIER_2_SKILLS: set[str] = {
    "Deep Learning",
    "Neural Networks",
    "TensorFlow",
    "PyTorch",
    "NLP",
    "Computer Vision",
    "Reinforcement Learning",
    "Autonomous Systems",
    "Recommender Systems",
    "Kubernetes",
    "Microservices",
    "Cloud Security",
    "Incident Response",
    "Valuation & M&A",
    "Portfolio Management",
    "Genomics",
}

INTRO_DS_MARKERS = (
    "what is data science",
    "crash course in data science",
    "introduction to data science",
    "data scientist’s toolbox",
    "data scientist's toolbox",
    "data science methodology",
    "python basics",
    "crash course on python",
    "programming for everybody",
    "python for data science and ai",
    "data analysis with python",
    "basic statistics",
    "sql for data science",
    "learn sql basics",
    "it fundamentals for cybersecurity",
    "bits and bytes of computer networking",
)

CANONICAL_INTRO_ML_MARKERS = (
    "machine learning (stanford",
    "machine learning (university of washington",
    "machine learning foundations",
    "machine learning for all",
    "machine learning with python",
    "applied machine learning in python",
)

# Known Coursera specialization -> component course relationships (same organization)
SPECIALIZATION_COMPONENT_KEYWORDS: dict[str, tuple[str, ...]] = {
    "deep learning": (
        "neural networks and deep learning",
        "improving deep neural networks",
        "structuring machine learning projects",
        "convolutional neural networks",
        "sequence models",
    ),
    "tensorflow in practice": (
        "introduction to tensorflow",
        "convolutional neural networks in tensorflow",
        "natural language processing in tensorflow",
    ),
    "ibm data science": (
        "what is data science",
        "tools for data science",
        "data science methodology",
        "python for data science and ai",
        "databases and sql for data science",
        "data analysis with python",
        "data visualization with python",
        "machine learning with python",
        "applied data science",
    ),
    "applied data science": (
        "python for data science and ai",
        "data analysis with python",
        "data visualization with python",
        "applied data science capstone",
    ),
    "applied data science with python": (
        "introduction to data science in python",
        "applied plotting",
        "applied machine learning in python",
        "data collection and processing with python",
    ),
    "python for everybody": (
        "programming for everybody",
        "python data structures",
        "using python to access web data",
        "using databases with python",
        "capstone: retrieving, processing, and visualizing data with python",
    ),
    "data science": (
        "the data scientist’s toolbox",
        "the data scientist's toolbox",
        "r programming",
        "data science: foundations using r",
        "data science: statistics and machine learning",
    ),
    "google it support": (
        "the bits and bytes of computer networking",
        "operating systems and you",
        "system administration and it infrastructure services",
        "it security: defense against the digital dark arts",
    ),
    "ui / ux design": (
        "ux design fundamentals",
        "visual elements of user interface design",
        "introduction to typography",
        "fundamentals of graphic design",
    ),
    "(isc)² systems security certified practitioner": (
        "access controls",
        "identifying, monitoring, and analyzing risk and incident response and recovery",
    ),
    "web design for everybody": (
        "introduction to html5",
        "introduction to css3",
    ),
    "data analysis and presentation skills": (
        "data visualization with advanced excel",
        "data-driven decision making",
        "problem solving with excel",
        "effective business presentations with powerpoint",
    ),
}

NON_DISTINCTIVE_TITLE_STEMS: set[str] = {
    "with", "for", "and", "the", "from", "into", "using", "your", "about", "that", "this",
    "what", "are", "how", "introduction", "intro", "fundamentals", "fundamental", "basics",
    "basic", "getting", "started", "specialization", "professional", "certificate", "course",
    "approach", "skills", "essentials", "essential", "principles", "foundations", "foundation",
    "part", "level", "module", "capstone", "project", "projects", "applied", "practical",
    "modern", "complete", "data", "science", "analysis", "analytics", "machine", "learning",
    "business", "management", "system", "systems", "software", "design", "development",
    "engineering", "programming", "python", "computer", "digital", "marketing", "financial",
    "finance", "health", "public", "google", "cloud", "platform", "everybody", "beginners",
    "beginner", "advanced", "intermediate", "modeling", "tools", "methods", "theory",
    "practice", "world", "global", "understanding", "building", "creating", "making",
    "research", "resear", "music", "english", "englis", "spanish", "russian", "russia",
    "teacher", "teache", "security", "secur", "cyber", "cybersecurity", "network", "networ",
}

SERIES_INTRO_MARKERS: tuple[str, ...] = (
    "introduction to",
    "intro to",
    "fundamentals",
    "basics",
    "getting started",
)


def _distinctive_title_stems(title: str) -> set[str]:
    clean = re.sub(r"\s*\([^)]+\)$", "", str(title).lower())
    stems: set[str] = set()
    for tok in re.findall(r"[a-z0-9]+", clean):
        if len(tok) < 3 or tok in NON_DISTINCTIVE_TITLE_STEMS:
            continue
        stem = tok if len(tok) <= 5 else tok[:6]
        if stem not in NON_DISTINCTIVE_TITLE_STEMS:
            stems.add(stem)
    return stems


def _series_intro_rank(title: str) -> int:
    low = str(title).lower()
    return 0 if any(m in low for m in SERIES_INTRO_MARKERS) else 1


def _shares_org_and_stem(a: dict, b: dict) -> bool:
    org_a = str(a.get("course_organization", "")).strip().lower()
    org_b = str(b.get("course_organization", "")).strip().lower()
    if not org_a or org_a != org_b:
        return False
    return bool(_distinctive_title_stems(a.get("course_title", "")) & _distinctive_title_stems(b.get("course_title", "")))


def _apply_same_org_series_order(courses: list[dict]) -> list[dict]:
    """Order same-org intro titles (Introduction to, Fundamentals, Basics, Getting Started) before follow-ups."""
    ordered = list(courses)
    n = len(ordered)
    changed = True
    passes = 0
    while changed and passes < n * n:
        changed = False
        passes += 1
        for i in range(n):
            for j in range(i + 1, n):
                org_i = str(ordered[i].get("course_organization", "")).strip().lower()
                org_j = str(ordered[j].get("course_organization", "")).strip().lower()
                if org_i and org_i == org_j:
                    ti = int(ordered[i].get("prerequisite_tier", compute_prerequisite_tier(ordered[i])))
                    tj = int(ordered[j].get("prerequisite_tier", compute_prerequisite_tier(ordered[j])))
                    di = float(ordered[i].get("difficulty_score", 1.5))
                    dj = float(ordered[j].get("difficulty_score", 1.5))
                    ri = _series_intro_rank(ordered[i].get("course_title", ""))
                    rj = _series_intro_rank(ordered[j].get("course_title", ""))
                    shared_stem = _shares_org_and_stem(ordered[i], ordered[j])
                    if rj < ri and ((shared_stem and ti >= tj) or (ti == tj and di == dj)):
                        item = ordered.pop(j)
                        ordered.insert(i, item)
                        changed = True
                        break
            if changed:
                break
    return ordered


def is_specialization_component_pair(c1: dict, c2: dict) -> bool:
    """Return True if c1 and c2 are a specialization and one of its component courses from the same org."""
    if str(c1.get("course_organization", "")).strip().lower() != str(c2.get("course_organization", "")).strip().lower():
        return False

    t1 = str(c1.get("course_title", "")).strip().lower()
    t2 = str(c2.get("course_title", "")).strip().lower()
    type1 = str(c1.get("course_Certificate_type", "")).upper()
    type2 = str(c2.get("course_Certificate_type", "")).upper()

    is_spec1 = type1 in ("SPECIALIZATION", "PROFESSIONAL CERTIFICATE")
    is_spec2 = type2 in ("SPECIALIZATION", "PROFESSIONAL CERTIFICATE")
    if is_spec1 == is_spec2:
        return False

    spec_title, comp_title = (t1, t2) if is_spec1 else (t2, t1)

    spec_clean = re.sub(r"\s*\([^)]+\)$", "", spec_title).strip()
    comp_clean = re.sub(r"\s*\([^)]+\)$", "", comp_title).strip()
    if len(spec_clean) >= 6 and (comp_clean.startswith(spec_clean) or spec_clean.startswith(comp_clean)):
        return True

    # Shared series prefix before ':' or ' - ' (at least 2 content tokens / 10 chars)
    spec_prefix = re.split(r"[:\-–]", spec_clean)[0].strip()
    comp_prefix = re.split(r"[:\-–]", comp_clean)[0].strip()
    if len(spec_prefix) >= 10 and (spec_prefix == comp_prefix or comp_clean.startswith(spec_prefix)):
        return True

    # Known Coursera specialization -> component mappings
    for spec_key, comp_kws in SPECIALIZATION_COMPONENT_KEYWORDS.items():
        if spec_key == spec_clean or spec_key in spec_clean or spec_key in spec_title:
            if any(kw in comp_clean or kw in comp_title for kw in comp_kws):
                return True

    # Generalized distinctive-stem rule for same-org SPECIALIZATION/COURSE pairs
    spec_stems = _distinctive_title_stems(spec_clean)
    comp_stems = _distinctive_title_stems(comp_clean)
    shared_stems = spec_stems & comp_stems
    if len(shared_stems) >= 2 or (len(spec_stems) <= 2 and len(shared_stems) >= 1):
        return True

    return False


def compute_prerequisite_tier(course: dict) -> int:
    """Assign prerequisite tier: 0=foundations/intro, 1=core ML/domain, 2=deep learning & specializations."""
    tags = {t for t in course.get("skill_tags", []) if t not in GENERIC_TAGS}
    title_low = str(course.get("course_title", "")).lower()
    cert = str(course.get("course_Certificate_type", "COURSE"))

    if any(m in title_low for m in INTRO_DS_MARKERS) and cert == "COURSE":
        return 0
    if any(m in title_low for m in CANONICAL_INTRO_ML_MARKERS):
        return 1
    if tags & TIER_2_SKILLS:
        return 2
    if cert == "PROFESSIONAL CERTIFICATE":
        return 2
    if cert == "SPECIALIZATION" and not (tags <= TIER_0_SKILLS):
        return 2
    if tags & TIER_0_SKILLS and not (tags - TIER_0_SKILLS - {"Data Analysis", "Data Science", "Business Analysis"}):
        return 0
    return 1


def _select_non_redundant_courses(
    role_name: str,
    role_info: dict,
    missing_skills: list[str],
    experience_level: str,
    exclude_skills: list[str],
    organization: str | None,
    difficulty: str | None,
    include_non_english: bool,
    goal_text: str | None = None,
    min_courses: int = 4,
    max_courses: int = 6,
    min_match_threshold: float = 0.64,
) -> tuple[list[dict], float, list[dict]]:
    """Select 4-6 diverse, role-aligned courses with tier-0/1 grounding, domain guard, and spec/component dedupe."""
    pipe = get_pipeline()
    svd_norm: np.ndarray = pipe["svd_norm"]
    id_to_idx = {int(cid): idx for idx, cid in enumerate(pipe["courses"]["course_id"])}

    core_skills = [s for s in role_info["core_skills"] if role_info["skill_course_counts"].get(s, 0) > 0]
    adv_skills = [s for s in role_info["advanced_skills"] if role_info["skill_course_counts"].get(s, 0) > 0]
    ex_lower = {s.strip().lower() for s in exclude_skills if s and s.strip()}

    query_skills = [s for s in missing_skills if s.lower() not in ex_lower]
    if not query_skills:
        query_skills = [s for s in (core_skills + adv_skills) if s.lower() not in ex_lower]

    clean_goal = (goal_text or "").strip()
    query_text = f"{role_name} {role_info['description']} {' '.join(query_skills)} {clean_goal}".strip()

    candidates = recommend_courses(
        query=query_text,
        user_skills=query_skills,
        target_difficulty=experience_level,
        difficulty=difficulty,
        organization=organization,
        exclude_skills=exclude_skills,
        exclude_domains=["General", "Humanities & Social Sciences"],
        top_k=150,
        include_non_english=include_non_english,
        use_mmr=False,
    )
    if not candidates and (organization or difficulty):
        candidates = recommend_courses(
            query=query_text,
            user_skills=query_skills,
            target_difficulty=experience_level,
            difficulty=difficulty,
            organization=organization,
            exclude_skills=exclude_skills,
            top_k=30,
            include_non_english=include_non_english,
            use_mmr=False,
        )

    if not candidates:
        return [], 0.0, []

    allowed_domains = set(role_info.get("allowed_domains", [role_info.get("domain", "")]))
    role_domain = role_info.get("domain", "")
    in_domain_cands = [c for c in candidates if c["domain_category"] in allowed_domains]
    if len(in_domain_cands) >= min(min_courses, len(candidates)):
        candidates = in_domain_cands

    for c in candidates:
        c["prerequisite_tier"] = compute_prerequisite_tier(c)
        c["is_weak_match"] = bool(float(c["match_score"]) < min_match_threshold)

    selected: list[dict] = []
    selected_vecs: list[np.ndarray] = []
    used_clusters: set[int] = set()
    used_titles: set[str] = set()
    covered_targets: set[str] = set()
    removed_spec_pairs: list[dict] = []
    missing_core = [s for s in core_skills if s in missing_skills and s.lower() not in ex_lower]
    target_set = set(missing_core) if missing_core else set(query_skills)
    all_target_set = set(query_skills)

    # 1. Seed Tier-0 foundation (dedicated Python/programming basics for Beginners lacking Python/programming)
    dedicated_py_markers = (
        "python basics",
        "crash course on python",
        "programming for everybody",
        "code yourself! an introduction to programming",
        "programming fundamentals",
        "introduction to computer programming",
    )
    needs_py_seed = (
        experience_level == "Beginner"
        and ("Python" in missing_skills or "Programming Fundamentals" in missing_skills)
        and "python" not in ex_lower
        and "programming fundamentals" not in ex_lower
    )
    missing_tier0 = [s for s in missing_skills if s in TIER_0_SKILLS and s.lower() not in ex_lower]
    if missing_tier0 or needs_py_seed:
        tier0_cands = [
            c
            for c in candidates
            if c["prerequisite_tier"] == 0
            and c["domain_category"] in allowed_domains
            and (
                (set(c["skill_tags"]) & set(missing_tier0))
                or (needs_py_seed and ("Python" in c["skill_tags"] or "Programming Fundamentals" in c["skill_tags"]))
            )
        ]
        if tier0_cands:
            best_t0 = max(
                tier0_cands,
                key=lambda c: (
                    1 if (needs_py_seed and any(m in c["course_title"].lower() for m in dedicated_py_markers)) else 0,
                    1 if (needs_py_seed and "python for data science and ai" in c["course_title"].lower()) else 0,
                    1 if ("Python" in c["skill_tags"] and "Python" in missing_tier0) else 0,
                    1 if c["domain_category"] == role_domain else 0,
                    len(set(c["skill_tags"]) & set(missing_tier0)),
                    float(c["match_score"]),
                ),
            )
            selected.append(best_t0)
            selected_vecs.append(svd_norm[id_to_idx[best_t0["course_id"]]])
            used_clusters.add(best_t0["cluster_id"])
            used_titles.add(_base_title_key(best_t0["course_title"]))
            covered_targets.update(t for t in best_t0["skill_tags"] if t not in GENERIC_TAGS)

    # 2. If role requires Machine Learning and learner lacks it, ensure a canonical Tier-1 ML course precedes Tier-2 DL
    if "Machine Learning" in missing_skills and "Machine Learning" not in ex_lower:
        has_t1_ml = any(c["prerequisite_tier"] == 1 and "Machine Learning" in c["skill_tags"] for c in selected)
        if not has_t1_ml:
            t1_ml_cands = [
                c
                for c in candidates
                if c["prerequisite_tier"] == 1
                and "Machine Learning" in c["skill_tags"]
                and c["domain_category"] in allowed_domains
                and not any(is_specialization_component_pair(c, s) for s in selected)
            ]
            if t1_ml_cands:
                best_t1 = max(
                    t1_ml_cands,
                    key=lambda c: (
                        1 if any(m in c["course_title"].lower() for m in CANONICAL_INTRO_ML_MARKERS) else 0,
                        float(c["match_score"]),
                    ),
                )
                selected.append(best_t1)
                selected_vecs.append(svd_norm[id_to_idx[best_t1["course_id"]]])
                used_clusters.add(best_t1["cluster_id"])
                used_titles.add(_base_title_key(best_t1["course_title"]))
                covered_targets.update(t for t in best_t1["skill_tags"] if t not in GENERIC_TAGS)

    selected_ids = {c["course_id"] for c in selected}
    remaining = [c for c in candidates if c["course_id"] not in selected_ids]

    while remaining and len(selected) < max_courses:
        best_item = None
        best_utility = -1e9

        for cand in remaining:
            cid = cand["course_id"]
            btitle = _base_title_key(cand["course_title"])
            if btitle in used_titles:
                continue

            # Specialization / component dedupe guard
            spec_conflict = next((s for s in selected if is_specialization_component_pair(cand, s)), None)
            if spec_conflict is not None:
                pair_rec = {
                    "kept": f"{spec_conflict['course_title']} ({spec_conflict['course_Certificate_type']})",
                    "removed": f"{cand['course_title']} ({cand['course_Certificate_type']})",
                    "organization": cand["course_organization"],
                }
                if pair_rec not in removed_spec_pairs:
                    removed_spec_pairs.append(pair_rec)
                continue

            if len(selected) >= min_courses and float(cand["match_score"]) < min_match_threshold:
                continue

            vec = svd_norm[id_to_idx[cid]]
            if selected_vecs:
                max_sim = float(max(vec @ sv for sv in selected_vecs))
                if max_sim > 0.85 and len(remaining) > (min_courses - len(selected)):
                    continue
            else:
                max_sim = 0.0

            if len(selected) >= 3 and len(used_clusters) == 1 and cand["cluster_id"] in used_clusters:
                has_alt_cluster = any(
                    r["cluster_id"] not in used_clusters
                    and r["domain_category"] in allowed_domains
                    and float(r["match_score"]) >= 0.45
                    and _base_title_key(r["course_title"]) not in used_titles
                    and not any(is_specialization_component_pair(r, s) for s in selected)
                    for r in remaining
                )
                if has_alt_cluster:
                    continue

            c_tags = {t for t in cand["skill_tags"] if t not in GENERIC_TAGS}
            new_core = len((c_tags & target_set) - covered_targets)
            new_any = len((c_tags & all_target_set) - covered_targets)
            domain_bonus = 0.14 if cand["domain_category"] == role_domain else (-0.25 if cand["domain_category"] not in allowed_domains else 0.0)
            fresh_cluster = cand["cluster_id"] not in used_clusters
            if len(used_clusters) < 2:
                cluster_bonus = 0.25 if fresh_cluster else -0.08
            else:
                cluster_bonus = 0.10 if fresh_cluster else -0.04
            weak_penalty = -0.40 if float(cand["match_score"]) < 0.50 else 0.0
            diversity_penalty = 0.20 * max_sim

            utility = (
                0.75 * float(cand["match_score"])
                + 0.12 * min(new_core, 3)
                + 0.04 * min(new_any, 3)
                + domain_bonus
                + cluster_bonus
                + weak_penalty
                - diversity_penalty
            )
            if utility > best_utility:
                best_utility = utility
                best_item = cand

        if best_item is None:
            break

        selected.append(best_item)
        selected_vecs.append(svd_norm[id_to_idx[best_item["course_id"]]])
        used_clusters.add(best_item["cluster_id"])
        used_titles.add(_base_title_key(best_item["course_title"]))
        covered_targets.update(t for t in best_item["skill_tags"] if t not in GENERIC_TAGS)
        remaining = [c for c in remaining if c["course_id"] != best_item["course_id"]]

    if len(selected) < min(min_courses, len(candidates)):
        selected_ids = {c["course_id"] for c in selected}
        for cand in candidates:
            if (
                cand["course_id"] not in selected_ids
                and _base_title_key(cand["course_title"]) not in used_titles
                and not any(is_specialization_component_pair(cand, s) for s in selected)
            ):
                selected.append(cand)
                selected_vecs.append(svd_norm[id_to_idx[cand["course_id"]]])
                used_titles.add(_base_title_key(cand["course_title"]))
                if len(selected) >= min(min_courses, len(candidates)):
                    break

    # Never drop a Tier-0 foundational weak match; drop weakest non-Tier-0 weak matches above min_courses instead
    while len(selected) > min_courses:
        non_t0_weak = [
            (i, c)
            for i, c in enumerate(selected)
            if int(c.get("prerequisite_tier", 1)) > 0 and float(c["match_score"]) < min_match_threshold
        ]
        if not non_t0_weak:
            break
        cur_clusters = len({c["cluster_id"] for c in selected})
        droppable = [
            (i, c)
            for i, c in sorted(non_t0_weak, key=lambda pair: float(pair[1]["match_score"]))
            if len({c2["cluster_id"] for j, c2 in enumerate(selected) if j != i}) >= min(2, cur_clusters)
        ]
        if not droppable:
            break
        drop_idx, _ = droppable[0]
        selected.pop(drop_idx)
        selected_vecs.pop(drop_idx)

    max_pair_sim = 0.0
    if len(selected_vecs) > 1:
        mat = np.array(selected_vecs)
        sim_mat = mat @ mat.T
        triu = sim_mat[np.triu_indices(len(selected_vecs), k=1)]
        max_pair_sim = float(np.max(triu))

    return selected, round(max_pair_sim, 4), removed_spec_pairs


def _sequence_into_three_stages(selected: list[dict], weekly_hours: int) -> list[RoadmapStage]:
    """Tier-first 3-stage sequencing: (prerequisite_tier, difficulty_score, -match_score)."""
    if not selected:
        return [
            RoadmapStage(
                stage_number=i + 1,
                stage_name=STAGE_NAMES[i],
                courses=[],
                estimated_hours=0,
                estimated_weeks=0.0,
                stage_note="No matching courses remained under the active filters; try relaxing organization or difficulty constraints.",
            )
            for i in range(3)
        ]

    sorted_courses = _apply_same_org_series_order(
        sorted(
            selected,
            key=lambda c: (
                int(c.get("prerequisite_tier", compute_prerequisite_tier(c))),
                float(c["difficulty_score"]),
                -float(c["match_score"]),
                CERT_RANK.get(c["course_Certificate_type"], 0),
            ),
        )
    )

    n = len(sorted_courses)
    buckets: list[list[dict]] = [[], [], []]
    notes: list[str | None] = [None, None, None]

    if n == 1:
        buckets[0] = [sorted_courses[0]]
        notes[1] = "Only 1 course matched active filters; Stage 2 has no additional courses."
        notes[2] = "Only 1 course matched active filters; Stage 3 has no additional courses."
    elif n == 2:
        buckets[0] = [sorted_courses[0]]
        buckets[1] = [sorted_courses[1]]
        notes[2] = "Only 2 courses matched active filters; Stage 3 has no additional courses."
    else:
        # Tier-first progression across 3 stages:
        # Stage 1 = foundations (Tier 0 + earliest Tier 1), Stage 2 = core tier, Stage 3 = highest-tier / highest-difficulty
        s1_end = max(1, min(n - 2, sum(1 for c in sorted_courses if int(c.get("prerequisite_tier", 1)) == 0)))
        if s1_end == 1 and n >= 5 and int(sorted_courses[1].get("prerequisite_tier", 1)) <= 1:
            s1_end = 2
        s2_end = max(s1_end + 1, min(n - 1, round(2 * n / 3)))
        buckets[0] = sorted_courses[:s1_end]
        buckets[1] = sorted_courses[s1_end:s2_end]
        buckets[2] = sorted_courses[s2_end:]

        if not any(float(c["difficulty_score"]) >= 3.0 or c["course_Certificate_type"] == "PROFESSIONAL CERTIFICATE" for c in buckets[2]):
            notes[2] = "Catalog has limited Advanced/Professional Certificate courses for this role; highest-tier and highest-difficulty selected courses are placed here as Career Capstone."

    stages: list[RoadmapStage] = []
    for idx in range(3):
        stage_sorted = _apply_same_org_series_order(
            sorted(
                buckets[idx],
                key=lambda c: (
                    int(c.get("prerequisite_tier", compute_prerequisite_tier(c))),
                    float(c["difficulty_score"]),
                    -float(c["match_score"]),
                ),
            )
        )
        stage_courses: list[CourseRecommendation] = []
        stage_hours = 0
        for c in stage_sorted:
            hrs = DURATION_HOURS.get(c["course_Certificate_type"], 15)
            stage_hours += hrs
            c_copy = dict(c)
            c_copy["estimated_hours"] = hrs
            stage_courses.append(CourseRecommendation(**c_copy))
        stages.append(
            RoadmapStage(
                stage_number=idx + 1,
                stage_name=STAGE_NAMES[idx],
                courses=stage_courses,
                estimated_hours=stage_hours,
                estimated_weeks=round(stage_hours / max(1, weekly_hours), 1),
                stage_note=notes[idx],
            )
        )
    return stages


def generate_roadmap(
    target_role: str,
    user_skills: list[str] | None = None,
    experience_level: str = "Beginner",
    weekly_hours: int = 10,
    exclude_skills: list[str] | None = None,
    organization: str | None = None,
    difficulty: str | None = None,
    include_non_english: bool = False,
    goal_text: str | None = None,
) -> RoadmapResponse:
    t0 = time.perf_counter()
    u_skills = list(user_skills or [])
    ex_skills = list(exclude_skills or [])
    clean_goal = (goal_text or "").strip() or None

    gap, role_info = analyze_skill_gap(target_role, u_skills)
    selected, _, _ = _select_non_redundant_courses(
        role_name=gap.target_role,
        role_info=role_info,
        missing_skills=gap.missing_skills,
        experience_level=experience_level,
        exclude_skills=ex_skills,
        organization=organization,
        difficulty=difficulty,
        include_non_english=include_non_english,
        goal_text=clean_goal,
    )

    stages = _sequence_into_three_stages(selected, weekly_hours=weekly_hours)
    total_hours = sum(s.estimated_hours for s in stages)
    timeline = TimelineEstimate(
        weekly_hours=weekly_hours,
        total_estimated_hours=total_hours,
        total_estimated_weeks=round(total_hours / max(1, weekly_hours), 1),
        duration_assumptions=DURATION_HOURS,
        is_estimate_note="Coursera raw data has no duration column; timelines use fixed estimates (COURSE=15h, SPECIALIZATION=60h, PROFESSIONAL CERTIFICATE=100h).",
    )

    avail_core = [s for s in role_info["core_skills"] if role_info["skill_course_counts"].get(s, 0) > 0]
    roadmap_tags = {
        t
        for c in selected
        for t in c["skill_tags"]
        if t not in GENERIC_TAGS
    }
    covered_core = [s for s in avail_core if s in roadmap_tags]
    core_cov_pct = round((len(covered_core) / len(avail_core)) * 100.0, 1) if avail_core else 0.0

    latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return RoadmapResponse(
        target_role=gap.target_role,
        experience_level=experience_level,
        goal_text=clean_goal,
        skill_gap=gap,
        stages=stages,
        timeline=timeline,
        total_courses=len(selected),
        unique_clusters=len({c["cluster_id"] for c in selected}),
        core_skills_covered_pct=core_cov_pct,
        latency_ms=latency_ms,
    )


# Hand-written title keywords per role for non-circular role-relevance evaluation (never touches skill_tags).
ROLE_TITLE_KEYWORDS: dict[str, list[str]] = {
    "ML Engineer": ["machine learning", "deep learning", "neural", "tensorflow", "python", "statistics", "mathematics", "reinforcement", "recommender"],
    "Data Scientist": ["data science", "data analysis", "statistics", "machine learning", "python", "sql", "bayesian", "big data", "r programming", "using r"],
    "Data Analyst": ["data analysis", "analytics", "excel", "sql", "tableau", "visualization", "statistics", "business analysis"],
    "Data Engineer": ["data engineering", "data pipeline", "data warehouse", "data lake", "big data", "sql", "python", "gcp", "cloud"],
    "AI Engineer": ["artificial intelligence", "ai ", "ai:", "deep learning", "machine learning", "neural", "tensorflow", "natural language", "computer vision"],
    "Software Engineer": ["programming", "software", "algorithm", "data structure", "java", "python", "c++", "object-oriented", "object oriented", "git", "agile"],
    "Full Stack Web Developer": ["web", "html", "css", "javascript", "react", "front-end", "full-stack", "full stack", "responsive", "api"],
    "Cloud Engineer": ["cloud", "aws", "gcp", "google cloud", "kubernetes", "networking", "devops", "serverless", "linux", "infrastructure"],
    "DevOps & SRE Engineer": ["devops", "continuous delivery", "site reliability", "kubernetes", "cloud", "linux", "automation", "system administration", "git"],
    "Cybersecurity Analyst": ["cyber", "security", "risk", "compliance", "incident", "access control", "networking", "secure coding"],
    "Product Manager": ["product management", "agile", "design thinking", "business strategy", "analytics", "leadership", "management"],
    "UX/UI Designer": ["ux", "ui", "user experience", "user interface", "interaction design", "design thinking", "graphic design", "typography", "web design"],
    "Business & Financial Analyst": ["finance", "financial", "accounting", "valuation", "economics", "business analysis", "excel", "corporate", "fintech"],
    "Digital Marketing Specialist": ["marketing", "advertising", "branding", "social media", "search engine optimization", "seo", "content strategy"],
    "Healthcare Data & Informatics Specialist": ["health", "medical", "clinical", "epidemiolog", "biostatistics", "bioinformatic", "genomic", "public health", "statistics"],
}


def compute_agent_role_coverage() -> dict:
    """Evaluate all 15 roles with non-circular title relevance and circular tag completeness check."""
    roles = load_roles()
    per_role: list[dict] = []
    for role_name, info in roles.items():
        rm = generate_roadmap(
            target_role=role_name,
            user_skills=[],
            experience_level="Beginner",
            weekly_hours=10,
        )
        selected_courses = [c for st in rm.stages for c in st.courses]
        roadmap_tags = {
            t
            for c in selected_courses
            for t in c.skill_tags
            if t not in GENERIC_TAGS
        }

        # Non-circular title-keyword relevance share
        kws = ROLE_TITLE_KEYWORDS.get(role_name, [role_name.lower()])
        title_hits = [
            c.course_title
            for c in selected_courses
            if any(kw in c.course_title.lower() for kw in kws)
        ]
        title_rel_pct = round((len(title_hits) / len(selected_courses)) * 100.0, 1) if selected_courses else 0.0

        # Circular completeness check: core skills and all required skills (core + advanced)
        core = info["core_skills"]
        all_req = core + info["advanced_skills"]
        counts = info["skill_course_counts"]

        avail_core = [s for s in core if counts.get(s, 0) > 0]
        covered_core = [s for s in avail_core if s in roadmap_tags]
        avail_core_pct = round((len(covered_core) / len(avail_core)) * 100.0, 1) if avail_core else 0.0
        total_core_pct = round((len(covered_core) / len(core)) * 100.0, 1) if core else 0.0

        avail_all = [s for s in all_req if counts.get(s, 0) > 0]
        covered_all = [s for s in avail_all if s in roadmap_tags]
        avail_all_pct = round((len(covered_all) / len(avail_all)) * 100.0, 1) if avail_all else 0.0
        total_all_pct = round((len(covered_all) / len(all_req)) * 100.0, 1) if all_req else 0.0

        per_role.append(
            {
                "role": role_name,
                "n_courses": len(selected_courses),
                "unique_clusters": rm.unique_clusters,
                "non_circular_title_relevance_pct": title_rel_pct,
                "core_skills_total": len(core),
                "available_core_skills": len(avail_core),
                "covered_core_skills": covered_core,
                "available_core_coverage_pct": avail_core_pct,
                "total_core_coverage_pct": total_core_pct,
                "all_skills_total": len(all_req),
                "available_all_skills": len(avail_all),
                "available_all_coverage_pct": avail_all_pct,
                "total_all_coverage_pct": total_all_pct,
                "catalog_gaps": info.get("catalog_gaps", []),
            }
        )

    return {
        "persona": "No-skills Beginner (10 hrs/week)",
        "n_roles": len(per_role),
        "title_relevance_label": "Non-circular role-relevance (% of roadmap courses whose title matches hand-written role keywords)",
        "skill_coverage_label": "completeness check (tag-based, circular)",
        "gap_explanation": "Zero-course catalog gaps (PyTorch, Docker, Power BI, Terraform, CI/CD, Cryptography, Privacy) sit in advanced_skills rather than core_skills, so core_skills available==total (100% each) while all_required_skills shows the gap between available and total.",
        "mean_non_circular_title_relevance_pct": round(float(np.mean([r["non_circular_title_relevance_pct"] for r in per_role])), 1),
        "mean_available_core_coverage_pct": round(float(np.mean([r["available_core_coverage_pct"] for r in per_role])), 1),
        "mean_total_core_coverage_pct": round(float(np.mean([r["total_core_coverage_pct"] for r in per_role])), 1),
        "mean_available_all_coverage_pct": round(float(np.mean([r["available_all_coverage_pct"] for r in per_role])), 1),
        "mean_total_all_coverage_pct": round(float(np.mean([r["total_all_coverage_pct"] for r in per_role])), 1),
        "roles": per_role,
    }


def _match_skill_from_text(text: str) -> list[str]:
    low = text.lower()
    matched = []
    # Sort longest-first so "deep learning" matches before "learning"
    for skill in sorted(SKILL_TAXONOMY.keys(), key=len, reverse=True):
        if skill in GENERIC_TAGS:
            continue
        if re.search(rf"\b{re.escape(skill.lower())}\b", low):
            matched.append(skill)
    # Helpful aliases
    alias_map = {
        "ml": "Machine Learning",
        "dl": "Deep Learning",
        "js": "JavaScript",
        "k8s": "Kubernetes",
        "gcp": "Google Cloud",
        "css": "HTML & CSS",
        "html": "HTML & CSS",
    }
    for alias, canon in alias_map.items():
        if re.search(rf"\b{alias}\b", low) and canon not in matched:
            matched.append(canon)
    return matched


def _match_org_from_text(text: str) -> str | None:
    low = text.lower()
    pipe = get_pipeline()
    orgs = sorted(pipe["courses"]["course_organization"].unique(), key=len, reverse=True)
    for org in orgs:
        if org.lower() in low:
            return org
    org_aliases = {
        "google cloud": "Google Cloud",
        "google": "Google",
        "ibm": "IBM",
        "stanford": "Stanford University",
        "michigan": "University of Michigan",
        "penn": "University of Pennsylvania",
        "wharton": "University of Pennsylvania",
        "aws": "Amazon Web Services",
        "amazon": "Amazon Web Services",
        "duke": "Duke University",
        "johns hopkins": "Johns Hopkins University",
        "deeplearning": "deeplearning.ai",
        "calarts": "California Institute of the Arts",
        "atlassian": "Atlassian",
        "cisco": "Cisco",
    }
    for alias, canon in org_aliases.items():
        if re.search(rf"\b{re.escape(alias)}\b", low):
            return canon
    return None


def handle_chat(
    session_id: str,
    message: str,
    constraints: AgentConstraints,
) -> AgentChatResponse:
    """Deterministic rule-based intent parser + ML re-query + SQLite session logging."""
    low = message.strip().lower()
    c = constraints.model_copy(deep=True)
    intent = "general_refinement"
    actions: list[str] = []

    if any(p in low for p in ["reset", "clear filter", "start over", "remove filter"]):
        intent = "reset_filters"
        c.exclude_skills = []
        c.organization = None
        c.difficulty = None
        c.include_non_english = False
        actions.append("Cleared all active course filters (excluded skills, organization, and difficulty).")

    elif any(p in low for p in ["why ", "explain ", "how was", "reason for"]):
        intent = "why_course"
        roadmap = generate_roadmap(
            target_role=c.target_role,
            user_skills=c.user_skills,
            experience_level=c.experience_level,
            weekly_hours=c.weekly_hours,
            exclude_skills=c.exclude_skills,
            organization=c.organization,
            difficulty=c.difficulty,
            include_non_english=c.include_non_english,
            goal_text=c.goal_text,
        )
        all_courses = [course for st in roadmap.stages for course in st.courses]
        query_words = {
            w
            for w in re.findall(r"[a-z0-9]{3,}", low)
            if w not in {"why", "this", "that", "course", "explain", "recommend", "for", "about"}
        }
        chosen = None
        if query_words and all_courses:
            scored = sorted(
                all_courses,
                key=lambda cr: sum(1 for w in query_words if w in cr.course_title.lower()),
                reverse=True,
            )
            if sum(1 for w in query_words if w in scored[0].course_title.lower()) > 0:
                chosen = scored[0]

        catalog_note = ""
        if chosen is None and query_words:
            # Check unfiltered catalog if active constraints filtered the named course out
            cat_hits = recommend_courses(query=" ".join(sorted(query_words)), top_k=5, include_non_english=c.include_non_english)
            if cat_hits:
                best_hit = max(cat_hits, key=lambda cr: sum(1 for w in query_words if w in cr["course_title"].lower()))
                if sum(1 for w in query_words if w in best_hit["course_title"].lower()) > 0:
                    chosen = CourseRecommendation(**best_hit)
                    catalog_note = " *(Note: currently excluded by your active filters.)*"

        if chosen is None and all_courses:
            chosen = all_courses[0]

        if chosen:
            reply = (
                f"**Why '{chosen.course_title}' ({chosen.course_organization})?**{catalog_note}\n"
                f"- **Hybrid Match Score:** {chosen.match_score:.3f} = "
                f"0.55×ContentSim ({chosen.content_sim:.2f}) + 0.20×SkillOverlap ({chosen.skill_overlap:.2f}) + "
                f"0.15×BayesianQuality ({chosen.bayesian_norm:.2f}) + 0.10×DifficultyFit ({chosen.difficulty_fit:.2f}).\n"
                f"- **Matched Target Skills:** {', '.join(chosen.matched_skills) if chosen.matched_skills else 'Semantic topic alignment'} | "
                f"**Cluster:** #{chosen.cluster_id} | **Rating:** {chosen.course_rating}/5 ({chosen.enrolled_count:,} learners)."
            )
        else:
            reply = "No courses are currently in your roadmap under the active filters. Try saying 'reset filters'."

        log_chat_turn(
            session_id=session_id,
            user_message=message,
            intent=intent,
            agent_reply=reply,
            constraints=c.model_dump(),
            roadmap=roadmap.model_dump(),
        )
        return AgentChatResponse(
            session_id=session_id,
            intent=intent,
            reply=reply,
            llm_used=False,
            constraints=c,
            roadmap=roadmap,
        )

    else:
        # Check role switch
        if any(p in low for p in ["switch to", "change role", "target ", "become a", "become an", "pivot to", "role to"]):
            try:
                new_role = resolve_role_name(low)
                if new_role != c.target_role:
                    c.target_role = new_role
                    intent = "change_role"
                    actions.append(f"Switched target role to **{new_role}**.")
            except ValueError:
                pass

        # Check skip / exclude / already know skill
        if any(p in low for p in ["skip", "exclude", "without", "already know", "no ", "drop "]):
            skills_found = _match_skill_from_text(low)
            if skills_found:
                intent = "exclude_skill"
                for sk in skills_found:
                    if sk not in c.exclude_skills:
                        c.exclude_skills.append(sk)
                    if "already know" in low and sk not in c.user_skills:
                        c.user_skills.append(sk)
                actions.append(f"Excluded {', '.join(skills_found)} from course recommendations.")

        # Check beginner-only filter
        if any(p in low for p in ["beginner only", "only beginner", "beginner courses", "easier", "from scratch"]):
            intent = "beginner_only"
            c.difficulty = "Beginner"
            c.experience_level = "Beginner"
            actions.append("Filtered roadmap strictly to **Beginner** courses.")

        # Check language toggle
        if "include non-english" in low or "all languages" in low:
            c.include_non_english = True
            actions.append("Included non-English courses.")
        elif "english only" in low:
            c.include_non_english = False
            actions.append("Restricted catalog to English courses.")

        # Check organization filter
        if any(p in low for p in ["from ", "only ", "by ", "org ", "organization"]):
            org = _match_org_from_text(low)
            if org:
                intent = "filter_organization"
                c.organization = org
                actions.append(f"Filtered courses to organization matching **{org}**.")

    roadmap = generate_roadmap(
        target_role=c.target_role,
        user_skills=c.user_skills,
        experience_level=c.experience_level,
        weekly_hours=c.weekly_hours,
        exclude_skills=c.exclude_skills,
        organization=c.organization,
        difficulty=c.difficulty,
        include_non_english=c.include_non_english,
        goal_text=c.goal_text,
    )

    if actions:
        reply = (
            f"{' '.join(actions)} Updated your **{roadmap.target_role}** roadmap: "
            f"{roadmap.total_courses} courses across {roadmap.unique_clusters} topic clusters "
            f"(~{roadmap.timeline.total_estimated_weeks} weeks at {c.weekly_hours} hrs/wk; "
            f"readiness {roadmap.skill_gap.readiness_score}%)."
        )
        if roadmap.skill_gap.catalog_gap_notice:
            reply += f" Note: {roadmap.skill_gap.catalog_gap_notice}"
    else:
        reply = (
            f"Your **{roadmap.target_role}** roadmap currently has {roadmap.total_courses} courses "
            f"(~{roadmap.timeline.total_estimated_weeks} weeks). You can ask me to: "
            f"'skip Python', 'only IBM courses', 'beginner only', 'switch to Cloud Engineer', "
            f"'why this course?', or 'reset filters'."
        )

    log_chat_turn(
        session_id=session_id,
        user_message=message,
        intent=intent,
        agent_reply=reply,
        constraints=c.model_dump(),
        roadmap=roadmap.model_dump(),
    )

    return AgentChatResponse(
        session_id=session_id,
        intent=intent,
        reply=reply,
        llm_used=False,
        constraints=c,
        roadmap=roadmap,
    )
