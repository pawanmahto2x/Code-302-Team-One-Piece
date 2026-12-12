"""FastAPI application for Code302 — MOOC Course Recommender & Career Path Agent."""

from __future__ import annotations

import json
import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.agent import (
    compute_agent_role_coverage,
    generate_roadmap,
    handle_chat,
    load_roles,
)
from backend.db import get_db_stats, init_db, list_saved_roadmaps, save_roadmap
from backend.schemas import (
    AgentChatRequest,
    AgentChatResponse,
    CourseRecommendation,
    HealthResponse,
    RecommendRequest,
    RecommendResponse,
    RoadmapRequest,
    RoadmapResponse,
    SavedRoadmapItem,
    SavedRoadmapsListResponse,
    SaveRoadmapRequest,
)
from ml.inference import get_pipeline, recommend_courses

EVAL_JSON = ROOT / "models" / "eval_metrics.json"
EDA_DIR = ROOT / "reports" / "eda"
EDA_INSIGHTS = EDA_DIR / "insights.json"
FRONTEND_DIST = ROOT / "frontend" / "dist"

_AGENT_COVERAGE_CACHE: dict | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    get_pipeline()
    load_roles()
    yield


app = FastAPI(
    title="Code302 — MOOC Course Recommender & Career Path Agent",
    version="2.0.0",
    description="Hybrid TF-IDF/SVD + SkillOverlap + Bayesian Quality recommender wrapped in a Career Counselor Agent with SQLite persistence.",
    lifespan=lifespan,
)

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


@app.get("/api/eda", tags=["EDA"])
def api_eda() -> dict:
    if not EDA_INSIGHTS.exists():
        raise HTTPException(status_code=404, detail="EDA insights.json not found. Run ml/eda.py first.")
    data = json.loads(EDA_INSIGHTS.read_text(encoding="utf-8"))
    for fig in data.get("figures", []):
        fig["url"] = f"/reports/eda/{fig['filename']}"
    return data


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
