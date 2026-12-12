# 2-Minute Live Demo Script — Code302 (Team One Piece / TEAM15)

Timed to the 5 judging criteria (total: **2:00**).

---

### 0:00 – 0:20 | Criterion 1: Problem Understanding
- **Screen:** Landing view (`Career Roadmap` tab — *"The Problem"* + *"How it works"* strip).
- **Say:** *"Learners face severe choice overload across 891 MOOCs with no native descriptions, compressed ratings, and mixed career relevance. Code302 maps a learner's existing skills against 15 target career profiles, sequences 4–6 non-redundant courses into a 3-stage upskilling roadmap using an in-house trained ML engine, and flags catalog gaps honestly."*

### 0:20 – 0:45 | Criterion 2: Data Collection, Audit & EDA Insights
- **Screen:** Click **EDA** tab (`Data Quality Audit`, `Insights`, and `Charts`).
- **Say:** *"In our data audit we found 0 raw nulls, stripped zero-width characters, parsed string enrollments like `5.3k`/`1.2m`, preserved 3 repeated-title courses across different orgs, and resolved sparse tags—raising career-domain English coverage from 2.28 to 3.61 tags/course via 154 taxonomy skills and 668 reviewed overrides. Each EDA chart drove a modeling decision: 92.6% of ratings are >=4.5 so we use Bayesian smoothing; enrollment skew drops from 9.69 to -0.04 under log1p; and only 19 Advanced courses exist, which directly motivated relative 3-stage sequencing."*

### 0:45 – 1:10 | Criterion 3: Feature Engineering, Evaluation & Interpretation
- **Screen:** Click **ML Transparency** tab (`Ablation Table`, `Hard Paraphrased Subset`, `15-Role Coverage`).
- **Say:** *"Our recommender combines TF-IDF + 100-D TruncatedSVD with SkillOverlap (excluding 10 generic filler tags), Bayesian quality, and DifficultyFit, plus MMR (λ=0.7) and K-Means(12) clustering. To avoid circular evaluation, our headline metric uses hand-written title keywords on a 12-query unseen test split with 1,000-bootstrap 95% CIs. Full Hybrid + MMR achieves 0.8749 NDCG@5—comparable to TF-IDF-Only (0.8908, overlapping CIs) while lifting difficulty match from 60% to 75%, raising SVD diversity to 0.1921, and running in ~5 ms."*

### 1:10 – 1:40 | Criterion 4A: Career Roadmap & Live Agent Refinement
- **Screen:** Click **Career Roadmap** tab → click **SYIT Student → ML Engineer** persona.
- **Say:** *"Picking the SYIT Student persona computes a 15.4% readiness score, highlights matched Python/Statistics vs. missing ML/DL skills, and explicitly flags PyTorch and Docker as 0-course catalog gaps. The sequencer orders Tier-0 prerequisites before TensorFlow capstones, marks any fallback course below threshold with a `weak match` tag, and labels timelines as estimates."*
- **Action:** In the **Career Counselor Agent** chat, click/type `"Beginner only"` → watch active filter chip `Beginner only` appear and roadmap update live → click `"Why this course?"` to show the exact `0.55×ContentSim + 0.20×SkillOverlap + 0.15×Quality + 0.10×DifficultyFit` breakdown with zero LLM API key.

### 1:40 – 2:00 | Criterion 4B & 5: SQLite Persistence & Single-URL Architecture
- **Screen:** Click **Save** (`POST /api/roadmaps`) → point to **Saved Roadmaps (SQLite)** list + **MD / JSON** export → optionally toggle **Explore Courses**.
- **Say:** *"Clicking Save persists the roadmap and chat sessions into SQLite (`data/app.db`, with `localStorage` offline fallback), alongside Markdown/JSON export. The FastAPI backend serves both the REST API and the built React + Tailwind frontend from a single URL. Thank you—happy to take questions!"*
