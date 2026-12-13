"""Pydantic schemas with OpenAPI examples for Code302 REST API."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class CourseRecommendation(BaseModel):
    course_id: int
    course_title: str
    course_organization: str
    course_Certificate_type: str
    course_difficulty: str
    difficulty_score: float
    course_rating: float
    enrolled_count: int
    bayesian_rating: float
    bayesian_norm: float
    language: str
    domain_category: str
    skill_tags: list[str]
    enriched_description: str
    cluster_id: int
    match_score: float
    raw_cosine_sim: float
    content_sim: float
    skill_overlap: float
    difficulty_fit: float
    matched_skills: list[str]
    why_recommended: list[str]
    estimated_hours: int | None = None
    prerequisite_tier: int | None = None
    is_weak_match: bool = False


class RecommendRequest(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "query": "machine learning deep learning python",
                "skills": ["Python", "Machine Learning", "Deep Learning"],
                "target_difficulty": "Intermediate",
                "difficulty": None,
                "certificate_type": None,
                "organization": None,
                "exclude_skills": [],
                "include_non_english": False,
                "use_mmr": True,
                "top_k": 5,
            }
        }
    )

    query: str = Field(default="", description="Free-text topic or career query")
    skills: list[str] = Field(default_factory=list, description="Target or desired skill tags")
    target_difficulty: str | None = Field(default=None, description="Target level for DifficultyFit (Beginner, Mixed, Intermediate, Advanced)")
    difficulty: str | None = Field(default=None, description="Strict difficulty filter")
    certificate_type: str | None = Field(default=None, description="Strict certificate filter (COURSE, SPECIALIZATION, PROFESSIONAL CERTIFICATE)")
    organization: str | None = Field(default=None, description="Case-insensitive organization filter")
    exclude_skills: list[str] = Field(default_factory=list, description="Skill tags to exclude")
    include_non_english: bool = Field(default=False, description="Include non-English courses when true")
    use_mmr: bool = Field(default=False, description="Enable Maximal Marginal Relevance (lambda=0.7) diversity re-ranking")
    top_k: int = Field(default=10, ge=1, le=50, description="Number of courses to return")


class RecommendResponse(BaseModel):
    query: str
    count: int
    include_non_english: bool
    use_mmr: bool
    latency_ms: float
    recommendations: list[CourseRecommendation]


class RoadmapRequest(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "target_role": "ML Engineer",
                "user_skills": ["Python", "Statistics"],
                "experience_level": "Beginner",
                "weekly_hours": 10,
                "exclude_skills": [],
                "organization": None,
                "difficulty": None,
                "include_non_english": False,
            }
        }
    )

    target_role: str = Field(..., description="Target career role name from /api/roles")
    user_skills: list[str] = Field(default_factory=list, description="Learner's current skills")
    experience_level: str = Field(default="Beginner", description="Beginner, Intermediate, or Advanced")
    weekly_hours: int = Field(default=10, ge=1, le=80, description="Weekly study hours")
    exclude_skills: list[str] = Field(default_factory=list, description="Skills to skip/exclude from recommended courses")
    organization: str | None = Field(default=None, description="Optional organization filter")
    difficulty: str | None = Field(default=None, description="Optional strict difficulty filter (e.g., Beginner)")
    include_non_english: bool = Field(default=False, description="Include non-English courses")
    goal_text: str | None = Field(default=None, description="Optional specific topic or learning focus appended to query text")


class SkillGapResult(BaseModel):
    target_role: str
    role_description: str
    matched_skills: list[str]
    missing_skills: list[str]
    catalog_gaps: list[str]
    thin_coverage: list[str]
    readiness_score: float
    catalog_gap_notice: str | None = None


class RoadmapStage(BaseModel):
    stage_number: int
    stage_name: str
    courses: list[CourseRecommendation]
    estimated_hours: int
    estimated_weeks: float
    stage_note: str | None = None


class TimelineEstimate(BaseModel):
    weekly_hours: int
    total_estimated_hours: int
    total_estimated_weeks: float
    duration_assumptions: dict[str, int]
    is_estimate_note: str


class RoadmapResponse(BaseModel):
    target_role: str
    experience_level: str
    goal_text: str | None = None
    skill_gap: SkillGapResult
    stages: list[RoadmapStage]
    timeline: TimelineEstimate
    total_courses: int
    unique_clusters: int
    core_skills_covered_pct: float
    latency_ms: float


class AgentConstraints(BaseModel):
    target_role: str = "ML Engineer"
    user_skills: list[str] = Field(default_factory=list)
    experience_level: str = "Beginner"
    weekly_hours: int = 10
    exclude_skills: list[str] = Field(default_factory=list)
    organization: str | None = None
    difficulty: str | None = None
    include_non_english: bool = False
    goal_text: str | None = None


class AgentChatRequest(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "session_id": "demo-session-1",
                "message": "Skip Python and only show beginner courses",
                "constraints": {
                    "target_role": "ML Engineer",
                    "user_skills": ["Statistics"],
                    "experience_level": "Beginner",
                    "weekly_hours": 10,
                    "exclude_skills": [],
                    "organization": None,
                    "difficulty": None,
                    "include_non_english": False,
                },
            }
        }
    )

    session_id: str = Field(default="default-session")
    message: str = Field(..., min_length=1, description="Learner message or refinement instruction")
    constraints: AgentConstraints = Field(default_factory=AgentConstraints)


class AgentChatResponse(BaseModel):
    session_id: str
    intent: str
    reply: str
    llm_used: bool = False
    constraints: AgentConstraints
    roadmap: RoadmapResponse


class SaveRoadmapRequest(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "name": "SYIT Student -> ML Engineer Plan",
                "target_role": "ML Engineer",
                "experience_level": "Beginner",
                "weekly_hours": 10,
                "user_skills": ["Python", "Statistics"],
                "roadmap": {"stages": [], "timeline": {}},
            }
        }
    )

    name: str = Field(..., min_length=1)
    target_role: str
    experience_level: str = "Beginner"
    weekly_hours: int = 10
    user_skills: list[str] = Field(default_factory=list)
    roadmap: dict[str, Any]


class SavedRoadmapItem(BaseModel):
    id: int
    name: str
    target_role: str
    experience_level: str
    weekly_hours: int
    user_skills: list[str]
    roadmap: dict[str, Any]
    created_at: str


class SavedRoadmapsListResponse(BaseModel):
    count: int
    items: list[SavedRoadmapItem]


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    model_metadata: dict[str, Any]
    db_tables: dict[str, int]
    roles_count: int


class PopularCourseItem(BaseModel):
    course_id: int
    course_title: str
    course_organization: str
    course_Certificate_type: str
    course_difficulty: str
    difficulty_score: float
    course_rating: float
    enrolled_count: int
    bayesian_rating: float
    language: str
    domain_category: str
    skill_tags: list[str]
    estimated_hours: int


class PopularShelvesResponse(BaseModel):
    domain: str | None = None
    level: str | None = None
    limit: int
    popular_with_learners: list[PopularCourseItem]
    top_rated: list[PopularCourseItem]


class SkillCatalogItem(BaseModel):
    skill: str
    english_course_count: int
    total_course_count: int


class SkillsListResponse(BaseModel):
    count: int
    generic_excluded: list[str]
    skills: list[SkillCatalogItem]
