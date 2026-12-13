# Judge Q&A — CareerPath Recommender

*Course roadmaps for your target role* — 15 concise, evidence-backed answers to likely technical questions.

---

### 1. Why use TF-IDF + TruncatedSVD instead of an LLM or large embedding API for ranking?
An LLM or external embedding API adds latency, cost, external network dependencies, and non-determinism. Our in-house `TfidfVectorizer(max_features=5000)` + `TruncatedSVD(n_components=100, random_state=42)` + `KMeans(12)` pipeline runs locally with zero external API keys, reproduces deterministically, and serves hybrid + MMR recommendations in **~5 ms** (`p50 = 4.9–5.2 ms`, `p95 = 6.3–6.7 ms`), well under the `150 ms` target.

### 2. Why compute a Bayesian rating instead of sorting by raw course rating or enrollment?
In our EDA, **92.59%** of courses are rated `>= 4.5` (mean `4.6773`, std `0.1622`) while raw enrollments range from `1,500` to `3,200,000` (skewness `9.689`). Raw ratings treat a `4.9★` course with 1,700 learners identically to one with 270,000 learners, while raw enrollment drowns out specialized courses. Bayesian smoothing (`m = 17,500`, 25th-percentile enrollment; `C = 4.6773`) pulls low-sample extremes toward the global mean. Because ratings are tightly compressed, `BayesianNorm` acts as a clean quality tie-breaker (~0.02 spread across top-5 results).

### 3. How were the hybrid weights (`0.55 / 0.20 / 0.15 / 0.10`) chosen and validated?
We kept the PRD specification `(0.55 ContentSim, 0.20 SkillOverlap, 0.15 BayesianNorm, 0.10 DifficultyFit)` as the production default and ran a controlled experiment splitting 24 benchmark queries deterministically (`seed=42`) into **12 tuning** and **12 unseen test** queries. Tuning selected `(0.65, 0.20, 0.10, 0.05)` on tuning queries (`0.8659` unseen test NDCG@5), whereas PRD weights achieved `0.8749` (95% CI `[0.78, 0.95]`) with a higher difficulty-match rate (`71.7%` vs `68.3%`), confirming the PRD weights generalize well out-of-sample.

### 4. How did you avoid circular evaluation?
We never evaluate recommendations against `skill_tags` as our headline metric because `SkillOverlap` uses `skill_tags` at inference time. Instead, our headline relevance ground truth is a **hand-written title keyword list** per query matched strictly against `course_title`. Tag-based role-skill coverage (`>=2 required skills`) is retained separately and explicitly labeled as a **saturated sanity check** (`1.0000` across content rankers) or **completeness check (tag-based, circular)** for the 15-role roadmap audit.

### 5. Why does TF-IDF-Only tie or slightly edge out Hybrid on Title-Keyword NDCG@5 (`0.8908` vs `0.8749`)?
Two honest reasons: (1) benchmark queries often contain exact words from course titles, giving raw 5,000-term TF-IDF a lexical advantage over 100-D SVD compression (`61.7%` explained variance), and (2) the hybrid intentionally allocates `0.25` weight to `BayesianNorm` (`0.15`) and `DifficultyFit` (`0.10`). As a result, Hybrid + MMR achieves a much higher difficulty-match rate (**75.0%** vs **60.0%** for TF-IDF-Only) and higher mean Bayesian rating while remaining comparable on relevance (overlapping 95% CIs).

### 6. What does TruncatedSVD(100) add at an 891-course catalog size?
At 891 courses, SVD adds **no measurable accuracy gain** over raw TF-IDF—their 95% confidence intervals overlap on both the 12-query unseen test set and the 6-query hard paraphrased subset. SVD's practical value here is **compactness** (`891 × 100` vs `891 × 5000`), **K-Means clustering** (`k=12`, cosine silhouette `0.3046`), and **fast ~5 ms vectorized cosine / MMR computation**.

### 7. How do you prevent redundant or near-duplicate courses in a roadmap?
Two layers work together: (1) optional **MMR (`lambda=0.7`)** in `ml/inference.py` raises SVD-space intra-list diversity from `0.1671` to `0.1921` with identical unseen test NDCG@5 (`0.8749`), and (2) `backend/agent.py` enforces normalized base-title deduplication, an SVD pairwise cosine similarity cap (`<= 0.85`), and a fresh-cluster preference so every 15-role roadmap spans **at least 2 distinct K-Means clusters**.

### 8. Why use relative 3-stage sequencing instead of strict Beginner/Intermediate/Advanced buckets?
EDA showed only **19 Advanced courses (2.1%)** and **12 Professional Certificates (1.3%)** out of 891 rows, while **487 (54.7%)** are Beginner. Strict difficulty buckets would leave Stage 3 (`Career Capstone`) empty for most roles. Sorting selected courses by `(difficulty_score, prerequisite_tier, cert_rank, -match_score)` and splitting relatively ensures `Stage 1 <= Stage 3` difficulty, puts Tier-0 prerequisites (Python, Excel, SQL, intro data science) first, and attaches an explicit explanatory `stage_note` whenever courses are promoted.

### 9. How were skill tags created when the raw dataset had no descriptions or tags?
We built a deterministic **154-skill word-boundary regex taxonomy** matched strictly on `course_title` (never organization names like "Urbana-Champaign"), then manually reviewed all **697 English career-domain courses** and authored **668 overrides** in `data/tag_overrides.csv` (`add_tags`, `remove_tags`). This raised career-domain English average tags from `2.277` to `3.605` and reduced generic-only career courses from `1` to `0`. Ten generic filler tags (`Critical Thinking`, `Problem Solving`, etc.) are excluded from `SkillOverlap` and skill-gap matching.

### 10. What happens when a learner targets a role with 0-course catalog gaps (e.g., Docker, Cryptography, Privacy)?
`data/career_roles.json` dynamically tracks `skill_course_counts` and `catalog_gaps`. When a role requires `Docker`, `Cryptography`, `Privacy`, `PyTorch`, `Power BI`, `Terraform`, or `CI/CD`, the skill-gap card labels them `"not in catalog"` and displays a plain-language notice instead of padding the roadmap with unrelated courses.

### 11. How does the Career Counselor chat agent work without an LLM API key?
`backend/agent.py` implements deterministic rule-based intent parsing (`reset_filters`, `change_role`, `exclude_skill`, `beginner_only`, `filter_organization`, `include_non_english`, `why_course`). Each message updates structured `AgentConstraints` (including optional `goal_text`), re-queries the trained ML + sequencer engine live via the floating **Career Path Advisor** sheet, explains match-score breakdowns (`0.55×ContentSim + 0.20×SkillOverlap + 0.15×Quality + 0.10×DifficultyFit`), and logs every turn to SQLite `chat_sessions`.

### 12. Why use SQLite (`data/app.db`) plus `localStorage`, and what happens on free-tier redeploys?
SQLite (`stdlib sqlite3`) gives zero-config relational persistence across three tables (`courses`, `saved_roadmaps`, `chat_sessions`) via `POST/GET /api/roadmaps` and `DELETE /api/roadmaps/{id}`, surfaced in the top-bar **My saved paths** sheet (5 most recent paths deduplicated by role + profile). Because free-tier PaaS containers (such as Render free tier) use ephemeral filesystems, `data/app.db` re-seeds `courses` from CSV on restart while `saved_roadmaps` and `chat_sessions` reset on redeploy; `localStorage` acts as an automatic browser fallback.

### 12b. Why keep popularity ("Popular with learners") as a separate discovery shelf?
In offline testing, the popularity-only baseline (`BayesianNorm`) scored **0.0546 NDCG@5** compared to **0.8749** for the hybrid recommender—highly enrolled courses drown out specialized career topics. `GET /api/popular` powers browse shelves on Landing, Explore (pre-search), and Results (`Popular in <role domain>`) while keeping popularity completely separate from the hybrid recommender's ranking score, and `GET /api/skills` exposes the 144 non-generic catalog skills for inline searchable profile building.

### 13. How are course completion timelines estimated?
Because `coursea_data.csv` contains no duration or hours-per-week field, we use transparent fixed assumptions (`COURSE = 15h`, `SPECIALIZATION = 60h`, `PROFESSIONAL CERTIFICATE = 100h`), divide by the learner's `weekly_hours`, and label every hour/week badge in the UI and API as an **estimate**.

### 14. What are the main honest limitations of this system?
(1) Tags and descriptions are rule-based + reviewed overrides rather than official Coursera syllabi; (2) the 891-course snapshot is older with 0 courses for modern stack skills like Docker, PyTorch, Cryptography, Privacy, Power BI, Terraform, CI/CD and thin coverage (1–2 courses) for Kubernetes, Linux, React, and NLP; (3) 70 non-English courses are excluded by default; (4) timelines are heuristic estimates; and (5) free-tier SQLite storage is ephemeral across redeploys.

### 15. What would you build next with more time or production data?
(1) Ingest real course syllabi and module hours; (2) add sentence-transformer bi-encoder embeddings alongside BM25/TF-IDF for richer paraphrase retrieval; (3) store persistent roadmaps in managed Postgres with user accounts; (4) collect click/completion feedback to learn personalized re-ranking weights; and (5) fill documented catalog gaps by indexing multi-platform MOOC catalogs.
