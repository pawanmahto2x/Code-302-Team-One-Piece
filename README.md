# Code302 — MOOC Course Recommender & Career Path Agent

**Team One Piece (`TEAM15`)** | **Sector:** Education, Knowledge & Intelligence

Code302 pairs a custom-trained hybrid recommender (**TF-IDF + TruncatedSVD + SkillOverlap + Bayesian Quality + DifficultyFit + MMR**) with an interactive **Career Counselor Agent**, **SQLite** persistence (`data/app.db`), and a **React + Vite + Tailwind** dashboard.

> **Deployment Persistence Note:** Saved roadmaps and chat sessions are stored locally in SQLite (`data/app.db`, initialized automatically on startup). On free-tier hosting platforms with ephemeral filesystems (such as Render free tier or HF Spaces without persistent volumes), SQLite data resets whenever the container redeploys or restarts.

*(Full setup, architecture, evaluation tables, honest limitations, and 2-minute demo script will be finalized in Phase 5.)*
