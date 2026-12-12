"""Train the Code302 TF-IDF + TruncatedSVD + NearestNeighbors + K-Means recommender."""

from __future__ import annotations

import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.neighbors import NearestNeighbors
from sklearn.preprocessing import normalize

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

ENRICHED_CSV = ROOT / "data" / "processed" / "courses_enriched.csv"
ROLES_JSON = ROOT / "data" / "career_roles.json"
MODEL_PATH = ROOT / "models" / "recommender_pipeline.joblib"

RANDOM_STATE = 42
N_SVD_COMPONENTS = 100
N_CLUSTERS = 12
TFIDF_MAX_FEATURES = 5000


def ensure_preprocessed() -> None:
    """Trigger cleaning, role-building, and EDA if processed data is missing."""
    if not ENRICHED_CSV.exists():
        print(f"{ENRICHED_CSV} missing; running preprocessing pipeline...")
        from ml.clean_and_enrich import clean_and_enrich
        from ml.build_roles import build_roles
        from ml.eda import run_eda

        clean_and_enrich()
        build_roles()
        run_eda()
    elif not ROLES_JSON.exists():
        from ml.build_roles import build_roles

        build_roles()


def train_pipeline(
    enriched_path: Path = ENRICHED_CSV,
    model_path: Path = MODEL_PATH,
) -> dict:
    ensure_preprocessed()

    df = pd.read_csv(enriched_path)
    corpus = df["feature_soup"].fillna("").astype(str).tolist()

    tfidf = TfidfVectorizer(
        ngram_range=(1, 2),
        max_features=TFIDF_MAX_FEATURES,
        stop_words="english",
    )
    tfidf_matrix = tfidf.fit_transform(corpus)

    n_comp = min(N_SVD_COMPONENTS, tfidf_matrix.shape[1] - 1, len(df) - 1)
    svd = TruncatedSVD(n_components=n_comp, random_state=RANDOM_STATE)
    svd_matrix = svd.fit_transform(tfidf_matrix)
    svd_norm = normalize(svd_matrix, norm="l2")

    nn = NearestNeighbors(metric="cosine", algorithm="brute")
    nn.fit(svd_norm)

    kmeans = KMeans(n_clusters=N_CLUSTERS, random_state=RANDOM_STATE, n_init=10)
    cluster_ids = kmeans.fit_predict(svd_norm)

    courses_df = df.copy()
    courses_df["cluster_id"] = cluster_ids.astype(int)

    explained_var = float(svd.explained_variance_ratio_.sum())
    artifact = {
        "tfidf": tfidf,
        "tfidf_matrix": tfidf_matrix,
        "svd": svd,
        "svd_matrix": svd_matrix,
        "svd_norm": svd_norm,
        "nn": nn,
        "kmeans": kmeans,
        "courses": courses_df,
        "metadata": {
            "random_state": RANDOM_STATE,
            "n_courses": int(len(courses_df)),
            "n_english": int((courses_df["language"] == "English").sum()),
            "tfidf_vocab_size": int(len(tfidf.vocabulary_)),
            "svd_components": int(n_comp),
            "svd_explained_variance": round(explained_var, 4),
            "n_clusters": int(N_CLUSTERS),
        },
    }

    model_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artifact, model_path, compress=3)
    return artifact


if __name__ == "__main__":
    art = train_pipeline()
    print(f"Saved trained recommender pipeline -> {MODEL_PATH}")
    print("Model metadata:", art["metadata"])
