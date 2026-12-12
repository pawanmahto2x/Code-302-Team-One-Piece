"""End-to-end ML pipeline orchestrator: clean_and_enrich -> build_roles -> eda -> train -> evaluate."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from ml.build_roles import build_roles
from ml.clean_and_enrich import clean_and_enrich
from ml.eda import run_eda
from ml.evaluate import print_ablation_table, run_evaluation
from ml.train import train_pipeline


def run_all() -> None:
    print("[1/5] Running clean_and_enrich...")
    df = clean_and_enrich()
    print(f"      Enriched courses: {len(df)} rows x {df.shape[1]} cols")

    print("[2/5] Running build_roles...")
    roles = build_roles()
    print(f"      Built {len(roles)} career roles")

    print("[3/5] Running eda...")
    eda_res = run_eda()
    print(f"      Generated {len(eda_res['figures'])} figures and {len(eda_res['insights'])} insights")

    print("[4/5] Running train_pipeline...")
    art = train_pipeline()
    print(f"      Trained pipeline metadata: {art['metadata']}")

    print("[5/5] Running evaluate...")
    eval_rep = run_evaluation()
    print_ablation_table(eval_rep)


if __name__ == "__main__":
    run_all()
