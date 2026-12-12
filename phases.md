# Execution Phases — Code302 (MOOC Course Recommender & Career Path Agent) v2
**Workflow rule for Antigravity:** one phase at a time. After each phase run its verification checklist, print results, commit, then stop and report. Do not weaken a check to make it pass. Where PRD.md and this file differ, PRD.md v2 wins.

**Status:** Phase 0 ✅ (scaffold) · Phase 1 ✅ (cleaning) · Phase 1B ⏳ · Phases 2–5 ⏳

---

## Phase 0: Repository Setup & Compliance ✅ (scaffold done; GitHub step is manual)
**Goal:** Clean modular repo that meets the organisers' mandatory protocol.

### Tasks
1. **Create the GitHub repo and reply to the organisers with the link BEFORE starting development** (mandatory protocol). Make it public or share with the committee.
2. Folder structure:
   ```text
   Code-302-Team-One-Piece/
   ├── data/
   │   ├── raw/                  # coursea_data.csv, description.md (organiser files)
   │   ├── processed/            # courses_enriched.csv
   │   ├── career_roles.json
   │   └── tag_overrides.csv     # Phase 1B
   ├── ml/
   │   ├── clean_and_enrich.py
   │   ├── build_roles.py
   │   ├── train.py
   │   ├── evaluate.py
   │   ├── inference.py
   │   └── run_pipeline.py       # clean -> roles -> train -> evaluate
   ├── backend/  (main.py, schemas.py, agent.py)
   ├── frontend/                 # React + Vite + Tailwind (JavaScript)
   ├── models/                   # recommender_pipeline.joblib, eval_metrics.json
   ├── PRD.md  phases.md  requirements.txt  README.md  .gitignore
   ```
3. `requirements.txt` pinned: fastapi, uvicorn, scikit-learn, pandas, numpy, joblib, pydantic.
4. `.gitignore`: `venv/`, `__pycache__/`, `node_modules/`, `.env`.

### Verification & Commit
- [ ] Repo link sent to organisers; repo accessible
- [ ] Tree exists; `pip install -r requirements.txt` succeeds
- [ ] Commit: `chore: initialize project scaffold and dependencies`

---

## Phase 1: Data Cleaning & Skill-Tag Enrichment ✅ COMPLETE
**Delivered:** `ml/clean_and_enrich.py`, `ml/build_roles.py`, `data/processed/courses_enriched.csv` (891 × 17), `data/career_roles.json` (15 roles).
**Checks passed:** 0 nulls in critical columns; numeric `enrolled_count`; 891 rows; 0 duplicate titles; 100% of courses have ≥ 2 tags; `language` column added.
**Do not redo.** Known weaknesses are addressed in Phase 1B.

- [ ] Commit: `feat(data): build data cleaning and skill-tag enrichment pipeline`

---

## Phase 1B: Tag Quality Pass (new)
**Goal:** Make `skill_tags` strong enough that `SkillOverlap` is a real signal. Current baseline: avg 2.2 tags, 719 courses with exactly 2 tags, 78 with only generic tags, 91 taxonomy entries.

### Tasks
1. Review the ~700 English courses in non-General, non-Humanities domains. Create `data/tag_overrides.csv` (`course_id, add_tags, remove_tags`), prioritising Data/AI, Software, Cloud, Security, Business, Finance, Healthcare, Design.
2. Extend the taxonomy to **100+ skills**; apply overrides inside `clean_and_enrich.py` so the pipeline stays reproducible.
3. Re-run `build_roles.py`; re-check `catalog_gaps`.
4. Print a before/after table.

### Verification & Commit
- [ ] Avg tags ≥ 3 for career-domain English courses
- [ ] 0 career-domain courses with only generic tags
- [ ] Taxonomy ≥ 100 skills; pipeline still runs end to end
- [ ] Commit: `feat(data): improve skill tag coverage with reviewed overrides`

---

## Phase 2: ML Training, Hybrid Scoring & Evaluation
**Goal:** Train, serialise and quantitatively evaluate the recommender (PRD §4).

### Tasks
1. `ml/train.py`: TF-IDF → TruncatedSVD(100) → NearestNeighbors(cosine) → KMeans(12) on normalised SVD; save everything to `models/recommender_pipeline.joblib`. `ml/run_pipeline.py` orchestrates the full run.
2. `ml/inference.py`: `recommend_courses(query, user_skills, target_difficulty, certificate_type, top_k, language="English")` using the **exact hybrid formula and definitions in PRD §4.2**; return `match_score`, `matched_skills`, `why_recommended`, `cluster_id`.
3. `ml/evaluate.py`: 20+ queries, relevance from **title keyword lists (not skill_tags)**; Precision@5, Recall@5, NDCG@5, Catalog Coverage, Intra-List Diversity, Average Similarity; plus popularity-only and TF-IDF-only baselines. Write `models/eval_metrics.json`.

### Verification & Commit
- [ ] `python ml/run_pipeline.py` produces the joblib and metrics with 0 errors
- [ ] Hybrid beats both baselines on NDCG@5 (if not, report honestly and tune weights)
- [ ] 3 manual CLI queries return sensible, ranked courses; p50/p95 latency < 150 ms printed
- [ ] Commit: `feat(ml): train hybrid TF-IDF/SVD recommender and add evaluation suite`

---

## Phase 3: Career Counselor Agent & FastAPI Backend
**Goal:** Wrap the ML engine in the agent and expose the REST API (PRD §5–6).

### Tasks
1. `backend/schemas.py`: Pydantic models with examples for `RecommendRequest`, `RoadmapRequest`, `AgentChatRequest` and responses.
2. `backend/agent.py`:
   - **Skill-gap engine** (generic tags excluded; reports `catalog_gaps`).
   - **Roadmap sequencer** using the relative rule in PRD §5.3; 4–6 non-redundant courses; empty-stage fallback with a note.
   - **Timeline estimator** using the labelled hour assumptions.
   - **Chat agent:** deterministic intents (skip skill, filter organisation, beginner-only, "why this course?", change role); optional LLM phrasing only if an env key exists.
3. `backend/main.py`: `/api/health`, `/api/roles`, `/api/recommend`, `/api/roadmap`, `/api/agent/chat`, `/api/metrics`; CORS enabled; serve `frontend/dist` when present.

### Verification & Commit
- [ ] `uvicorn backend.main:app --reload` starts cleanly
- [ ] All 6 endpoints return valid JSON (Swagger `/docs` or curl); a catalog-gap role returns an honest note
- [ ] Chat works with no API key set
- [ ] Commit: `feat(backend): add FastAPI service and career counselor agent`

---

## Phase 4: Interactive Frontend (React + Vite + Tailwind, JavaScript)
**Goal:** Judge-ready UI showing both the ML engine and the agent.

### Tasks
1. Scaffold in `frontend/`.
2. Views: **Profile & Career Builder** (role, skills, level, hours, **3 one-click personas**) · **Skill-Gap card** (readiness bar, green matched / amber missing pills, catalog-gap notice) · **3-Stage Roadmap timeline** (title, org, rating, enrolled, difficulty, certificate, match %, why-recommended tags, estimated weeks) · **Agent Chat panel** that updates the roadmap live · **Explore tab** (search + difficulty/certificate filters via `/api/recommend`) · **ML Transparency tab** (metrics, baselines, dataset stats, limitations).
3. `localStorage` save plus export of roadmap as Markdown/JSON.

### Verification & Commit
- [ ] `npm run build` has 0 errors
- [ ] End-to-end: persona → skill gap → roadmap → chat refinement → metrics tab
- [ ] Usable at mobile width
- [ ] Commit: `feat(frontend): build interactive career roadmap and agent UI`

---

## Phase 5: Deployment & Submission Polish
### Tasks
1. Single-URL deployment (FastAPI serves `frontend/dist`) on Render/Railway/HF Spaces.
2. Smoke-test live endpoints and UI on desktop and mobile.
3. `README.md`: problem overview (Team One Piece / TEAM15 / Code302), live URL, architecture diagram, hybrid formula, metrics table with baselines, local setup (`python ml/run_pipeline.py` → `uvicorn` → `npm run dev`), **honest limitations** (rule-based tags + reviewed overrides, older catalog, thin coverage areas, estimated durations).
4. 2-minute demo script: data enrichment → trained model + metrics → skill-gap roadmap → live agent refinement.

### Verification & Commit
- [ ] Live URL returns real ML predictions
- [ ] Repo accessible to organisers; clean commit history
- [ ] Commit: `docs: finalize README, deployment config, and demo polish`
