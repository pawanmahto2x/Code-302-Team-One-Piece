"""Build data/career_roles.json with 15 target career roles and dynamic catalog gap analysis."""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
ENRICHED_CSV = ROOT / "data" / "processed" / "courses_enriched.csv"
ROLES_JSON = ROOT / "data" / "career_roles.json"

ROLE_DEFINITIONS: dict[str, dict] = {
    "ML Engineer": {
        "domain": "Data & AI",
        "description": "Designs, trains, evaluates, and deploys production machine learning and deep learning systems.",
        "core_skills": [
            "Python",
            "Machine Learning",
            "Deep Learning",
            "TensorFlow",
            "Statistics",
            "Mathematics",
        ],
        "advanced_skills": [
            "Neural Networks",
            "NLP",
            "Computer Vision",
            "Recommender Systems",
            "Reinforcement Learning",
            "PyTorch",
            "Docker",
        ],
    },
    "Data Scientist": {
        "domain": "Data & AI",
        "description": "Extracts actionable insights using statistical modeling, machine learning, and data storytelling.",
        "core_skills": [
            "Python",
            "Data Science",
            "Data Analysis",
            "Statistics",
            "Machine Learning",
            "SQL",
        ],
        "advanced_skills": [
            "Deep Learning",
            "Data Visualization",
            "Big Data",
            "R Programming",
            "Bayesian Statistics",
            "NLP",
        ],
    },
    "Data Analyst": {
        "domain": "Data & AI",
        "description": "Transforms raw business data into dashboards, KPIs, and decision-ready reports.",
        "core_skills": [
            "Data Analysis",
            "SQL",
            "Excel",
            "Data Visualization",
            "Statistics",
            "Business Analysis",
        ],
        "advanced_skills": [
            "Python",
            "Tableau",
            "Business Intelligence",
            "R Programming",
            "Power BI",
            "Data Warehousing",
        ],
    },
    "Data Engineer": {
        "domain": "Data & AI",
        "description": "Builds reliable batch and streaming data pipelines, data lakes, and analytics warehouses.",
        "core_skills": [
            "Python",
            "SQL",
            "Data Engineering",
            "Big Data",
            "Cloud Computing",
            "Data Warehousing",
        ],
        "advanced_skills": [
            "Google Cloud",
            "AWS",
            "Systems Architecture",
            "Linux",
            "Docker",
            "Data Mining",
        ],
    },
    "AI Engineer": {
        "domain": "Data & AI",
        "description": "Applies neural architectures, computer vision, and language models to intelligent applications.",
        "core_skills": [
            "Artificial Intelligence",
            "Python",
            "Machine Learning",
            "Deep Learning",
            "TensorFlow",
            "Neural Networks",
        ],
        "advanced_skills": [
            "NLP",
            "Computer Vision",
            "Medical AI",
            "Reinforcement Learning",
            "APIs",
            "PyTorch",
        ],
    },
    "Software Engineer": {
        "domain": "Software Engineering",
        "description": "Architects, tests, and maintains scalable software systems across algorithms, OOP, and version control.",
        "core_skills": [
            "Programming Fundamentals",
            "Algorithms & Data Structures",
            "Software Engineering",
            "Python",
            "Java",
            "Version Control",
        ],
        "advanced_skills": [
            "C/C++",
            "Systems Architecture",
            "Agile & Scrum",
            "Secure Coding",
            "Microservices",
            "Linux",
        ],
    },
    "Full Stack Web Developer": {
        "domain": "Software Engineering",
        "description": "Builds responsive frontend interfaces, backend APIs, and database-backed web applications.",
        "core_skills": [
            "Web Development",
            "HTML & CSS",
            "JavaScript",
            "React",
            "Programming Fundamentals",
            "APIs",
        ],
        "advanced_skills": [
            "Software Engineering",
            "Version Control",
            "SQL",
            "Mobile Development",
            "Cloud Computing",
            "Docker",
        ],
    },
    "Cloud Engineer": {
        "domain": "Cloud & DevOps",
        "description": "Designs and operates scalable cloud infrastructure, networking, and managed platform services.",
        "core_skills": [
            "Cloud Computing",
            "AWS",
            "Google Cloud",
            "Networking",
            "Linux",
            "DevOps",
        ],
        "advanced_skills": [
            "Kubernetes",
            "Systems Architecture",
            "Serverless",
            "Cloud Security",
            "Docker",
            "Terraform",
        ],
    },
    "DevOps & SRE Engineer": {
        "domain": "Cloud & DevOps",
        "description": "Automates CI/CD delivery, container orchestration, reliability monitoring, and infrastructure operations.",
        "core_skills": [
            "DevOps",
            "Cloud Computing",
            "Linux",
            "Version Control",
            "Systems Architecture",
            "Networking",
        ],
        "advanced_skills": [
            "Kubernetes",
            "Docker",
            "Microservices",
            "Cloud Security",
            "Python",
            "CI/CD",
        ],
    },
    "Cybersecurity Analyst": {
        "domain": "Cybersecurity",
        "description": "Protects enterprise networks, cloud workloads, and applications through risk analysis and defense.",
        "core_skills": [
            "Cybersecurity",
            "Risk & Compliance",
            "Networking",
            "Cloud Security",
            "Incident Response",
            "Secure Coding",
        ],
        "advanced_skills": [
            "Cryptography",
            "Privacy",
            "Linux",
            "Systems Architecture",
            "AWS",
            "Google Cloud",
        ],
    },
    "Product Manager": {
        "domain": "Leadership & Management",
        "description": "Aligns user needs, business strategy, and engineering execution to ship high-impact products.",
        "core_skills": [
            "Product Management",
            "Business Strategy",
            "Agile & Scrum",
            "UX/UI Design",
            "Data Analysis",
            "Communication",
        ],
        "advanced_skills": [
            "Design Thinking",
            "Business Analysis",
            "Project Management",
            "Digital Marketing",
            "Leadership",
            "SQL",
        ],
    },
    "UX/UI Designer": {
        "domain": "Design & Creative",
        "description": "Crafts intuitive digital experiences through user research, interaction design, and visual craft.",
        "core_skills": [
            "UX/UI Design",
            "Design Thinking",
            "Graphic Design",
            "UX Research",
            "Communication",
            "HTML & CSS",
        ],
        "advanced_skills": [
            "Web Development",
            "Product Management",
            "Data Visualization",
            "Branding",
            "Photography & Film",
        ],
    },
    "Business & Financial Analyst": {
        "domain": "Business & Finance",
        "description": "Evaluates corporate performance, financial models, valuation, and strategic growth opportunities.",
        "core_skills": [
            "Finance",
            "Accounting",
            "Excel",
            "Business Analysis",
            "Corporate Finance",
            "Economics",
        ],
        "advanced_skills": [
            "Valuation & M&A",
            "Portfolio Management",
            "FinTech",
            "Business Intelligence",
            "SQL",
            "Risk & Compliance",
        ],
    },
    "Digital Marketing Specialist": {
        "domain": "Business & Finance",
        "description": "Drives customer acquisition and brand growth through SEO, content, social media, and analytics.",
        "core_skills": [
            "Marketing",
            "Digital Marketing",
            "Content Marketing",
            "Social Media Marketing",
            "SEO",
            "Branding",
        ],
        "advanced_skills": [
            "Data Analysis",
            "Business Strategy",
            "E-commerce",
            "Communication",
            "Data Visualization",
        ],
    },
    "Healthcare Data & Informatics Specialist": {
        "domain": "Healthcare & Life Sciences",
        "description": "Applies biostatistics, health informatics, and clinical data analytics to improve patient outcomes.",
        "core_skills": [
            "Healthcare Fundamentals",
            "Public Health",
            "Statistics",
            "Epidemiology",
            "Data Analysis",
            "Medical AI",
        ],
        "advanced_skills": [
            "Bioinformatics",
            "Genomics",
            "Clinical Research",
            "R Programming",
            "Python",
            "Privacy",
        ],
    },
}


ALLOWED_DOMAINS: dict[str, list[str]] = {
    "ML Engineer": ["Data & AI", "Software Engineering", "Cloud & DevOps"],
    "Data Scientist": ["Data & AI", "Business & Finance", "Cloud & DevOps"],
    "Data Analyst": ["Data & AI", "Business & Finance"],
    "Data Engineer": ["Data & AI", "Cloud & DevOps", "Software Engineering"],
    "AI Engineer": ["Data & AI", "Software Engineering", "Cloud & DevOps"],
    "Software Engineer": ["Software Engineering", "Data & AI", "Cloud & DevOps"],
    "Full Stack Web Developer": ["Software Engineering", "Design & Creative", "Cloud & DevOps"],
    "Cloud Engineer": ["Cloud & DevOps", "Software Engineering", "Cybersecurity"],
    "DevOps & SRE Engineer": ["Cloud & DevOps", "Software Engineering", "Cybersecurity"],
    "Cybersecurity Analyst": ["Cybersecurity", "Cloud & DevOps", "Software Engineering"],
    "Product Manager": ["Leadership & Management", "Business & Finance", "Design & Creative", "Software Engineering"],
    "UX/UI Designer": ["Design & Creative", "Software Engineering"],
    "Business & Financial Analyst": ["Business & Finance", "Data & AI"],
    "Digital Marketing Specialist": ["Business & Finance", "Data & AI", "Design & Creative"],
    "Healthcare Data & Informatics Specialist": ["Healthcare & Life Sciences", "Data & AI"],
}


def build_roles(enriched_path: Path = ENRICHED_CSV, output_path: Path = ROLES_JSON) -> dict:
    df = pd.read_csv(enriched_path)
    en_df = df[df["language"] == "English"]

    skill_counts: Counter[str] = Counter()
    for tags_str in en_df["skill_tags"].fillna(""):
        for tag in str(tags_str).split("|"):
            tag = tag.strip()
            if tag:
                skill_counts[tag] += 1

    roles_output: dict[str, dict] = {}
    for role_name, spec in ROLE_DEFINITIONS.items():
        all_skills = spec["core_skills"] + spec["advanced_skills"]
        counts = {skill: int(skill_counts.get(skill, 0)) for skill in all_skills}
        catalog_gaps = [skill for skill in all_skills if counts[skill] == 0]
        thin_coverage = [skill for skill in all_skills if 0 < counts[skill] <= 2]

        roles_output[role_name] = {
            "role_name": role_name,
            "domain": spec["domain"],
            "allowed_domains": ALLOWED_DOMAINS.get(role_name, [spec["domain"]]),
            "description": spec["description"],
            "core_skills": spec["core_skills"],
            "advanced_skills": spec["advanced_skills"],
            "skill_course_counts": counts,
            "catalog_gaps": catalog_gaps,
            "thin_coverage": thin_coverage,
        }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(roles_output, f, indent=2, ensure_ascii=False)

    return roles_output


if __name__ == "__main__":
    roles = build_roles()
    print(f"Built {len(roles)} career roles -> {ROLES_JSON}")
    for name, info in roles.items():
        print(
            f"  - {name}: {len(info['core_skills'])} core, "
            f"{len(info['advanced_skills'])} adv, "
            f"gaps={info['catalog_gaps']}, thin={info['thin_coverage']}"
        )
