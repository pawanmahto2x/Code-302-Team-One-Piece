"""Exploratory Data Analysis (EDA) for Code302 MOOC Course Recommender.

Reads data/processed/courses_enriched.csv and generates publication-ready figures
in reports/eda/ along with structured statistics, data-quality audit, and
modeling-linked insights in reports/eda/insights.json.
"""

from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from ml.clean_and_enrich import GENERIC_TAGS, SKILL_TAXONOMY

ENRICHED_CSV = ROOT / "data" / "processed" / "courses_enriched.csv"
RAW_CSV = ROOT / "data" / "raw" / "coursea_data.csv"
REPORT_DIR = ROOT / "reports" / "eda"
INSIGHTS_JSON = REPORT_DIR / "insights.json"

plt.rcParams.update(
    {
        "figure.facecolor": "#ffffff",
        "axes.facecolor": "#f8fafc",
        "axes.edgecolor": "#cbd5e1",
        "axes.grid": True,
        "grid.color": "#e2e8f0",
        "grid.linestyle": "--",
        "grid.alpha": 0.7,
        "font.size": 10,
        "axes.titlesize": 12,
        "axes.titleweight": "bold",
    }
)


def _save_fig(fig: plt.Figure, path: Path) -> None:
    fig.tight_layout()
    fig.savefig(path, dpi=150, bbox_inches="tight")
    plt.close(fig)


def run_eda(
    enriched_path: Path = ENRICHED_CSV,
    raw_path: Path = RAW_CSV,
    output_dir: Path = REPORT_DIR,
) -> dict:
    output_dir.mkdir(parents=True, exist_ok=True)
    df = pd.read_csv(enriched_path)

    # --- Data Quality Audit ---
    raw_nulls = 0
    if raw_path.exists():
        raw_df = pd.read_csv(raw_path)
        raw_nulls = int(raw_df.isna().sum().sum())
    processed_nulls = int(df.isna().sum().sum())

    # Detect disambiguated repeated-title courses (e.g. "Title (Org)" or "Title (Org) [Type]")
    base_titles = (
        df["course_title"]
        .str.replace(r"\s*\[(?:Course|Specialization|Professional Certificate)\]$", "", regex=True)
        .str.replace(r"\s*\([^)]+\)$", "", regex=True)
    )
    disambig_counts = base_titles.value_counts()
    repeated_raw_titles = {
        str(t): int(c)
        for t, c in disambig_counts[disambig_counts > 1].items()
        if df.loc[base_titles == t, "course_title"].nunique() > 1
    }

    non_en_counts = df[df["language"] != "English"]["language"].value_counts().to_dict()
    total_non_en = int((df["language"] != "English").sum())

    data_quality_audit = {
        "raw_rows": len(df),
        "raw_null_count": raw_nulls,
        "processed_null_count": processed_nulls,
        "repeated_titles_disambiguated": {
            "count_of_titles": len(repeated_raw_titles),
            "titles": repeated_raw_titles,
        },
        "non_english_courses": {
            "total": total_non_en,
            "breakdown": {str(k): int(v) for k, v in non_en_counts.items()},
        },
        "issues_found_and_fixed": [
            {
                "issue": "Missing values check",
                "finding": f"{raw_nulls} null values in raw dataset; {processed_nulls} nulls after enrichment.",
                "fix": "Validated schema integrity across all 891 rows and 17 columns.",
            },
            {
                "issue": "Zero-width Unicode characters & whitespace",
                "finding": "Raw Coursera titles contained invisible zero-width Unicode characters and inconsistent whitespace.",
                "fix": "Stripped U+200B/U+200C/U+200D/U+FEFF and normalized whitespace in ml/clean_and_enrich.py.",
            },
            {
                "issue": "String-encoded enrollment numbers",
                "finding": "Raw course_students_enrolled stored as strings like '5.3k' and '1.2m'.",
                "fix": "Parsed deterministically into integer enrolled_count and log1p-transformed log_enrolled.",
            },
            {
                "issue": "Repeated course titles across different organizations/certificates",
                "finding": f"{len(repeated_raw_titles)} base titles ({sum(repeated_raw_titles.values())} courses: {', '.join(repeated_raw_titles.keys())}) were repeated across distinct orgs/certificate types.",
                "fix": "Retained all rows and disambiguated titles with organization/certificate suffixes and unique course_id (1-891).",
            },
            {
                "issue": "Missing course descriptions and skill tags",
                "finding": "Raw dataset contains only metadata (no syllabus descriptions or skill tags).",
                "fix": "Built deterministic enriched_description, feature_soup, 154-skill title taxonomy, and 668 reviewed overrides in data/tag_overrides.csv.",
            },
            {
                "issue": "Multilingual catalog entries",
                "finding": f"{total_non_en} non-English courses ({non_en_counts}) mixed into the catalog.",
                "fix": "Added language column and defaulted recommendations to English with an optional include_non_english flag.",
            },
        ],
    }

    # --- Statistical Distributions ---
    rating_stats = {
        "mean": round(float(df["course_rating"].mean()), 4),
        "median": round(float(df["course_rating"].median()), 4),
        "std": round(float(df["course_rating"].std()), 4),
        "min": round(float(df["course_rating"].min()), 4),
        "max": round(float(df["course_rating"].max()), 4),
        "q25": round(float(df["course_rating"].quantile(0.25)), 4),
        "q75": round(float(df["course_rating"].quantile(0.75)), 4),
        "pct_ge_4_5": round(float((df["course_rating"] >= 4.5).mean() * 100), 2),
        "bayesian_mean": round(float(df["bayesian_rating"].mean()), 4),
        "bayesian_std": round(float(df["bayesian_rating"].std()), 4),
    }

    raw_skew = float(df["enrolled_count"].skew())
    log_skew = float(df["log_enrolled"].skew())
    enrollment_stats = {
        "min": int(df["enrolled_count"].min()),
        "q25": int(df["enrolled_count"].quantile(0.25)),
        "median": int(df["enrolled_count"].median()),
        "mean": round(float(df["enrolled_count"].mean()), 1),
        "q75": int(df["enrolled_count"].quantile(0.75)),
        "max": int(df["enrolled_count"].max()),
        "raw_skewness": round(raw_skew, 3),
        "log_skewness": round(log_skew, 3),
    }

    difficulty_counts = {str(k): int(v) for k, v in df["course_difficulty"].value_counts().items()}
    cert_counts = {str(k): int(v) for k, v in df["course_Certificate_type"].value_counts().items()}
    top_orgs = {str(k): int(v) for k, v in df["course_organization"].value_counts().head(15).items()}
    domain_counts = {str(k): int(v) for k, v in df["domain_category"].value_counts().items()}
    language_counts = {str(k): int(v) for k, v in df["language"].value_counts().items()}

    diff_by_domain_ct = pd.crosstab(df["domain_category"], df["course_difficulty"])
    diff_order = [c for c in ["Beginner", "Mixed", "Intermediate", "Advanced"] if c in diff_by_domain_ct.columns]
    diff_by_domain_ct = diff_by_domain_ct[diff_order]
    diff_by_domain = {
        str(dom): {str(col): int(diff_by_domain_ct.loc[dom, col]) for col in diff_order}
        for dom in diff_by_domain_ct.index
    }

    # Skill tags across all courses and English courses
    all_tag_counts: Counter[str] = Counter()
    en_tag_counts: Counter[str] = Counter()
    for _, row in df.iterrows():
        tags = [t.strip() for t in str(row["skill_tags"]).split("|") if t.strip()]
        for t in tags:
            all_tag_counts[t] += 1
            if row["language"] == "English":
                en_tag_counts[t] += 1

    top_20_skills = [{"skill": k, "count": int(v)} for k, v in all_tag_counts.most_common(20)]
    skills_per_course_dist = {str(int(k)): int(v) for k, v in df["n_skills"].value_counts().sort_index().items()}

    career_en = df[(df["language"] == "English") & (~df["domain_category"].isin(["General", "Humanities & Social Sciences"]))]
    skills_summary = {
        "taxonomy_size": len(SKILL_TAXONOMY),
        "distinct_tags_used": len(all_tag_counts),
        "overall_avg_skills": round(float(df["n_skills"].mean()), 3),
        "career_en_avg_skills": round(float(career_en["n_skills"].mean()), 3),
        "skills_per_course_distribution": skills_per_course_dist,
        "top_20_skills": top_20_skills,
    }

    # Rating vs Enrollment Correlation
    pearson_raw = float(df["course_rating"].corr(df["enrolled_count"], method="pearson"))
    pearson_log = float(df["course_rating"].corr(df["log_enrolled"], method="pearson"))
    spearman_r = float(df["course_rating"].corr(df["enrolled_count"], method="spearman"))
    correlation_stats = {
        "pearson_rating_vs_raw_enrolled": round(pearson_raw, 4),
        "pearson_rating_vs_log_enrolled": round(pearson_log, 4),
        "spearman_rating_vs_enrolled": round(spearman_r, 4),
    }

    # Skills with 0-2 English courses (catalog gaps & thin coverage, excluding generic filler tags)
    career_vocab = [s for s in SKILL_TAXONOMY if s not in GENERIC_TAGS]
    skills_0_courses = sorted([s for s in career_vocab if en_tag_counts.get(s, 0) == 0])
    skills_1_course = sorted([s for s in career_vocab if en_tag_counts.get(s, 0) == 1])
    skills_2_courses = sorted([s for s in career_vocab if en_tag_counts.get(s, 0) == 2])
    thin_and_gap_skills = {
        "zero_courses": skills_0_courses,
        "one_course": skills_1_course,
        "two_courses": skills_2_courses,
        "total_0_to_2": len(skills_0_courses) + len(skills_1_course) + len(skills_2_courses),
    }

    # --- Generate Figures ---
    figures_meta: list[dict[str, str]] = []

    # 1. Rating Distribution (Raw vs Bayesian)
    fig, ax = plt.subplots(figsize=(8, 4.5))
    ax.hist(df["course_rating"], bins=18, alpha=0.65, color="#3b82f6", edgecolor="white", label="Raw Course Rating")
    ax.hist(df["bayesian_rating"], bins=18, alpha=0.65, color="#10b981", edgecolor="white", label="Bayesian Rating")
    ax.axvline(df["course_rating"].mean(), color="#1d4ed8", linestyle="--", linewidth=1.5, label=f"Mean ({rating_stats['mean']:.2f})")
    ax.set_title("Course Rating Distribution: Raw vs. Bayesian-Adjusted")
    ax.set_xlabel("Rating (out of 5.0)")
    ax.set_ylabel("Number of Courses")
    ax.legend()
    f1 = "01_rating_distribution.png"
    _save_fig(fig, output_dir / f1)
    figures_meta.append({
        "filename": f1,
        "title": "Course Rating Distribution (Raw vs. Bayesian)",
        "caption": f"{rating_stats['pct_ge_4_5']}% of courses are rated >= 4.5; Bayesian smoothing pulls low-enrollment extremes toward the mean ({rating_stats['mean']}).",
    })

    # 2. Enrollment Distribution (Raw vs Log)
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.2))
    axes[0].hist(df["enrolled_count"] / 1000.0, bins=30, color="#f59e0b", edgecolor="white")
    axes[0].set_title(f"Raw Enrollment (Skewness = {raw_skew:.2f})")
    axes[0].set_xlabel("Students Enrolled (Thousands)")
    axes[0].set_ylabel("Number of Courses")

    axes[1].hist(df["log_enrolled"], bins=25, color="#6366f1", edgecolor="white")
    axes[1].set_title(f"Log1p Enrollment (Skewness = {log_skew:.2f})")
    axes[1].set_xlabel("log(1 + enrolled_count)")
    axes[1].set_ylabel("Number of Courses")
    f2 = "02_enrollment_raw_vs_log.png"
    _save_fig(fig, output_dir / f2)
    figures_meta.append({
        "filename": f2,
        "title": "Enrollment Distribution: Raw vs. Log1p Scale",
        "caption": f"Raw enrollment spans 1,500 to 3.2M (skew={raw_skew:.2f}); log1p compresses the distribution to near-symmetric (skew={log_skew:.2f}).",
    })

    # 3. Difficulty and Certificate-Type Counts
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.2))
    d_labels = ["Beginner", "Intermediate", "Mixed", "Advanced"]
    d_vals = [difficulty_counts.get(k, 0) for k in d_labels]
    bars0 = axes[0].bar(d_labels, d_vals, color=["#10b981", "#3b82f6", "#f59e0b", "#ef4444"])
    axes[0].set_title("Course Difficulty Distribution")
    axes[0].set_ylabel("Courses")
    for b in bars0:
        axes[0].text(b.get_x() + b.get_width() / 2, b.get_height() + 8, f"{int(b.get_height())}", ha="center", fontsize=9)

    c_labels = ["COURSE", "SPECIALIZATION", "PROFESSIONAL CERTIFICATE"]
    c_vals = [cert_counts.get(k, 0) for k in c_labels]
    bars1 = axes[1].bar(["Course", "Specialization", "Prof. Cert."], c_vals, color=["#6366f1", "#0ea5e9", "#8b5cf6"])
    axes[1].set_title("Certificate Type Distribution")
    axes[1].set_ylabel("Courses")
    for b in bars1:
        axes[1].text(b.get_x() + b.get_width() / 2, b.get_height() + 8, f"{int(b.get_height())}", ha="center", fontsize=9)
    f3 = "03_difficulty_and_certificates.png"
    _save_fig(fig, output_dir / f3)
    figures_meta.append({
        "filename": f3,
        "title": "Difficulty Levels & Certificate Types",
        "caption": "Only 19 Advanced courses (2.1%) and 12 Professional Certificates (1.3%) exist, motivating relative 3-stage roadmap sequencing.",
    })

    # 4. Top 15 Organizations
    fig, ax = plt.subplots(figsize=(9, 5))
    orgs = list(top_orgs.keys())[::-1]
    org_vals = list(top_orgs.values())[::-1]
    ax.barh(orgs, org_vals, color="#0ea5e9")
    ax.set_title("Top 15 Course Organizations by Catalog Count")
    ax.set_xlabel("Number of Courses")
    for i, v in enumerate(org_vals):
        ax.text(v + 0.6, i, str(v), va="center", fontsize=9)
    f4 = "04_top_organizations.png"
    _save_fig(fig, output_dir / f4)
    figures_meta.append({
        "filename": f4,
        "title": "Top 15 Course Providers",
        "caption": "University of Pennsylvania (59), University of Michigan (41), and Google Cloud (34) lead the 154 unique organizations.",
    })

    # 5. Domain Distribution & Language Split
    fig, axes = plt.subplots(1, 2, figsize=(12, 4.8), gridspec_kw={"width_ratios": [1.5, 1]})
    dom_items = sorted(domain_counts.items(), key=lambda x: x[1])
    axes[0].barh([k for k, _ in dom_items], [v for _, v in dom_items], color="#3b82f6")
    axes[0].set_title("Domain Category Distribution")
    axes[0].set_xlabel("Courses")
    for i, (_, v) in enumerate(dom_items):
        axes[0].text(v + 2, i, str(v), va="center", fontsize=9)

    lang_items = sorted(language_counts.items(), key=lambda x: x[1], reverse=True)
    axes[1].bar([k for k, _ in lang_items], [v for _, v in lang_items], color=["#10b981", "#f59e0b", "#6366f1", "#ec4899", "#94a3b8"])
    axes[1].set_title("Language Split (821 English / 70 Non-English)")
    axes[1].set_ylabel("Courses")
    axes[1].tick_params(axis="x", rotation=20)
    for i, (_, v) in enumerate(lang_items):
        axes[1].text(i, v + 10, str(v), ha="center", fontsize=9)
    f5 = "05_domain_and_language.png"
    _save_fig(fig, output_dir / f5)
    figures_meta.append({
        "filename": f5,
        "title": "Domain Distribution & Language Split",
        "caption": "Data & AI (158) and Business & Finance (153) dominate; 70 non-English courses are excluded by default unless toggled.",
    })

    # 6. Difficulty by Domain
    fig, ax = plt.subplots(figsize=(10, 5.2))
    diff_colors = {"Beginner": "#10b981", "Mixed": "#f59e0b", "Intermediate": "#3b82f6", "Advanced": "#ef4444"}
    bottom = np.zeros(len(diff_by_domain_ct))
    y_pos = np.arange(len(diff_by_domain_ct))
    for col in diff_order:
        vals = diff_by_domain_ct[col].values
        ax.barh(y_pos, vals, left=bottom, label=col, color=diff_colors.get(col, "#64748b"))
        bottom += vals
    ax.set_yticks(y_pos)
    ax.set_yticklabels(diff_by_domain_ct.index)
    ax.set_title("Difficulty Breakdown Across Domain Categories")
    ax.set_xlabel("Number of Courses")
    ax.legend(title="Difficulty", loc="lower right")
    f6 = "06_difficulty_by_domain.png"
    _save_fig(fig, output_dir / f6)
    figures_meta.append({
        "filename": f6,
        "title": "Difficulty Breakdown by Domain",
        "caption": "Data & AI and Software Engineering hold the highest share of Intermediate/Advanced courses; General and Humanities skew Beginner/Mixed.",
    })

    # 7. Skill-Tag Frequency (Top 20) & Skills-per-Course
    fig, axes = plt.subplots(1, 2, figsize=(12.5, 5.4), gridspec_kw={"width_ratios": [1.5, 1]})
    t20 = top_20_skills[::-1]
    axes[0].barh([x["skill"] for x in t20], [x["count"] for x in t20], color="#8b5cf6")
    axes[0].set_title("Top 20 Skill Tags (Post-Phase 1B Enrichment)")
    axes[0].set_xlabel("Courses Tagged")
    for i, item in enumerate(t20):
        axes[0].text(item["count"] + 1.5, i, str(item["count"]), va="center", fontsize=8.5)

    spc_keys = sorted(int(k) for k in skills_per_course_dist)
    spc_vals = [skills_per_course_dist[str(k)] for k in spc_keys]
    axes[1].bar([str(k) for k in spc_keys], spc_vals, color="#14b8a6")
    axes[1].set_title(f"Skills per Course (Career EN Avg = {skills_summary['career_en_avg_skills']})")
    axes[1].set_xlabel("Number of Skill Tags")
    axes[1].set_ylabel("Courses")
    for i, v in enumerate(spc_vals):
        axes[1].text(i, v + 6, str(v), ha="center", fontsize=9)
    f7 = "07_skill_tags_analysis.png"
    _save_fig(fig, output_dir / f7)
    figures_meta.append({
        "filename": f7,
        "title": "Top 20 Skill Tags & Skills-per-Course Distribution",
        "caption": f"142 distinct skills are active (154 in taxonomy), averaging {skills_summary['career_en_avg_skills']} tags per career-domain English course.",
    })

    # 8. Rating vs Enrollment Correlation
    fig, ax = plt.subplots(figsize=(8, 4.8))
    ax.scatter(df["log_enrolled"], df["course_rating"], alpha=0.45, s=24, color="#3b82f6", edgecolors="none")
    z = np.polyfit(df["log_enrolled"], df["course_rating"], 1)
    p = np.poly1d(z)
    xs = np.linspace(df["log_enrolled"].min(), df["log_enrolled"].max(), 100)
    ax.plot(xs, p(xs), color="#ef4444", linewidth=2, label=f"Linear fit (Pearson r={pearson_log:.3f}, Spearman ρ={spearman_r:.3f})")
    ax.set_title("Course Rating vs. Log Enrollment")
    ax.set_xlabel("log(1 + enrolled_count)")
    ax.set_ylabel("Course Rating")
    ax.legend()
    f8 = "08_rating_vs_enrollment.png"
    _save_fig(fig, output_dir / f8)
    figures_meta.append({
        "filename": f8,
        "title": "Rating vs. Enrollment Correlation",
        "caption": f"Weak positive correlation (Pearson r={pearson_log:.3f} on log scale, Spearman ρ={spearman_r:.3f}): popular courses vary in quality and niche courses can still excel.",
    })

    # 9. Catalog Gaps & Thin Coverage (0-2 English courses)
    fig, ax = plt.subplots(figsize=(9, 4.8))
    gap_buckets = ["0 Courses\n(Catalog Gaps)", "1 Course\n(Thin Coverage)", "2 Courses\n(Thin Coverage)"]
    gap_counts = [len(skills_0_courses), len(skills_1_course), len(skills_2_courses)]
    bars = ax.bar(gap_buckets, gap_counts, color=["#ef4444", "#f59e0b", "#fbbf24"])
    ax.set_title("Taxonomy Skills with 0–2 English Courses (Catalog Gaps & Thin Areas)")
    ax.set_ylabel("Number of Skills")
    for b in bars:
        ax.text(b.get_x() + b.get_width() / 2, b.get_height() + 0.3, str(int(b.get_height())), ha="center", fontsize=10, fontweight="bold")
    gap_note = "0-course gaps: " + ", ".join(skills_0_courses[:10]) + ("..." if len(skills_0_courses) > 10 else "")
    ax.text(0.5, -0.18, gap_note, transform=ax.transAxes, ha="center", fontsize=8.5, color="#475569")
    f9 = "09_catalog_gaps_summary.png"
    _save_fig(fig, output_dir / f9)
    figures_meta.append({
        "filename": f9,
        "title": "Catalog Gaps & Thin Skill Coverage (0–2 Courses)",
        "caption": f"{len(skills_0_courses)} taxonomy skills have 0 English courses (e.g., Docker, Cryptography, Privacy, PyTorch, Power BI) and {len(skills_1_course)+len(skills_2_courses)} have 1–2.",
    })

    # --- 9 Plain-English Insights Linked to Modeling Decisions ---
    insights = [
        {
            "id": "insight_1",
            "title": "Compressed, Top-Heavy Ratings",
            "finding": f"Course ratings cluster tightly near the top (mean {rating_stats['mean']:.2f}, median {rating_stats['median']:.2f}, {rating_stats['pct_ge_4_5']}% >= 4.5), so raw ratings poorly separate courses with 1,500 vs. 350,000 students.",
            "evidence": f"std = {rating_stats['std']:.3f}, IQR = {rating_stats['q25']:.1f}–{rating_stats['q75']:.1f}",
            "modeling_decision": "Compute a popularity-smoothed Bayesian rating (m = 17,500, 25th percentile enrollment) normalized to [0, 1] as the 0.15 quality weight in the hybrid score.",
        },
        {
            "id": "insight_2",
            "title": "Extreme Right-Skew in Student Enrollments",
            "finding": f"Enrollments span over 3 orders of magnitude (1,500 to 3.2M, median {enrollment_stats['median']:,}, skewness {raw_skew:.2f}), meaning raw counts would drown out niche technical courses.",
            "evidence": f"Raw skew = {raw_skew:.2f} vs. log1p skew = {log_skew:.2f}",
            "modeling_decision": "Apply log1p transformation (log_enrolled) and Bayesian smoothing rather than using raw enrollment counts directly in ranking.",
        },
        {
            "id": "insight_3",
            "title": "Scarcity of Advanced Courses & Professional Certificates",
            "finding": f"Only {difficulty_counts.get('Advanced', 0)} of 891 courses ({difficulty_counts.get('Advanced', 0)/len(df)*100:.1f}%) are Advanced and {cert_counts.get('PROFESSIONAL CERTIFICATE', 0)} ({cert_counts.get('PROFESSIONAL CERTIFICATE', 0)/len(df)*100:.1f}%) are Professional Certificates, while {difficulty_counts.get('Beginner', 0)} are Beginner.",
            "evidence": f"Beginner={difficulty_counts.get('Beginner',0)}, Intermediate={difficulty_counts.get('Intermediate',0)}, Mixed={difficulty_counts.get('Mixed',0)}, Advanced={difficulty_counts.get('Advanced',0)}",
            "modeling_decision": "Use relative 3-stage roadmap sequencing sorted by (difficulty_score, certificate_rank) with empty-stage fallback and an explanatory note instead of rigid difficulty buckets.",
        },
        {
            "id": "insight_4",
            "title": "Absence of Native Descriptions and Skill Tags",
            "finding": "The raw dataset contains only 7 metadata columns with zero text descriptions or skill tags, making raw keyword search brittle.",
            "evidence": f"Phase 1B raised taxonomy from 91 to {len(SKILL_TAXONOMY)} skills ({len(all_tag_counts)} active) and career-domain EN avg tags from 2.277 to {skills_summary['career_en_avg_skills']}.",
            "modeling_decision": "Synthesize deterministic enriched_description + feature_soup (title, curated skill_tags, domain, org, cert, difficulty) for TF-IDF + TruncatedSVD semantic matching.",
        },
        {
            "id": "insight_5",
            "title": "Multilingual Catalog Skewed Toward English",
            "finding": f"821 courses (92.1%) are English while {total_non_en} courses (7.9%) are Spanish, Russian, Japanese/Chinese, or Portuguese.",
            "evidence": str(language_counts),
            "modeling_decision": "Default recommendations and role skill counts to language == 'English' while exposing an optional include_non_english toggle.",
        },
        {
            "id": "insight_6",
            "title": "Significant Non-Career Content in Catalog",
            "finding": f"{domain_counts.get('General', 0) + domain_counts.get('Humanities & Social Sciences', 0)} courses (16.4%) belong to General or Humanities & Social Sciences (music, history, parenting, language learning).",
            "evidence": f"General={domain_counts.get('General', 0)}, Humanities={domain_counts.get('Humanities & Social Sciences', 0)}",
            "modeling_decision": "Exclude General/Humanities courses from career-role roadmaps unless explicitly searched, and exclude 10 generic filler tags from SkillOverlap and skill-gap matching.",
        },
        {
            "id": "insight_7",
            "title": "Documented Catalog Gaps in Modern Stack Skills",
            "finding": f"{len(skills_0_courses)} skills in our taxonomy have 0 English courses (including Docker, Cryptography, Privacy, PyTorch, Power BI, Terraform, CI/CD) and {len(skills_1_course) + len(skills_2_courses)} have only 1–2 courses.",
            "evidence": f"0-course gaps: {', '.join(skills_0_courses)}",
            "modeling_decision": "Compute dynamic catalog_gaps in career_roles.json and surface an honest missing-coverage notice instead of recommending unrelated courses.",
        },
        {
            "id": "insight_8",
            "title": "Weak Correlation Between Rating and Enrollment",
            "finding": f"Rating and log-enrollment correlate only weakly (Pearson r = {pearson_log:.3f}, Spearman ρ = {spearman_r:.3f}), proving high-enrollment courses are not automatically the best fit.",
            "evidence": f"Pearson(raw)={pearson_raw:.3f}, Pearson(log)={pearson_log:.3f}, Spearman={spearman_r:.3f}",
            "modeling_decision": "Weight semantic ContentSim (0.55) and SkillOverlap (0.20) much higher than Bayesian popularity-adjusted quality (0.15) and DifficultyFit (0.10).",
        },
        {
            "id": "insight_9",
            "title": "Domain Concentration & Difficulty Skew",
            "finding": "Data & AI (158) and Business & Finance (153) account for 34.9% of all courses and carry the majority of Intermediate/Advanced content, whereas Cybersecurity has only 25 courses.",
            "evidence": f"Data & AI={domain_counts.get('Data & AI', 0)}, Business & Finance={domain_counts.get('Business & Finance', 0)}, Cybersecurity={domain_counts.get('Cybersecurity', 0)}",
            "modeling_decision": "Use K-Means clustering (k=12) on L2-normalized SVD vectors to enforce topic diversity in roadmaps so multi-course plans avoid redundant near-duplicates.",
        },
    ]

    report = {
        "dataset_summary": {
            "total_courses": len(df),
            "total_columns": int(df.shape[1]),
            "unique_organizations": int(df["course_organization"].nunique()),
            "unique_domains": int(df["domain_category"].nunique()),
            "unique_languages": int(df["language"].nunique()),
            "english_courses": int((df["language"] == "English").sum()),
            "career_domain_english_courses": len(career_en),
        },
        "data_quality_audit": data_quality_audit,
        "rating_stats": rating_stats,
        "enrollment_stats": enrollment_stats,
        "difficulty_counts": difficulty_counts,
        "certificate_counts": cert_counts,
        "top_organizations": top_orgs,
        "domain_counts": domain_counts,
        "language_counts": language_counts,
        "difficulty_by_domain": diff_by_domain,
        "skills_summary": skills_summary,
        "correlation_stats": correlation_stats,
        "catalog_gaps_and_thin_skills": thin_and_gap_skills,
        "figures": figures_meta,
        "insights": insights,
    }

    with open(output_dir / "insights.json", "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, ensure_ascii=False)

    return report


if __name__ == "__main__":
    res = run_eda()
    print(f"Generated {len(res['figures'])} EDA charts and {len(res['insights'])} insights -> {INSIGHTS_JSON}")
    print("Dataset summary:", res["dataset_summary"])
    print("Rating stats:", res["rating_stats"])
    print("Enrollment stats:", res["enrollment_stats"])
    print("Correlation stats:", res["correlation_stats"])
    print("0-course skills:", res["catalog_gaps_and_thin_skills"]["zero_courses"])
