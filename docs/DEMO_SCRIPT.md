# 2-Minute Live Demo Script — CareerPath Recommender

**Subline:** *Course roadmaps for your target role*  
Timed to the 5 judging criteria (total: **2:00**).

---

### 0:00 – 0:20 | Criterion 1: Problem Understanding & Responsive Inline Path Builder
- **Screen:** Landing view (`Roadmap` tab — two-column desktop split: Hero + *"Your learning path"* milestone illustration + *"Or try an example"* links on the left; wide inline path-builder form on the right; *"About this project"* accordion collapsed below).
- **Say:** *"Learners face severe choice overload across 891 MOOCs with no raw descriptions, compressed star ratings, and mixed career relevance. CareerPath Recommender maps a learner's existing skills against 15 target career profiles directly on the home screen, sequences 4–6 non-redundant courses across Foundations, Core Skills, and Career Capstone using an in-house trained ML engine, and flags catalog gaps honestly."*

### 0:20 – 0:45 | Criterion 2: Data Collection, Audit & EDA Insights
- **Screen:** Top bar **For judges → Data insights** (`Recharts` charts + `Data Cleaning & Quality Audit`).
- **Say:** *"In our data audit we found 0 raw nulls, stripped zero-width characters, parsed string enrollments like `5.3k`/`1.2m`, preserved 3 repeated-title courses across different orgs, and raised career-domain English coverage from 2.28 to 3.61 tags/course via 154 taxonomy skills and 668 reviewed overrides. Each EDA chart drove a modeling decision: 92.6% of ratings are >=4.5 so we use Bayesian smoothing; enrollment skew drops from 9.69 to -0.04 under log1p; and only 19 Advanced courses exist, motivating relative 3-stage sequencing."*

### 0:45 – 1:10 | Criterion 3: Feature Engineering, Evaluation & Interpretation
- **Screen:** Switch to **Model results** (`NDCG@5 Bar Chart with 95% CIs`, `Ablation Table`, `15-Role Roadmap Coverage`).
- **Say:** *"Our recommender pairs TF-IDF + 100-D TruncatedSVD with non-generic SkillOverlap, Bayesian quality, and DifficultyFit, plus MMR (λ=0.7) and K-Means(12) clustering. To avoid circular evaluation, headline relevance uses hand-written title keywords on a 12-query unseen test split with 1,000-bootstrap 95% CIs. Full Hybrid + MMR achieves 0.8749 NDCG@5—comparable to TF-IDF-Only (0.8908, overlapping CIs) while lifting difficulty match from 58.3% to 75.0%, raising SVD diversity to 0.1881, and running in ~5 ms."*

### 1:10 – 1:40 | Criterion 4A: Inline Form, Skill-Gap Mapping & Live Advisor Sheet
- **Screen:** Back to **Roadmap** → build from the inline form (pick role, toggle skills or search `144` catalog skills via `GET /api/skills`, optional goal focus, click **Build my path**) or click **SYIT Student → ML Engineer** to see the two-column sticky summary sidebar + learning path timeline (`>=1280px`).
- **Say:** *"Picking SYIT Student shows 15% readiness (`2/13 skills` tooltip), matched Python/Statistics vs. missing ML/DL skills, and a compact note flagging PyTorch and Docker as missing from this course snapshot. Courses are ordered across Foundations, Core Skills, and Career Capstone with expandable `Details` cards."*
- **Action:** Click **Ask the advisor** floating button → pick `"Beginner only"` → show the removable `Beginner only` filter chip and live learning-path update → click `"Why this course?"` inside expanded `Details` to inspect the deterministic hybrid score breakdown (`0.55×ContentSim + 0.20×SkillOverlap + 0.15×Quality + 0.10×DifficultyFit`).

### 1:40 – 2:00 | Criterion 4B & 5: Saved Paths Sheet, Discovery Shelves & Single-URL Stack
- **Screen:** Click **Save** (`POST /api/roadmaps`) → open **My saved paths** in the top bar (shows 5 most recent deduplicated paths with `Open`/`Delete`) → click **Explore** to show default **Popular with learners** / **Top rated** discovery shelves and `Ctrl+K` command search.
- **Say:** *"Popularity stays strictly a discovery shelf—our offline benchmark proved popularity-only scores 0.05 NDCG@5 vs. 0.87 for the hybrid. Saved plans persist in SQLite (`data/app.db`, with `localStorage` fallback), and FastAPI serves both the REST API and React + Tailwind frontend from a single URL. Happy to answer questions!"*
