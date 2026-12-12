"""Data cleaning, Bayesian rating, extended skill-tag enrichment, and override pipeline."""

from __future__ import annotations

import math
import re
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW_CSV = ROOT / "data" / "raw" / "coursea_data.csv"
META_CSV = ROOT / "data" / "raw" / "phase1_metadata.csv"
OVERRIDES_CSV = ROOT / "data" / "tag_overrides.csv"
OUTPUT_CSV = ROOT / "data" / "processed" / "courses_enriched.csv"

DIFFICULTY_MAP = {
    "Beginner": 1.0,
    "Mixed": 1.5,
    "Intermediate": 2.0,
    "Advanced": 3.0,
}

CERT_PHRASE = {
    "COURSE": "course",
    "SPECIALIZATION": "multi-course specialization",
    "PROFESSIONAL CERTIFICATE": "professional certificate program",
}

GENERIC_TAGS = {
    "Critical Thinking",
    "Professional Development",
    "Analytical Thinking",
    "Problem Solving",
    "Decision Making",
    "Creativity",
    "Life Sciences",
    "IT Operations",
    "Scientific Reasoning",
    "Visual Design",
}

# Extended 145-skill taxonomy matched on course_title only (never organization names).
# Catalog-gap skills (Docker, Cryptography, Privacy, PyTorch, Power BI, Terraform, CI/CD)
# are included so the canonical vocabulary is complete and zero-count gaps are measurable.
SKILL_TAXONOMY: dict[str, list[str]] = {
    # --- Data, AI & Math ---
    "Python": [r"\bpython\b"],
    "R Programming": [r"\br\b(?!&)", r"\br programming\b", r"\busing r\b", r"\bwith r\b", r"\bin r\b"],
    "SQL": [r"\bsql\b", r"\bmysql\b", r"\bpostgresql\b", r"\bdatabases?\b"],
    "Machine Learning": [r"\bmachine learning\b", r"\brecommender\b", r"\bclustering\b", r"\bregression\b", r"\bclassification\b"],
    "Deep Learning": [r"\bdeep learning\b", r"\bneural networks?\b", r"\bconvolutional\b", r"\bsequence models?\b", r"\btensorflow\b"],
    "Neural Networks": [r"\bneural networks?\b", r"\bconvolutional\b", r"\bdeep neural\b", r"\bsequence models?\b"],
    "TensorFlow": [r"\btensorflow\b"],
    "PyTorch": [r"\bpytorch\b"],
    "Artificial Intelligence": [r"\bartificial intelligence\b", r"\b(?:^|[\s:(])ai(?:$|[\s:),])"],
    "Data Science": [r"\bdata science\b", r"\bdata scientist\b"],
    "Data Analysis": [r"\bdata analy(?:sis|tics)\b", r"\banalyzing data\b", r"\bvisualizing data\b", r"\bdata[-\s]driven\b", r"\banalytics\b"],
    "Data Visualization": [r"\bdata visualization\b", r"\bvisualizing data\b", r"\binformation visualization\b", r"\bplotting\b", r"\bcharting\b", r"\btableau\b", r"\binfographics\b"],
    "Tableau": [r"\btableau\b"],
    "Power BI": [r"\bpower\s?bi\b"],
    "Business Intelligence": [r"\bbusiness intelligence\b"],
    "Data Engineering": [r"\bdata engineering\b", r"\bdata pipelines?\b", r"\bdata lakes?\b", r"\bdata warehous\w*\b", r"\bstreaming analytics\b", r"\bbatch data\b"],
    "Data Warehousing": [r"\bdata warehous\w*\b", r"\bdata lakes?\b"],
    "Big Data": [r"\bbig data\b", r"\bhadoop\b", r"\bspark\b"],
    "Data Mining": [r"\bdata mining\b", r"\bprocess mining\b", r"\bquantitative modeling\b"],
    "NLP": [r"\bnatural language processing\b", r"\bnlp\b", r"\bsequence models?\b", r"\bconversational experiences\b"],
    "Computer Vision": [r"\bcomputer vision\b", r"\bself-driving\b", r"\bimage\b.*\brecognition\b"],
    "Reinforcement Learning": [r"\breinforcement learning\b"],
    "Recommender Systems": [r"\brecommender systems?\b"],
    "Autonomous Systems": [r"\bself-driving\b", r"\bautonomous\b"],
    "Medical AI": [r"\bai for med\w*\b", r"\bmedical\b.*\bai\b", r"\bhealth informatics\b"],
    "Statistics": [r"\bstatistics\b", r"\bstatistical\b", r"\bbiostatistics\b", r"\bprobability\b", r"\bhypothesis\b", r"\bmeta-analysis\b", r"\bcausality\b"],
    "Bayesian Statistics": [r"\bbayesian\b"],
    "Probability": [r"\bprobability\b", r"\bprobabilistic\b", r"\bstochastic\b"],
    "Mathematics": [r"\bmathematics\b", r"\bmathematical\b", r"\bmath\b", r"\bdiscrete optimization\b", r"\bpca\b"],
    "Linear Algebra": [r"\blinear algebra\b", r"\bmatrix\b", r"\bpca\b"],
    "Calculus": [r"\bcalculus\b"],
    "Excel": [r"\bexcel\b", r"\bspreadsheets?\b", r"\bvba\b"],
    "SAS": [r"\bsas\b"],
    "MATLAB": [r"\bmatlab\b"],
    "GIS & Spatial Analysis": [r"\bgis\b", r"\bspatial\b", r"\bgeographic information\b"],

    # --- Software Engineering & Systems ---
    "Programming Fundamentals": [r"\bprogramming\b", r"\bcoding\b", r"\bcomputer science\b", r"\bscripting\b", r"\bfunctional programming\b", r"\bcomputing\b"],
    "Algorithms & Data Structures": [r"\balgorithms?\b", r"\bdata structures?\b", r"\bdivide and conquer\b", r"\bsorting\b", r"\bsearching\b"],
    "Software Engineering": [r"\bsoftware engineering\b", r"\bsoftware development\b", r"\bsoftware design\b", r"\bsoftware\b.*\barchitecture\b", r"\bobject[- ]oriented\b"],
    "Java": [r"\bjava\b"],
    "JavaScript": [r"\bjavascript\b"],
    "HTML & CSS": [r"\bhtml5?\b", r"\bcss3?\b"],
    "React": [r"\breact\b"],
    "Web Development": [r"\bweb dev\w*\b", r"\bfront-end\b", r"\bfull[- ]stack\b", r"\bwebsite\b", r"\bweb applications?\b", r"\bweb design\b", r"\bbootstrap\b"],
    "Mobile Development": [r"\bandroid\b", r"\bios\b", r"\bmobile\b", r"\bswift\b"],
    "C/C++": [r"\bc\+\+\b", r"\bin c\b", r"\bc for everyone\b", r"\bc#\b"],
    "Scala": [r"\bscala\b"],
    "Go (Golang)": [r"\bgoogle go\b", r"\bwith go\b"],
    "Swift": [r"\bswift\b"],
    "Kotlin": [r"\bkotlin\b"],
    "APIs": [r"\bapis?\b", r"\bmicroservices\b"],
    "Microservices": [r"\bmicroservices\b"],
    "Version Control": [r"\bgit\b", r"\bversion control\b", r"\bopen source software\b"],
    "Computer Systems": [r"\boperating systems?\b", r"\bnand to tetris\b", r"\bcomputer\b.*\bfirst principles\b"],
    "Systems Architecture": [r"\bsystems? architecture\b", r"\benterprise architecture\b", r"\bsoftware design and architecture\b", r"\barchitecting\b", r"\bdistributed\b"],
    "Embedded & IoT": [r"\bembedded\b", r"\biot\b", r"\binternet of things\b"],
    "Robotics": [r"\brobotics?\b", r"\bmobile robots?\b"],
    "Game Development": [r"\bgame dev\w*\b", r"\bgame design\b", r"\bgamification\b", r"\besports\b"],
    "Unity & AR/VR": [r"\bunity\b", r"\bar and vr\b", r"\b(?:xr|vr|ar)\b"],
    "Blockchain": [r"\bblockchain\b"],

    # --- Cloud, DevOps & Cybersecurity ---
    "Cloud Computing": [r"\bcloud\b", r"\bgcp\b", r"\baws\b"],
    "AWS": [r"\baws\b", r"\bamazon web services\b"],
    "Google Cloud": [r"\bgoogle cloud\b", r"\bgcp\b", r"\bgoogle compute engine\b", r"\bgoogle kubernetes\b", r"\bapigee\b", r"\bdialogflow\b"],
    "DevOps": [r"\bdevops\b", r"\bcontinuous delivery\b", r"\bsite reliability\b", r"\bscaling and automation\b"],
    "Kubernetes": [r"\bkubernetes\b"],
    "Docker": [r"\bdocker\b"],
    "Terraform": [r"\bterraform\b"],
    "CI/CD": [r"\bci/cd\b"],
    "Serverless": [r"\bserverless\b"],
    "Linux": [r"\blinux\b"],
    "Networking": [r"\bcomputer networking\b", r"\bnetworking\b", r"\bcisco\b", r"\binternet connection\b", r"\bvmware nsx\b"],
    "IT Support": [r"\bit support\b", r"\bpower user\b", r"\bit infrastructure\b"],
    "System Administration": [r"\bsystem administration\b", r"\badministration\b"],
    "Automation & RPA": [r"\bautomation\b", r"\brpa\b"],
    # Cybersecurity taxonomy excludes non-IT security terms via CYBERSECURITY_NEGATIVE_KEYWORDS below.
    "Cybersecurity": [r"\bcyber\s?security\b", r"\bcyber attacks?\b", r"\bcyber conflicts?\b", r"\binformation security\b", r"\bit security\b", r"\bcomputer security\b", r"\bhomeland security\b", r"\baccess controls?\b"],
    "Cloud Security": [r"\bsecurity in google cloud\b", r"\baddressing security risk\b", r"\bsecurity architecture\b"],
    "Incident Response": [r"\bincident response\b"],
    "Secure Coding": [r"\bsecure coding\b", r"\bsecure software\b"],
    "Risk & Compliance": [r"\brisk\b", r"\bcompliance\b", r"\bgovernance\b", r"\bfraud\b"],
    "Cryptography": [r"\bcryptograph\w*\b"],
    "Privacy": [r"\bprivacy\b"],

    # --- Business, Finance, Marketing & Management ---
    "Finance": [r"\bfinance\b", r"\bfinancial\b", r"\bfinanzas\b", r"\bbanking\b", r"\btrading\b", r"\binvesting\b"],
    "Corporate Finance": [r"\bcorporate finance\b", r"\bfinanzas corporativas\b"],
    "Valuation & M&A": [r"\bvaluation\b", r"\bm&a\b", r"\bprivate equity\b", r"\bventure capital\b"],
    "Portfolio Management": [r"\bportfolio\b", r"\binvestment management\b"],
    "FinTech": [r"\bfintech\b", r"\bfinancial technology\b"],
    "Accounting": [r"\baccounting\b", r"\bcontabilidad\b"],
    "Economics": [r"\beconomics?\b", r"\bmacroeconomics\b", r"\bmicroeconomics\b", r"\bpricing\b"],
    "Econometrics": [r"\beconometrics\b"],
    "Business Analysis": [r"\bbusiness analytics?\b", r"\bbusiness analysis\b", r"\brequirements engineering\b"],
    "Business Strategy": [r"\bbusiness strateg\w*\b", r"\bcorporate strategy\b", r"\bcompetitive strategy\b", r"\bstrategic\b", r"\bbusiness foundations\b", r"\bbusiness models?\b"],
    "Entrepreneurship": [r"\bentrepreneur\w*\b", r"\bstart-?up\b", r"\bventures?\b", r"\binnovation\b", r"\bfundraising\b"],
    "Operations & Supply Chain": [r"\bsupply chain\b", r"\boperations\b", r"\blogistics\b", r"\bmanufacturing\b", r"\bvalue chain\b"],
    "Six Sigma & Lean": [r"\bsix sigma\b", r"\blean\b"],
    "Marketing": [r"\bmarketing\b", r"\badvertising\b"],
    "Digital Marketing": [r"\bdigital marketing\b", r"\bmarketing digital\b", r"\bdigital advertising\b", r"\bviral marketing\b"],
    "Content Marketing": [r"\bcontent marketing\b", r"\bcontent strategy\b"],
    "Social Media Marketing": [r"\bsocial media\b", r"\binfluencer marketing\b"],
    "SEO": [r"\bsearch engine optimization\b", r"\bseo\b"],
    "Branding": [r"\bbrand(?:ing| management)\b"],
    "E-commerce": [r"\be-commerce\b", r"\bmarketplace\b"],
    "Sales & Negotiation": [r"\bsales\b", r"\bselling\b", r"\bnegotiation\b"],
    "Product Management": [r"\bproduct management\b"],
    "Project Management": [r"\bproject management\b", r"\bproject planning\b", r"\bproject launch\b", r"\bscheduling projects\b", r"\bconstruction scheduling\b"],
    "Agile & Scrum": [r"\bagile\b", r"\bscrum\b", r"\bjira\b"],
    "Leadership": [r"\bleadership\b", r"\bmanagers?\b", r"\bmanagement\b", r"\bcoaching\b"],
    "Human Resources": [r"\bhuman resource\b", r"\bhr\b", r"\brecruiting\b", r"\bhiring\b", r"\bonboarding\b", r"\bpeople analytics\b", r"\bdiversity and inclusion\b"],
    "Change Management": [r"\bchange management\b", r"\bchange agent\b"],
    "Teamwork & Collaboration": [r"\bteamwork\b", r"\bcollaboration\b", r"\bteams?\b"],
    "Communication": [r"\bcommunication\b", r"\bstorytelling\b", r"\bpresentation\b", r"\bspeaking\b", r"\bwriting\b"],
    "Public Speaking": [r"\bpublic speaking\b", r"\bspeechwriting\b", r"\bspeaking\b"],
    "Business Writing": [r"\bbusiness writing\b", r"\bwriting in the sciences\b", r"\bediting\b"],
    "Sustainability & ESG": [r"\bsustainab\w*\b", r"\bgreening\b", r"\bclimate\b", r"\brenewable energy\b", r"\bsolar energy\b"],

    # --- Design & Creative ---
    "UX/UI Design": [r"\bux\b", r"\bui\b", r"\buser experience\b", r"\buser interface\b", r"\binteraction design\b"],
    "UX Research": [r"\buser experience research\b", r"\bux\b.*\bresearch\b"],
    "Design Thinking": [r"\bdesign thinking\b", r"\bdesign-led\b"],
    "Graphic Design": [r"\bgraphic design\b", r"\btypography\b", r"\binfographics\b"],
    "CAD & 3D Modeling": [r"\bautodesk\b", r"\bautocad\b", r"\brevit\b", r"\bcad\b", r"\bbim\b"],
    "Art & Architecture": [r"\bart\b", r"\bpainting\b", r"\barchitecture\b"],
    "Photography & Film": [r"\bphotography\b", r"\bcameras?\b", r"\bscreenplay\b", r"\bfilm\b"],
    "Music & Audio": [r"\bmusic\b", r"\bmusician\b", r"\bguitar\b", r"\bsongwriting\b", r"\bsinger\b"],
    "Music Production": [r"\bmusic production\b", r"\bableton\b"],

    # --- Healthcare, Life Sciences & Engineering ---
    "Healthcare Fundamentals": [r"\bhealth\s?care\b", r"\bhealth\b", r"\bclinical\b", r"\bmedical\b", r"\bpatient\b", r"\bdental\b", r"\bdentistry\b", r"\bemt\b", r"\bdermatology\b", r"\bcancer\b", r"\binfection\b", r"\baddiction\b"],
    "Public Health": [r"\bpublic health\b", r"\bglobal health\b", r"\bcovid-19\b", r"\bepidemics\b", r"\bpandemics\b", r"\boutbreaks\b"],
    "Epidemiology": [r"\bepidemiolog\w*\b"],
    "Clinical Research": [r"\bclinical trials?\b", r"\bclinical research\b", r"\bclinical skills\b", r"\bsystematic review\b"],
    "Bioinformatics": [r"\bbioinformatics?\b"],
    "Genomics": [r"\bgenomic\w*\b", r"\bgenetics\b", r"\bepigenetic\b", r"\bmicrobiome\b"],
    "Immunology": [r"\bimmunology\b", r"\bimmunity\b", r"\bantimicrobial\b", r"\bantibiotic\b"],
    "Pharmacology": [r"\bpharmacology\b", r"\bdrug\b", r"\bcannabis\b", r"\bantibiotic\b"],
    "Nutrition": [r"\bnutrition\b", r"\bfood and health\b", r"\bcalories\b"],
    "Biology & Neuroscience": [r"\bbiology\b", r"\bneuroscience\b", r"\bneurobiology\b", r"\bneuro\w*\b", r"\bbrain\b", r"\banatomy\b", r"\bphysiology\b", r"\bstem cells?\b"],
    "Psychology & Mental Health": [r"\bpsychology\b", r"\bpsychiat\w*\b", r"\bmental health\b", r"\bautism\b", r"\badhd\b", r"\bcognition\b", r"\bmindfulness\b", r"\bwell-being\b"],
    "Engineering": [r"\bengineering\b", r"\bengineer\b", r"\bcircuits\b", r"\bmechanics\b", r"\bthermodynamics\b", r"\bconstruction\b"],
    "Physics": [r"\bphysics\b", r"\boptics?\b", r"\boptical\b", r"\bthermodynamics\b", r"\bspacecraft\b", r"\bdark energy\b"],
    "Chemistry": [r"\bchemistry\b", r"\bchemicals\b", r"\bmaterials science\b"],
    "Environmental Science": [r"\benvironmental\b", r"\becology\b", r"\becosystem\b", r"\bsustainable development\b", r"\bclimate\b"],
    "Astronomy & Earth Science": [r"\bastrobiology\b", r"\bspacecraft\b", r"\bbig bang\b", r"\bextraterrestrial\b"],

    # --- Humanities, Education & Generic ---
    "Law & Policy": [r"\blaw\b", r"\blegal\b", r"\bpolicy\b", r"\bhuman rights\b"],
    "Education & Teaching": [r"\bteaching\b", r"\beducation\b", r"\bstudents\b", r"\bhigher education\b", r"\be-learning\b"],
    "Journalism & Writing": [r"\bjournalism\b", r"\bcreative writing\b", r"\blyrics\b"],
    "Language Learning": [r"\benglish\b", r"\bchinese\b", r"\bspanish\b", r"\bfrench\b", r"\bkorean\b", r"\blanguage\b"],
    "History & Culture": [r"\bhistory\b", r"\bculture\b", r"\bcultural\b", r"\broman\b", r"\bheritage\b"],
    "Social Sciences": [r"\bsocial\b", r"\bsociological\b", r"\bgender\b", r"\bpolitics\b"],
    "Learning Skills": [r"\blearning\b", r"\bcareer success\b", r"\bfutures thinking\b", r"\bresilience\b"],
    "Critical Thinking": [r"\bcritical thinking\b"],
    "Analytical Thinking": [r"\banalytical thinking\b"],
    "Problem Solving": [r"\bproblem solving\b"],
    "Decision Making": [r"\bdecision[- ]making\b"],
    "Creativity": [r"\bcreativity\b", r"\bcreative\b"],
    "Professional Development": [r"\bprofessional development\b"],
    "Life Sciences": [r"\blife sciences\b"],
    "IT Operations": [r"\bit operations\b"],
    "Scientific Reasoning": [r"\bscientific reasoning\b"],
    "Visual Design": [r"\bvisual design\b"],
}

DOMAIN_FALLBACKS: dict[str, list[str]] = {
    "Data & AI": ["Data Science", "Data Analysis", "Statistics"],
    "Software Engineering": ["Programming Fundamentals", "Software Engineering"],
    "Cloud & DevOps": ["Cloud Computing", "DevOps"],
    "Cybersecurity": ["Cybersecurity", "Risk & Compliance"],
    "Business & Finance": ["Business Strategy", "Finance"],
    "Leadership & Management": ["Leadership", "Communication"],
    "Healthcare & Life Sciences": ["Healthcare Fundamentals", "Biology & Neuroscience"],
    "Design & Creative": ["Design Thinking", "Graphic Design"],
    "Science & Engineering": ["Engineering", "Physics"],
    "Humanities & Social Sciences": ["Social Sciences", "History & Culture"],
    "General": ["Critical Thinking", "Learning Skills"],
}


CYBERSECURITY_NEGATIVE_KEYWORDS: tuple[str, ...] = (
    "globalized",
    "international security",
    "national security",
    "food security",
    "social security",
    "safety challenges",
)
IT_SECURITY_TAGS: set[str] = {
    "Cybersecurity",
    "Cloud Security",
    "Incident Response",
    "Secure Coding",
    "Cryptography",
    "Privacy",
}


def parse_enrolled(val) -> int:
    s = str(val).strip().lower()
    if s.endswith("m"):
        return int(float(s[:-1]) * 1_000_000)
    if s.endswith("k"):
        return int(float(s[:-1]) * 1_000)
    return int(float(s))


def extract_title_tags(title: str, domain: str) -> list[str]:
    low = title.lower()
    matched: list[str] = []
    for skill, patterns in SKILL_TAXONOMY.items():
        if any(re.search(pat, low) for pat in patterns):
            matched.append(skill)

    # Disambiguate non-IT security courses (geopolitics, safety, public policy)
    if any(neg in low for neg in CYBERSECURITY_NEGATIVE_KEYWORDS) and "cyber" not in low:
        matched = [t for t in matched if t not in IT_SECURITY_TAGS]

    # Disambiguate "Architecture" when it is software/cloud vs building art
    if "Art & Architecture" in matched and domain in ("Cloud & DevOps", "Software Engineering"):
        if "roman" not in low and "making architecture" not in low:
            matched = [t for t in matched if t != "Art & Architecture"]

    # Avoid Networking match on purely business interpersonal networking
    if "Networking" in matched and "business english: networking" in low:
        matched = [t for t in matched if t != "Networking"]

    # Avoid "Mathematics" alone when Business/SEO etc. is wrong
    if not matched:
        matched = list(DOMAIN_FALLBACKS.get(domain, ["Critical Thinking", "Learning Skills"]))

    return matched


def load_overrides(path: Path = OVERRIDES_CSV) -> dict[int, tuple[list[str], list[str], str | None]]:
    if not path.exists():
        return {}
    ov = pd.read_csv(path)
    result: dict[int, tuple[list[str], list[str], str | None]] = {}
    for _, row in ov.iterrows():
        cid = int(row["course_id"])
        adds = [t.strip() for t in str(row.get("add_tags", "") or "").split("|") if t.strip() and t.strip() != "nan"]
        rems = [t.strip() for t in str(row.get("remove_tags", "") or "").split("|") if t.strip() and t.strip() != "nan"]
        dom_raw = str(row.get("domain_category", "") or "").strip()
        dom_override = dom_raw if dom_raw and dom_raw.lower() != "nan" else None
        result[cid] = (adds, rems, dom_override)
    return result


def build_description(row: pd.Series, tags: list[str]) -> str:
    cert = CERT_PHRASE.get(row["course_Certificate_type"], "course")
    diff = str(row["course_difficulty"]).lower()
    org = row["course_organization"]
    domain = row["domain_category"]
    rating = row["course_rating"]
    enrolled = int(row["enrolled_count"])
    base = (
        f"A {diff}-level {cert} from {org} in {domain}. "
        f"Covers {', '.join(tags)}. "
        f"Rated {rating}/5 by {enrolled:,} learners."
    )
    if row["language"] != "English":
        return f"{row['language']} {base}"
    return base


def clean_and_enrich(
    raw_path: Path = RAW_CSV,
    meta_path: Path = META_CSV,
    overrides_path: Path = OVERRIDES_CSV,
    output_path: Path = OUTPUT_CSV,
) -> pd.DataFrame:
    df = pd.read_csv(raw_path)
    if "Unnamed: 0" in df.columns:
        df["course_id"] = df["Unnamed: 0"].astype(int) + 1
    elif "course_id" not in df.columns:
        df["course_id"] = np.arange(1, len(df) + 1)

    # Strip zero-width spaces and normalize whitespace
    df["course_title"] = (
        df["course_title"]
        .astype(str)
        .str.replace(r"[\u200b\u200c\u200d\ufeff]", "", regex=True)
        .str.strip()
    )
    df["course_organization"] = df["course_organization"].astype(str).str.strip()

    df["enrolled_count"] = df["course_students_enrolled"].apply(parse_enrolled)
    df["log_enrolled"] = np.log1p(df["enrolled_count"])
    df["difficulty_score"] = df["course_difficulty"].map(DIFFICULTY_MAP).astype(float)

    # Bayesian rating: C = mean rating, m = 17,500 (25th percentile enrollment)
    C = float(df["course_rating"].mean())
    m = 17500.0
    v = df["enrolled_count"].astype(float)
    R = df["course_rating"].astype(float)
    df["bayesian_rating"] = (v / (v + m)) * R + (m / (v + m)) * C
    br_min = float(df["bayesian_rating"].min())
    br_max = float(df["bayesian_rating"].max())
    df["bayesian_norm"] = (df["bayesian_rating"] - br_min) / (br_max - br_min)

    # Merge deterministic Phase 1 language and domain_category metadata
    if meta_path.exists():
        meta = pd.read_csv(meta_path)
        df = df.merge(meta[["course_id", "language", "domain_category"]], on="course_id", how="left")
    if "language" not in df.columns or df["language"].isna().any():
        df["language"] = df.get("language", pd.Series("English", index=df.index)).fillna("English")
    if "domain_category" not in df.columns or df["domain_category"].isna().any():
        df["domain_category"] = df.get("domain_category", pd.Series("General", index=df.index)).fillna("General")

    overrides = load_overrides(overrides_path)

    domain_col: list[str] = []
    skill_tags_col: list[str] = []
    n_skills_col: list[int] = []
    desc_col: list[str] = []
    soup_col: list[str] = []

    for _, row in df.iterrows():
        cid = int(row["course_id"])
        domain = str(row["domain_category"])
        adds: list[str] = []
        rems: list[str] = []
        if cid in overrides:
            adds, rems, dom_override = overrides[cid]
            if dom_override:
                domain = dom_override

        tags = extract_title_tags(str(row["course_title"]), domain)

        if cid in overrides:
            rem_set = set(rems)
            tags = [t for t in tags if t not in rem_set]
            for a in adds:
                if a not in tags:
                    tags.append(a)

        # Ensure >= 2 tags and avoid generic-only tags in career domains
        is_career_en = (row["language"] == "English") and (domain not in ("General", "Humanities & Social Sciences"))
        if is_career_en and all(t in GENERIC_TAGS for t in tags):
            for fb in DOMAIN_FALLBACKS.get(domain, []):
                if fb not in tags:
                    tags.append(fb)
        if len(tags) < 2:
            for fb in DOMAIN_FALLBACKS.get(domain, ["Critical Thinking", "Learning Skills"]):
                if fb not in tags:
                    tags.append(fb)
                if len(tags) >= 2:
                    break

        # Deduplicate while preserving order
        seen = set()
        dedup_tags = []
        for t in tags:
            if t not in seen:
                seen.add(t)
                dedup_tags.append(t)

        row_for_desc = row.copy()
        row_for_desc["domain_category"] = domain
        desc = build_description(row_for_desc, dedup_tags)
        soup = (
            f"{row['course_title']} {' '.join(dedup_tags)} {domain} "
            f"{row['course_organization']} {row['course_Certificate_type'].lower()} "
            f"{row['course_difficulty'].lower()} {desc}"
        )
        domain_col.append(domain)
        skill_tags_col.append("|".join(dedup_tags))
        n_skills_col.append(len(dedup_tags))
        desc_col.append(desc)
        soup_col.append(soup)

    df["domain_category"] = domain_col
    df["skill_tags"] = skill_tags_col
    df["n_skills"] = n_skills_col
    df["enriched_description"] = desc_col
    df["feature_soup"] = soup_col

    cols = [
        "course_id",
        "course_title",
        "course_organization",
        "course_Certificate_type",
        "course_difficulty",
        "difficulty_score",
        "course_rating",
        "enrolled_count",
        "log_enrolled",
        "bayesian_rating",
        "bayesian_norm",
        "language",
        "domain_category",
        "skill_tags",
        "n_skills",
        "enriched_description",
        "feature_soup",
    ]
    out_df = df[cols]
    output_path.parent.mkdir(parents=True, exist_ok=True)
    out_df.to_csv(output_path, index=False)
    return out_df


if __name__ == "__main__":
    print(f"Taxonomy size: {len(SKILL_TAXONOMY)} skills")
    result = clean_and_enrich()
    print(f"Wrote {len(result)} rows x {result.shape[1]} cols -> {OUTPUT_CSV}")
