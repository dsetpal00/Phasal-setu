from pathlib import Path
import matplotlib.pyplot as plt
import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parent.parent
ETH_DIR = PROJECT_ROOT / "datasets" / "eth_longitudinal_data"
FRAMES_CSV = ETH_DIR / "eth_frame_predictions.csv"
SUMMARY_CSV = ETH_DIR / "eth_longitudinal_summary.csv"
OUT_DIR = PROJECT_ROOT / "results"


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    frames_df = pd.read_csv(FRAMES_CSV)
    summary_df = pd.read_csv(SUMMARY_CSV)

    # Use existing 'trt' column if present; merge only if missing
    if "trt" not in frames_df.columns:
        merged = frames_df.merge(summary_df[["sequence_id", "trt"]], on="sequence_id", how="left")
    else:
        merged = frames_df.copy()

    # 1. Mean disease severity trajectory across frame_index by treatment
    traj = (
        merged.groupby(["trt", "frame_index"])["disease_severity_score"]
        .mean()
        .reset_index()
    )
    plt.figure(figsize=(8, 5))
    for trt, grp in traj.groupby("trt"):
        plt.plot(grp["frame_index"], grp["disease_severity_score"], marker="o", label=trt)
    plt.title("Mean Disease Severity Progression by Treatment")
    plt.xlabel("Frame Index (Time Step)")
    plt.ylabel("Mean Disease Severity Score (1 - P(Healthy))")
    plt.legend(title="Treatment")
    plt.grid(True, alpha=0.3)
    plt.tight_layout()
    plt.savefig(OUT_DIR / "severity_progression_by_trt.png", dpi=200)
    plt.close()

    # 2. Normalized progression & dominant disease counts by treatment
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.5))

    norm_means = summary_df.groupby("trt")["normalized_progression"].mean().sort_values(ascending=False)
    norm_means.plot(kind="bar", ax=axes[0], color="#2b6cb0", edgecolor="black")
    axes[0].set_title("Mean Normalized Progression by Treatment")
    axes[0].set_ylabel("Normalized Progression (0 to 1)")
    axes[0].set_xlabel("Treatment")
    axes[0].tick_params(axis="x", rotation=0)
    axes[0].grid(axis="y", alpha=0.3)

    ct = pd.crosstab(summary_df["trt"], summary_df["dominant_disease"])
    ct.plot(kind="bar", stacked=True, ax=axes[1], colormap="Set2", edgecolor="black")
    axes[1].set_title("Dominant Disease Count by Treatment")
    axes[1].set_ylabel("Number of Sequences")
    axes[1].set_xlabel("Treatment")
    axes[1].tick_params(axis="x", rotation=0)
    axes[1].legend(title="Dominant Disease")

    plt.tight_layout()
    plt.savefig(OUT_DIR / "treatment_comparison_summary.png", dpi=200)
    plt.close()

    # 3. Export clean summary table CSV
    report_table = (
        summary_df.groupby("trt")
        .agg(
            sequences=("sequence_id", "count"),
            septoria_plots=("dominant_disease", lambda s: (s == "Septoria").sum()),
            brown_rust_plots=("dominant_disease", lambda s: (s == "Brown_Rust").sum()),
            mean_initial_severity=("initial_severity", "mean"),
            mean_final_severity=("final_severity", "mean"),
            mean_severity_delta=("severity_delta", "mean"),
            mean_normalized_progression=("normalized_progression", "mean"),
            mean_audpc=("mean_audpc_severity", "mean"),
            onset_detected_plots=("onset_frame_index", lambda s: (s >= 0).sum()),
        )
        .round(4)
        .reset_index()
    )
    report_table.to_csv(OUT_DIR / "treatment_summary_table.csv", index=False)

    print(f"Saved charts and summary table to: {OUT_DIR}")


if __name__ == "__main__":
    main()