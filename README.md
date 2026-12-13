# Code302 — MOOC Course Recommender & Career Path Agent

**Team:** One Piece (`TEAM15`) · **Sector:** Education, Knowledge & Intelligence  
**Repository:** https://github.com/pawanmahto2x/Code-302-Team-One-Piece

---

## 1. The Real-World Problem
Learners trying to upskill face severe **choice overload** across **891 online courses** with compressed ratings (`92.59% >= 4.5★`), zero raw syllabus descriptions, mixed difficulty distributions (`only 19 Advanced courses`), and non-career content (`16.4%` General/Humanities). Without structured skill-gap mapping, learners either repeat introductory courses or pick mismatched advanced tracks without covering prerequisites.

**Code302** solves this by pairing an **in-house trained hybrid ML recommender** with a **deterministic Career Counselor Agent** that maps a learner's existing skills against **15 career roles**, surfaces **0-course catalog gaps honestly**, sequences **4–6 non-redundant courses** across **3 stages** (*Foundations*, *Core Skills*, *Career Capstone*), and lets learners refine their roadmap via live chat and persist plans in SQLite.

---

## 2. Deployment & Live URL
- **Status:** Live at **https://code302-career-agent.onrender.com** (tested **2026-12-13**, commit `5dbe1f7`; Swagger UI at https://code302-career-agent.onrender.com/docs).
- **Render Blueprint:** [`render.yaml`](render.yaml) (single-URL deployment where FastAPI serves `/api/*`, `/reports/eda/*`, and `frontend/dist`, with GZip compression middleware and `Cache-Control` headers on `/assets/*` and `/reports/eda/*`)
  - **Build command:** `pip install -r requirements.txt && cd frontend && npm ci && npm run build`
  - **Start command:** `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`
  - **Python version:** `3.12.10` (pinned in [`.python-version`](.python-version) and [`runtime.txt`](runtime.txt))
- **Keep-Warm Note (Render Free Tier):** Render sleeps after ~15 minutes of inactivity (causing up to ~50–60 s cold wake on the first request). Ping `https://code302-career-agent.onrender.com/api/health` every **5 minutes** using an **UptimeRobot** HTTP(S) monitor to keep it warm for demos.

---

## 3. System Architecture

```mermaid
flowchart LR
    A[data/raw/coursea_data.csv<br/>891 rows] --> B[ml/clean_and_enrich.py<br/>154 skills + 668 overrides]
    B --> C[data/processed/courses_enriched.csv<br/>891 x 17]
    C --> D[ml/build_roles.py<br/>15 roles + catalog_gaps]
    C --> E[ml/eda.py<br/>9 charts + insights.json]
    C --> F[ml/train.py<br/>TF-IDF + SVD 100 + KMeans 12]
    F --> G[models/recommender_pipeline.joblib]
    G --> H[ml/inference.py<br/>Hybrid + MMR lambda=0.7]
    H --> I[backend/agent.py<br/>Skill-Gap + 3-Stage Sequencer + Rule Chat]
    I --> J[backend/main.py FastAPI]
    K[(data/app.db SQLite)] <--> J
    J --> L[frontend/ React + Vite + Tailwind]
```

---

## 4. Hybrid Scoring Formula & Inference
For every candidate course (filtered to `language == "English"` by default, with optional `include_non_english`):

$$\text{FinalScore} = 0.55 \cdot \text{ContentSim} + 0.20 \cdot \text{SkillOverlap} + 0.15 \cdot \text{BayesianNorm} + 0.10 \cdot \text{DifficultyFit}$$

- **ContentSim:** Cosine similarity of query vector vs. course vector in L2-normalized `TruncatedSVD(100)` space, min-max normalized per request.
- **SkillOverlap:** $|\text{query\_skills} \cap \text{course\_skills}| / |\text{query\_skills}|$, excluding 10 generic filler tags (*Critical Thinking, Professional Development, Analytical Thinking, Problem Solving, Decision Making, Creativity, Life Sciences, IT Operations, Scientific Reasoning, Visual Design*). When no non-generic skills are supplied, weights shift to `0.75 / 0.00 / 0.15 / 0.10`.
- **BayesianNorm:** Min-max normalized Bayesian rating $\frac{v}{v+m}R + \frac{m}{v+m}C$ ($C = 4.6773$, $m = 17{,}500$).
- **DifficultyFit:** $\text{clip}(1 - |d_{\text{target}} - d_{\text{course}}| / 2,\ 0,\ 1)$, or `1.0` if no target level is given.
- **Diversity & Sequencing:** Optional MMR re-ranking ($\lambda = 0.7$); roadmap builder enforces `allowed_domains` guard, Tier-0 prerequisite ordering, SVD pairwise similarity dedupe ($\le 0.85$), K-Means cluster spread ($\ge 2$ clusters), and a `0.64` match threshold for slots 5–6 (`weak match` badge shown in UI when any slot 1–4 course falls below `0.64`).

---

## 5. Offline Evaluation & Ablation Results

Evaluated across **24 role/skill queries** split deterministically (`random_state=42`) into **12 tuning** and **12 unseen test** queries, plus a **6-query hard paraphrased subset** (zero word overlap with target title keywords). Headline relevance uses **hand-written title keywords** (never `skill_tags`) to avoid circular evaluation.

### Unseen Test Set (`n=12` queries, `k=5`, 1,000-bootstrap 95% CIs)

| Variant | TK P@5 | TK R@5 | NDCG@5 (95% CI) | BayesR | DiffFit% | Cov39% | Div (SVD)* | SK Check** |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Popularity-Only Baseline | 0.0500 | 0.0171 | 0.0546 `[0.00, 0.15]` | 4.895 | 20.0% | 0.61% | 0.8789 | 0.0526 |
| TF-IDF-Only Baseline | **0.8667** | **0.3288** | **0.8908** `[0.78, 0.98]` | 4.667 | 58.3% | 17.17% | 0.2548 | 1.0000 |
| SVD Content-Only | 0.7833 | 0.2868 | 0.8203 `[0.69, 0.92]` | 4.684 | 61.7% | 17.30% | 0.1825 | 1.0000 |
| Content + SkillOverlap | 0.8333 | 0.3082 | 0.8781 `[0.77, 0.97]` | 4.678 | 63.3% | 17.17% | 0.1842 | 1.0000 |
| Content + Skills + Quality | 0.8167 | 0.2989 | 0.8672 `[0.76, 0.95]` | 4.682 | 65.0% | 16.81% | 0.1804 | 1.0000 |
| Full Hybrid (PRD `0.55/0.20/0.15/0.10`) | 0.8333 | 0.3109 | 0.8749 `[0.78, 0.95]` | **4.688** | 71.7% | 16.44% | 0.1666 | 1.0000 |
| **Full Hybrid + MMR (`λ=0.7`)** | 0.8333 | 0.3137 | 0.8749 `[0.77, 0.96]` | 4.685 | **75.0%** | **17.54%** | **0.1881** | 1.0000 |
| Full Hybrid (Tuned Exp `0.65/0.20/0.10/0.05`) | 0.8167 | 0.2989 | 0.8659 `[0.76, 0.95]` | 4.686 | 68.3% | 16.93% | 0.1683 | 1.0000 |

- *\* Div (SVD)* is computed in one fixed space across all variants (`L2-normalized TruncatedSVD(100) cosine space`).
- *\*\* SK Check* = `role_skill_coverage_sanity_check` (`>=2` required role skills), retained as a saturated sanity check (`1.0000` post-Phase 1B).
- **Hard Paraphrased Subset (`n=6`, zero title-word overlap):** TF-IDF-Only `0.5556` (`[0.35, 0.78]`), Full Hybrid `0.5471` (`[0.26, 0.83]`), Full Hybrid + MMR `0.5654` (`[0.30, 0.83]`).
- **K-Means (`k=12`) & Latency:** Cosine silhouette score = `0.2974` (cluster sizes `23`–`156`); warm inference latency (50 runs, MMR on) `p50 = 5.14 ms`, `p95 = 6.60 ms` (`< 150 ms`).
- **End-to-End 15-Role Audit (No-Skills Beginner):** Mean non-circular title-keyword relevance = **86.7%**; circular tag completeness = **97.8%** (core) / **77.6%** available all-skills (`72.2%` total all-skills).

### Honest Interpretation
- On pure title-keyword relevance, **Hybrid and TF-IDF-Only have overlapping 95% confidence intervals and comparable accuracy** on both the unseen test set and the hard paraphrased subset.
- At 891 courses, **TruncatedSVD adds no measurable accuracy gain over raw TF-IDF**; its practical benefits are **compact 100-D representations**, **K-Means clustering**, and **~5 ms speed**.
- Because ratings are compressed, **Bayesian quality acts primarily as a tie-breaker** (~0.02 spread across top-5 results).
- The Hybrid + MMR model delivers **substantially better difficulty-level alignment** (`75.0%` vs `58.3%` for TF-IDF-Only) and **higher SVD diversity** (`0.1881` vs `0.1666` without MMR).
- **Why Popularity Is Only a Discovery Shelf:** The popularity-only baseline scored **NDCG@5 0.05** (`0.0546`) vs **0.87** (`0.8749`) for the hybrid recommender, which is why raw enrollment popularity (`GET /api/popular`) is kept strictly as a browse-only discovery shelf (`"Popular with learners"`, `"Top rated for beginners"`, `"Popular in <role domain>"`) and never feeds into the hybrid score.

---

## 6. EDA Highlights (`reports/eda/`)
- **Data Quality Audit:** `0` raw nulls across 891 rows; stripped invisible zero-width characters; parsed `"5.3k"`/`"1.2m"` enrollments; kept and disambiguated **3** repeated-title courses (`Developing Your Musicianship`, `Machine Learning`, `Marketing Digital`); flagged **70** non-English courses (`Spanish 46, Russian 16, Japanese/Chinese 4, Portuguese 4`).
- **Phase 1B Tag Quality Pass:** Extended taxonomy from `91` → **`154` skills** (`142` active) with **668 reviewed overrides** in `data/tag_overrides.csv`, lifting career-domain English average tags from **`2.277` → `3.605`** and eliminating generic-only career courses (`1` → `0`).
- **Statistical Drivers:**
  - Raw enrollment skewness `9.689` compresses to `-0.044` under `log1p`.
  - Rating vs. log-enrollment correlation is weak (`Pearson r = 0.0402`, `Spearman ρ = 0.0268`).
  - Only `19` Advanced courses and `12` Professional Certificates exist → motivates relative 3-stage sequencing.

---

## 7. Honest Limitations & Catalog Gaps
1. **Rule-Based Tags + Reviewed Overrides:** The raw Coursera CSV lacks descriptions and skill tags; both `enriched_description` and `skill_tags` were constructed offline via our 154-skill title taxonomy (with negative-keyword guards against non-IT security terms) and 668 reviewed overrides.
2. **Older Catalog Snapshot & Zero-Course Gaps:** `Docker`, `Cryptography`, `Privacy`, `PyTorch`, `Power BI`, `Terraform`, and `CI/CD` have **0 English courses** in this dataset; `Linux`, `Kubernetes`, `React`, `NLP`, `Computer Vision`, and `JavaScript` have thin coverage (`1–3` courses). The agent reports `catalog_gaps` honestly rather than returning unrelated courses.
3. **Heuristic Stage Assignment (Not a Prerequisite Graph):** Stage ordering (`Foundations → Core Skills → Career Capstone`) uses a heuristic prerequisite tier (derived from skill tags, intro/canonical course markers, and Coursera difficulty labels) plus same-organization series intro ordering—not a curated directed prerequisite DAG.
4. **Estimated Course Durations:** Raw data includes no hours/duration field; timelines use fixed estimates (`COURSE = 15h`, `SPECIALIZATION = 60h`, `PROFESSIONAL CERTIFICATE = 100h`) and are labeled as estimates everywhere.
5. **Language Default:** Recommendations default to `language == "English"` (`821` courses) unless `include_non_english` is toggled on.
6. **SQLite Ephemeral Storage on Free-Tier Hosts:** Saved roadmaps and chat sessions persist in SQLite (`data/app.db`, auto-created on startup). On free-tier PaaS containers with ephemeral filesystems (e.g., Render free tier), saved SQLite user data resets when the service redeploys; the UI also uses `localStorage` as an offline fallback.

---

## 8. Screenshots & UI Evolution ("The Trail")

The React + Vite + Tailwind v4 frontend uses `shadcn/ui` primitives, Zustand + TanStack Query, Framer Motion, Recharts, Lenis smooth scroll, and three original Bodymovin Lottie animations authored for this repository (`frontend/src/assets/lottie/{empty,building,success}.json`, **CC0 / Public Domain**).

### Before vs. After Redesign

| View | Before (`ui-v1-stable`) | After ("The Trail") |
| :--- | :---: | :---: |
| **Landing** | ![Before Landing](docs/screenshots/before_landing_1280.png) | ![After Landing](docs/screenshots/landing_light_1280.png) |
| **Career Roadmap** | ![Before Roadmap](docs/screenshots/before_roadmap_1280.png) | ![After Roadmap](docs/screenshots/results_light_1280.png) |

### Key Screens (Desktop & Mobile)

| Dark Mode Roadmap (1280px) | Explore — Discovery Shelves & Search (1280px) |
| :---: | :---: |
| ![Dark Mode Roadmap](docs/screenshots/results_dark_1280.png) | ![Explore Shelves](docs/screenshots/explore_shelves_light_1280.png) |

| For Judges — Data Insights (Recharts) | For Judges — Model Results (95% CIs) |
| :---: | :---: |
| ![Data Insights](docs/screenshots/eda_light_1280.png) | ![Model Results](docs/screenshots/transparency_light_1280.png) |

| Mobile Landing (375px) | Mobile Roadmap (375px) |
| :---: | :---: |
| ![Landing Mobile](docs/screenshots/landing_light_375.png) | ![Roadmap Mobile](docs/screenshots/results_light_375.png) |

---

## 9. Local Setup & Verification

```bash
# 1. Create virtual environment & install pinned Python dependencies
python -m venv venv
# Windows: .\venv\Scripts\activate  |  Linux/macOS: source venv/bin/activate
pip install -r requirements.txt

# 2. Run reproducible ML pipeline (clean -> roles -> EDA -> train -> evaluate)
python ml/run_pipeline.py

# 3. Run automated ML & Backend tests
pytest -v

# 4. Build frontend & serve single-URL app (FastAPI + React dist)
cd frontend && npm ci && npm run build && cd ..
uvicorn backend.main:app --host 0.0.0.0 --port 8000

# Optional: Frontend hot-reload dev mode (proxies /api and /reports to :8000)
# Terminal 1: uvicorn backend.main:app --reload
# Terminal 2: cd frontend && npm run dev
```

Additional judge documentation:
- [`docs/JUDGE_QA.md`](docs/JUDGE_QA.md) — 15 likely judge questions & honest answers
- [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) — 2-minute live walkthrough script
