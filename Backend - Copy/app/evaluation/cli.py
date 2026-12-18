"""Command line for offline evaluation."""

import argparse
import json

import pandas as pd

from app.evaluation.pipeline import evaluate_single_image, evaluate_temporal, evaluate_visit_aggregation
from app.evaluation.splitting import assert_no_sequence_leakage, split_sequences


def persist_result(name: str, result: dict, notes: str | None) -> str:
    """Store an evaluation run. This is research data, not a farmer prediction."""
    from app.db.models import EvaluationRun
    from app.db.session import session_factory

    db = session_factory()()
    metrics = {
        key: result[key]
        for key in ("accuracy", "macro_precision", "macro_recall", "macro_f1")
        if key in result
    }
    try:
        run = EvaluationRun(
            name=name,
            approach=result["approach"],
            split_strategy=result.get("split_strategy", "unspecified"),
            metrics=metrics,
            class_metrics=result.get("class_metrics", {}),
            confusion_matrix=result.get("confusion_matrix", {}),
            consistency=result.get("consistency"),
            notes=notes,
        )
        db.add(run)
        db.commit()
        return run.id
    finally:
        db.close()


def main(argv: list[str] | None = None) -> None:
    """Evaluate a manifest or prediction table supplied by the researcher."""
    parser = argparse.ArgumentParser(description="Offline wheat-disease evaluation. No predictions are invented.")
    parser.add_argument("--manifest", help="CSV with a sequence_id column, used for a leakage-free split check.")
    parser.add_argument("--predictions", help="CSV of labels and predictions to score.")
    parser.add_argument("--approach", choices=["single_image", "visit_aggregation", "temporal"], default="single_image")
    parser.add_argument("--aggregation", choices=["mean_probability", "majority_vote"], default="mean_probability")
    parser.add_argument("--test-size", type=float, default=0.2)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--persist", action="store_true", help="Store the metrics in the application database.")
    parser.add_argument("--name", default="offline-evaluation")
    parser.add_argument("--notes", default=None)
    args = parser.parse_args(argv)

    if args.manifest:
        frame = pd.read_csv(args.manifest)
        if "sequence_id" not in frame.columns:
            raise SystemExit("The manifest must contain sequence_id.")
        train_ids, test_ids = split_sequences(frame["sequence_id"].astype(str).tolist(), args.test_size, args.seed)
        assert_no_sequence_leakage(train_ids, test_ids)
        print(json.dumps({
            "split_strategy": "sequence_level",
            "train_sequences": sorted(train_ids),
            "test_sequences": sorted(test_ids),
            "overlap": [],
        }, indent=2))

    if not args.predictions:
        return
    frame = pd.read_csv(args.predictions)
    if args.approach == "single_image":
        result = evaluate_single_image(frame)
    elif args.approach == "visit_aggregation":
        result = evaluate_visit_aggregation(frame, args.aggregation)
    else:
        result = evaluate_temporal(frame)
    if args.persist:
        result["stored_id"] = persist_result(args.name, result, args.notes)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
