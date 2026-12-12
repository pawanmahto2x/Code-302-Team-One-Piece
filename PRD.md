# Product Requirements Document (PRD) v2
## Code302 — MOOC Course Recommender & Career Path Agent
**Team:** One Piece (`TEAM15`) | **Target Code:** `Code302` | **Sector:** Education, Knowledge and Intelligence
**Event:** ML Application Development Hackathon ("Doomsday Protocol")
**Repository:** https://github.com/pawanmahto2x/Code-302-Team-One-Piece
**Status:** Phase 1 (data cleaning) complete. Phases 1B–5 pending.

---

## 1. Official Problem Statement (source of truth)
> **Problem:** Learners struggle to navigate thousands of online courses to build job-ready skillsets efficiently. Build an ML recommendation engine using course descriptions, difficulty levels, ratings, and skill tags to match learners with relevant learning sequences.
> **Core ML & Agent Directive:** Content-based/hybrid similarity modeling wrapped in a career-counselor agent that maps a student's current profile against target career roles to assemble a structured upskilling roadmap.
> **Mandatory protocols:** (1) Deploy a functional prototype pairing a **trained ML model** with an **interactive, agent-assisted layer**. (2) Initialize the dedicated GitHub repository and **reply to the organisers with the repo link before starting development**. (3) Push commits regularly; keep the repo accessible to the organising committee.

### 1.1 Requirement Traceability
| Official requirement | How Code302 satisfies it | Where |
| :--- | :--- | :--- |
| ML recommendation engine | TF-IDF + TruncatedSVD + cosine NearestNeighbors + K-Means, saved as `.joblib` | §4, Phase 2 |
| Uses **course descriptions** | Dataset has none → generated `enriched_description` + `feature_soup` (deterministic, version-controlled) | §3, Phase 1 |
| Uses **difficulty levels** | Ordinal `difficulty_score`; `DifficultyFit` term; stage sequencing | §4.2, §5 |
| Uses **ratings** | `bayesian_rating` (popularity-adjusted) term in hybrid score | §3, §4.2 |
| Uses **skill tags** | Rule-based taxonomy (100+ skills) + reviewed overrides; `SkillOverlap` term | §3, Phase 1/1B |
| Content-based/hybrid similarity | Hybrid formula (content + skills + quality + difficulty) | §4.2 |
| Career-counselor agent | Skill-gap engine + roadmap sequencer + chat | §5 |
| Maps student profile to target roles | 15 roles in `career_roles.json`; readiness score | §5 |
| Structured upskilling roadmap | 3-stage sequenced path with timeline estimate | §5 |
| Functional deployed prototype | FastAPI + React, single-URL deployment | §7, Phase 5 |
| Regular commits / accessible repo | One commit per phase minimum, public repo | §8 |

---

## 2. Executive Summary
Code302 pairs a **custom-trained hybrid recommender** with a **Career Counselor Agent**. Given a learner's skills, level, target role and weekly hours, it computes the skill gap, ranks courses with the trained model, and returns a 3-stage learning roadmap that the learner can refine by chatting with the agent. Every ranking decision comes from the trained model, not from an LLM.

---

## 3. Dataset (provided by organisers)
**Source:** `coursea_data.csv` — **891 rows** (the organiser's `description.md` says 890; the file is authoritative), 7 raw columns, 0 nulls. The Google Drive folder is the official vault; use only this dataset plus offline enrichment.

### 3.1 Raw Schema Findings
| Column | Finding |
| :--- | :--- |
| `Unnamed: 0` | Legacy index → dropped |
| `course_title` | 3 repeated titles are **different courses** (different org/type) → kept and disambiguated, not deleted; zero-width characters stripped |
| `course_organization` | 154 organisations |
| `course_Certificate_type` | COURSE 582, SPECIALIZATION 297, PROFESSIONAL CERTIFICATE 12 |
| `course_rating` | 3.3–5.0, mean 4.68 |
| `course_difficulty` | Beginner 487, Intermediate 198, Mixed 187, Advanced 19 |
| `course_students_enrolled` | Strings with `k`/`m` → integers |

### 3.2 Known Dataset Limitations (must be stated honestly in README)
- **No descriptions or skill tags in the raw data.** Both are generated offline.
- **70 non-English courses** (Spanish 46, Russian 16, Japanese/Chinese 4, Portuguese 4) → `language` column; recommendations default to English.
- **Many non-career courses** (music, law, parenting, etc.) → domain `General`/Humanities; never used for role roadmaps.
- **Only 19 Advanced courses and 12 professional certificates** → stage sequencing must be *relative* (see §5.3).
- **Older catalog snapshot:** Docker, Cryptography, Privacy, Business Intelligence have **0** courses; Linux, Kubernetes, NLP, Computer Vision, JavaScript have 1–2. The agent must report these as `catalog_gaps`.

### 3.3 Cleaned Output (`data/processed/courses_enriched.csv`, 891 × 17)
`course_id, course_title, course_organization, course_Certificate_type, course_difficulty, difficulty_score, course_rating, enrolled_count, log_enrolled, bayesian_rating, bayesian_norm, language, domain_category, skill_tags (pipe-separated), n_skills, enriched_description, feature_soup`

- `difficulty_score`: Beginner 1.0, Mixed 1.5, Intermediate 2.0, Advanced 3.0.
- `bayesian_rating = (v/(v+m))·R + (m/(v+m))·C`, C = mean rating (4.677), m = 25th-percentile enrolment (17,500); `bayesian_norm` is its 0–1 min-max.
- Tags are matched on **titles only** (matching organisation names caused false hits such as "Urbana-Champaign").
- **Current tag quality (honest baseline):** 91 taxonomy entries / 95 distinct tags used; avg 2.2 tags per course; 719 courses have exactly 2; 78 courses carry only generic filler tags; 64 courses in `General`. **Phase 1B must raise this** (target: avg ≥ 3 tags for career-domain courses, 100+ skills).
- **Generic filler tags** (excluded from skill overlap and skill-gap matching): Critical Thinking, Professional Development, Analytical Thinking, Problem Solving, Decision Making, Creativity, Life Sciences, IT Operations, Scientific Reasoning, Visual Design.

---

## 4. Core ML Architecture (trained in-house; artifacts in `models/`)
### 4.1 Pipeline
1. **TF-IDF** (`ngram_range=(1,2)`, `max_features=5000`, `stop_words='english'`) on `feature_soup`.
2. **TruncatedSVD** (`n_components=100`, `random_state=42`) for latent semantic topics.
3. **NearestNeighbors** (`metric='cosine'`, `algorithm='brute'`) over the SVD space.
4. **K-Means** (`n_clusters=12`, `random_state=42`) on L2-normalised SVD vectors → `cluster_id` (diversity and cross-domain suggestions).
5. All artifacts + lookup table saved to `models/recommender_pipeline.joblib`.

### 4.2 Hybrid Scoring (defined precisely)
`FinalScore = 0.55·ContentSim + 0.20·SkillOverlap + 0.15·BayesianNorm + 0.10·DifficultyFit`
- **ContentSim:** cosine similarity of the query vector to each course in SVD space, min-max normalised per request.
- **SkillOverlap:** `|query_skills ∩ course_skills| / |query_skills|`, generic filler tags excluded.
- **DifficultyFit:** `1 − |target_score − difficulty_score| / 2`, clipped to [0,1]; `1.0` when no target is given.
- **No skills supplied:** weights become 0.75 / 0.00 / 0.15 / 0.10.
- **Filters:** `language == English` by default; optional difficulty, certificate type, organisation.
- **Output per course:** `match_score`, `matched_skills`, `why_recommended` tags, `cluster_id`.

### 4.3 Offline Evaluation (mandatory for judging)
- 20+ role/skill benchmark queries. "Relevant" is defined by **hand-written title keyword lists, not by `skill_tags`**, to avoid circular evaluation.
- Metrics: **Precision@5, Recall@5, NDCG@5, Catalog Coverage %, Intra-List Diversity, Average Similarity**.
- **Baselines** reported alongside: popularity-only and TF-IDF-only, to show the hybrid's lift.
- Saved to `models/eval_metrics.json`; shown in the ML Transparency tab.

---

## 5. Career Counselor Agent
### 5.1 Capabilities
1. **Profile intake:** current skills, experience level, target role, weekly hours.
2. **Role matrix:** 15 roles in `data/career_roles.json` (`core_skills`, `advanced_skills`, `description`, `catalog_gaps`, `skill_course_counts`).
3. **Skill-gap analyzer:** `matched_skills`, `missing_skills`, `readiness_score`, plus honest `catalog_gaps` where no course exists.
4. **Roadmap sequencer:** 4–6 non-redundant courses (no near-duplicates by cluster/skill) in 3 stages.
5. **Timeline estimator:** weeks = total estimated course hours ÷ `weekly_hours`. The dataset has no duration, so use fixed assumptions (COURSE ≈ 15 h, SPECIALIZATION ≈ 60 h, PROFESSIONAL CERTIFICATE ≈ 100 h) and label them as estimates.
6. **Interactive chat:** deterministic intent parsing (skip/exclude skill, filter by organisation, beginner-only, "why this course?", change role), re-calls the ML engine. Optional LLM phrasing only if an API key is configured; **everything must work with no key**.

### 5.2 Stage names
Stage 1 **Foundations** · Stage 2 **Core Skills** · Stage 3 **Career Capstone**

### 5.3 Sequencing rule (relative, not absolute)
Among selected courses, sort by `(difficulty_score, certificate rank)` and split into stages. Beginner/Mixed lean to Stage 1, SPECIALIZATION to Stage 2, Advanced/PROFESSIONAL CERTIFICATE to Stage 3. If a stage would be empty, fill it from the nearest available courses and add a note. Never return an empty stage silently.

---

## 6. API Contract
| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/health` | GET | Health + model metadata |
| `/api/roles` | GET | Roles and required skills |
| `/api/recommend` | POST | Direct ML recommendations (query, skills, difficulty, certificate, organisation, language flag) |
| `/api/roadmap` | POST | Skill gap + 3-stage roadmap + timeline |
| `/api/agent/chat` | POST | Intent parsing, constraint update, ML re-query, explanation |
| `/api/metrics` | GET | `eval_metrics.json` + dataset stats |

---

## 7. Stack, Deployment, Non-Functional
- **Stack:** Python 3.11+, FastAPI, scikit-learn, pandas, numpy, joblib, uvicorn; React + Vite + Tailwind (plain JavaScript).
- **Deployment:** FastAPI serves `frontend/dist` for a single-URL deployment (Render/Railway/HF Spaces).
- **Reproducibility:** `python ml/run_pipeline.py` runs clean → roles → train → evaluate. `python ml/train.py` triggers the full pipeline if the processed CSV is missing.
- **Latency:** inference < 150 ms (report p50/p95).
- **Demo polish:** 3 one-click personas (e.g. *SYIT Student → ML Engineer*, *Finance Grad → Data Analyst*, *IT Support → Cloud Engineer*).

## 8. Hackathon Compliance Checklist
- [ ] Repo created and **link sent to the organisers before development starts**
- [ ] Repo public / shared with the organising committee
- [ ] Commit after every phase (messages in `phases.md`)
- [ ] Trained model artifact committed (`models/*.joblib`) or reproducibly built
- [ ] Deployed live URL returning real ML predictions
- [ ] Interactive agent layer demonstrated in the UI

## 9. Out of Scope
User authentication/multi-tenant accounts (saved roadmaps and chat sessions persist in local SQLite `data/app.db`), live scraping of Coursera, GPU/deep-network training, claims of job-placement outcomes.
