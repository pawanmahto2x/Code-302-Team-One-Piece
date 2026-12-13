"""FastAPI application for Code302 — MOOC Course Recommender & Career Path Agent."""

from __future__ import annotations

import json
import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.agent import (
    DURATION_HOURS,
    compute_agent_role_coverage,
    generate_roadmap,
    handle_chat,
    load_roles,
)
from backend.db import (
    delete_saved_roadmap,
    get_db_stats,
    init_db,
    list_saved_roadmaps,
    save_roadmap,
)
from backend.schemas import (
    AgentChatRequest,
    AgentChatResponse,
    CourseRecommendation,
    HealthResponse,
    PopularCourseItem,
    PopularShelvesResponse,
    RecommendRequest,
    RecommendResponse,
    RoadmapRequest,
    RoadmapResponse,
    SavedRoadmapItem,
    SavedRoadmapsListResponse,
    SaveRoadmapRequest,
    SkillCatalogItem,
    SkillsListResponse,
)
from ml.clean_and_enrich import GENERIC_TAGS, SKILL_TAXONOMY
from ml.inference import get_pipeline, recommend_courses

EVAL_JSON = ROOT / "models" / "eval_metrics.json"
EDA_DIR = ROOT / "reports" / "eda"
EDA_INSIGHTS = EDA_DIR / "insights.json"
FRONTEND_DIST = ROOT / "frontend" / "dist"

_AGENT_COVERAGE_CACHE: dict | None = None
_METRICS_RESPONSE_CACHE: dict | None = None
_EDA_CACHE: dict | None = None
_SKILLS_CACHE: SkillsListResponse | None = None


def _build_metrics_payload() -> dict:
    global _AGENT_COVERAGE_CACHE
    if not EVAL_JSON.exists():
        raise HTTPException(status_code=404, detail="eval_metrics.json not found. Run ml/evaluate.py first.")
    eval_data = json.loads(EVAL_JSON.read_text(encoding="utf-8"))
    pipe = get_pipeline()
    df = pipe["courses"]
    if _AGENT_COVERAGE_CACHE is None:
        _AGENT_COVERAGE_CACHE = compute_agent_role_coverage()
    return {
        "evaluation": eval_data,
        "dataset_stats": {
            "total_courses": int(len(df)),
            "english_courses": int((df["language"] == "English").sum()),
            "non_english_courses": int((df["language"] != "English").sum()),
            "unique_organizations": int(df["course_organization"].nunique()),
            "avg_skills_per_course": round(float(df["n_skills"].mean()), 3),
        },
        "model_metadata": pipe["metadata"],
        "agent_role_coverage": _AGENT_COVERAGE_CACHE,
    }


def _build_eda_payload() -> dict:
    if not EDA_INSIGHTS.exists():
        raise HTTPException(status_code=404, detail="EDA insights.json not found. Run ml/eda.py first.")
    data = json.loads(EDA_INSIGHTS.read_text(encoding="utf-8"))
    for fig in data.get("figures", []):
        fig["url"] = f"/reports/eda/{fig['filename']}"
    return data


def _build_skills_payload() -> SkillsListResponse:
    pipe = get_pipeline()
    df = pipe["courses"]
    en_counts: dict[str, int] = {}
    all_counts: dict[str, int] = {}
    for _, row in df.iterrows():
        is_en = str(row["language"]) == "English"
        tags = {t.strip() for t in str(row.get("skill_tags", "")).split("|") if t.strip()}
        for t in tags:
            all_counts[t] = all_counts.get(t, 0) + 1
            if is_en:
                en_counts[t] = en_counts.get(t, 0) + 1

    skill_names = sorted(
        {s for s in SKILL_TAXONOMY.keys() if s not in GENERIC_TAGS} | {k for k in all_counts if k not in GENERIC_TAGS},
        key=lambda s: (-en_counts.get(s, 0), s.lower()),
    )
    items = [
        SkillCatalogItem(
            skill=s,
            english_course_count=int(en_counts.get(s, 0)),
            total_course_count=int(all_counts.get(s, 0)),
        )
        for s in skill_names
    ]
    return SkillsListResponse(
        count=len(items),
        generic_excluded=sorted(GENERIC_TAGS),
        skills=items,
    )


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _METRICS_RESPONSE_CACHE, _EDA_CACHE, _SKILLS_CACHE
    init_db()
    get_pipeline()
    load_roles()
    if EVAL_JSON.exists() and _METRICS_RESPONSE_CACHE is None:
        _METRICS_RESPONSE_CACHE = _build_metrics_payload()
    if EDA_INSIGHTS.exists() and _EDA_CACHE is None:
        _EDA_CACHE = _build_eda_payload()
    if _SKILLS_CACHE is None:
        _SKILLS_CACHE = _build_skills_payload()
    yield


app = FastAPI(
    title="Code302 — MOOC Course Recommender & Career Path Agent",
    version="2.0.0",
    description="Hybrid TF-IDF/SVD + SkillOverlap + Bayesian Quality recommender wrapped in a Career Counselor Agent with SQLite persistence.",
    lifespan=lifespan,
)


@app.middleware("http")
async def add_cache_control_headers(request: Request, call_next):
    response = await call_next(request)
    if response.status_code == 200 and request.method in ("GET", "HEAD"):
        path = request.url.path
        if path.startswith("/assets/"):
            response.headers.setdefault("Cache-Control", "public, max-age=31536000, immutable")
        elif path.startswith("/reports/eda/"):
            response.headers.setdefault("Cache-Control", "public, max-age=3600")
        elif path == "/":
            response.headers.setdefault("Cache-Control", "no-cache")
    return response


app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if EDA_DIR.exists():
    app.mount("/reports/eda", StaticFiles(directory=str(EDA_DIR)), name="eda-reports")


@app.get("/api/health", response_model=HealthResponse, tags=["System"])
def api_health() -> HealthResponse:
    pipe = get_pipeline()
    roles = load_roles()
    db_tables = get_db_stats()
    return HealthResponse(
        status="ok",
        model_loaded=True,
        model_metadata=pipe["metadata"],
        db_tables=db_tables,
        roles_count=len(roles),
    )


@app.get("/api/roles", tags=["Roles"])
def api_roles() -> dict:
    roles = load_roles()
    return {"count": len(roles), "roles": roles}


@app.get("/api/skills", response_model=SkillsListResponse, tags=["Roles"])
def api_skills() -> SkillsListResponse:
    global _SKILLS_CACHE
    if _SKILLS_CACHE is None:
        _SKILLS_CACHE = _build_skills_payload()
    return _SKILLS_CACHE


@app.post("/api/recommend", response_model=RecommendResponse, tags=["ML Recommender"])
def api_recommend(req: RecommendRequest) -> RecommendResponse:
    t0 = time.perf_counter()
    recs = recommend_courses(
        query=req.query,
        user_skills=req.skills,
        target_difficulty=req.target_difficulty,
        difficulty=req.difficulty,
        certificate_type=req.certificate_type,
        organization=req.organization,
        exclude_skills=req.exclude_skills,
        top_k=req.top_k,
        include_non_english=req.include_non_english,
        use_mmr=req.use_mmr,
        mmr_lambda=0.7,
    )
    latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return RecommendResponse(
        query=req.query,
        count=len(recs),
        include_non_english=req.include_non_english,
        use_mmr=req.use_mmr,
        latency_ms=latency_ms,
        recommendations=[CourseRecommendation(**r) for r in recs],
    )


@app.post("/api/roadmap", response_model=RoadmapResponse, tags=["Career Agent"])
def api_roadmap(req: RoadmapRequest) -> RoadmapResponse:
    try:
        return generate_roadmap(
            target_role=req.target_role,
            user_skills=req.user_skills,
            experience_level=req.experience_level,
            weekly_hours=req.weekly_hours,
            exclude_skills=req.exclude_skills,
            organization=req.organization,
            difficulty=req.difficulty,
            include_non_english=req.include_non_english,
            goal_text=req.goal_text,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/agent/chat", response_model=AgentChatResponse, tags=["Career Agent"])
def api_agent_chat(req: AgentChatRequest) -> AgentChatResponse:
    try:
        return handle_chat(
            session_id=req.session_id,
            message=req.message,
            constraints=req.constraints,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/metrics", tags=["ML Transparency"])
def api_metrics() -> dict:
    global _METRICS_RESPONSE_CACHE
    if _METRICS_RESPONSE_CACHE is None:
        _METRICS_RESPONSE_CACHE = _build_metrics_payload()
    return _METRICS_RESPONSE_CACHE


@app.get("/api/eda", tags=["EDA"])
def api_eda() -> dict:
    global _EDA_CACHE
    if _EDA_CACHE is None:
        _EDA_CACHE = _build_eda_payload()
    return _EDA_CACHE


@app.post("/api/roadmaps", response_model=SavedRoadmapItem, tags=["Persistence"])
def api_save_roadmap(req: SaveRoadmapRequest) -> SavedRoadmapItem:
    saved = save_roadmap(
        name=req.name,
        target_role=req.target_role,
        experience_level=req.experience_level,
        weekly_hours=req.weekly_hours,
        user_skills=req.user_skills,
        roadmap=req.roadmap,
    )
    return SavedRoadmapItem(**saved)


@app.get("/api/roadmaps", response_model=SavedRoadmapsListResponse, tags=["Persistence"])
def api_list_roadmaps() -> SavedRoadmapsListResponse:
    items = list_saved_roadmaps()
    return SavedRoadmapsListResponse(
        count=len(items),
        items=[SavedRoadmapItem(**item) for item in items],
    )


@app.delete("/api/roadmaps/{roadmap_id}", tags=["Persistence"])
def api_delete_roadmap(roadmap_id: int) -> dict:
    deleted = delete_saved_roadmap(roadmap_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Saved roadmap not found")
    return {"deleted": True, "id": roadmap_id}


def _rows_to_popular_items(sub_df) -> list[PopularCourseItem]:
    items: list[PopularCourseItem] = []
    for _, row in sub_df.iterrows():
        cert = str(row["course_Certificate_type"]).upper()
        tags = [t.strip() for t in str(row.get("skill_tags", "")).split("|") if t.strip()]
        items.append(
            PopularCourseItem(
                course_id=int(row["course_id"]),
                course_title=str(row["course_title"]),
                course_organization=str(row["course_organization"]),
                course_Certificate_type=str(row["course_Certificate_type"]),
                course_difficulty=str(row["course_difficulty"]),
                difficulty_score=float(row["difficulty_score"]),
                course_rating=float(row["course_rating"]),
                enrolled_count=int(row["enrolled_count"]),
                bayesian_rating=round(float(row["bayesian_rating"]), 3),
                language=str(row["language"]),
                domain_category=str(row["domain_category"]),
                skill_tags=tags,
                estimated_hours=int(DURATION_HOURS.get(cert, 15)),
            )
        )
    return items


@app.get("/api/popular", response_model=PopularShelvesResponse, tags=["Catalog Discovery"])
def api_popular(
    domain: str | None = Query(default=None, description="Optional exact domain_category filter"),
    level: str | None = Query(default=None, description="Optional difficulty filter (e.g., Beginner)"),
    limit: int = Query(default=10, ge=1, le=30, description="Max courses per shelf"),
) -> PopularShelvesResponse:
    """Read-only discovery shelves sorted strictly by enrollment or Bayesian rating (never feeds into ML hybrid score)."""
    pipe = get_pipeline()
    df = pipe["courses"]
    clean_domain = domain.strip() if domain and domain.strip() else None
    clean_level = level.strip() if level and level.strip() else None

    mask = (df["language"] == "English") & (df["domain_category"] != "General")
    if clean_domain:
        mask &= df["domain_category"].str.lower() == clean_domain.lower()
    if clean_level:
        mask &= df["course_difficulty"].str.lower() == clean_level.lower()

    filtered = df[mask]
    popular_df = filtered.sort_values(
        by=["enrolled_count", "bayesian_rating"], ascending=[False, False]
    ).head(limit)
    top_rated_df = filtered.sort_values(
        by=["bayesian_rating", "enrolled_count"], ascending=[False, False]
    ).head(limit)

    return PopularShelvesResponse(
        domain=clean_domain,
        level=clean_level,
        limit=limit,
        popular_with_learners=_rows_to_popular_items(popular_df),
        top_rated=_rows_to_popular_items(top_rated_df),
    )


if FRONTEND_DIST.exists() and (FRONTEND_DIST / "index.html").exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend-assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path.startswith("api/") or full_path.startswith("reports/"):
            raise HTTPException(status_code=404, detail="Not Found")
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(FRONTEND_DIST / "index.html"))
