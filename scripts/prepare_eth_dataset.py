import csv
import re
from datetime import datetime
from pathlib import Path
from PIL import Image, ImageOps

PROJECT_ROOT = Path(__file__).resolve().parent.parent
ETH_RAW_DIR = PROJECT_ROOT / "datasets" / "raw_downloads" / "eth_raw"
OUT_DIR = PROJECT_ROOT / "datasets" / "eth_longitudinal_data"
SELECTED_CSV = PROJECT_ROOT / "selected_54_sequences.csv"
SEQ_MANIFEST_CSV = OUT_DIR / "eth_sequences_manifest.csv"
FRAME_MANIFEST_CSV = OUT_DIR / "eth_frames_manifest.csv"

IMG_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
TARGET_SIZE = (224, 224)
TS_PATTERN = re.compile(r"^(\d{8})_(\d{6})_")


def parse_timestamp(filename: str):
    match = TS_PATTERN.match(filename)
    if not match:
        return None
    try:
        return datetime.strptime(f"{match.group(1)}_{match.group(2)}", "%Y%m%d_%H%M%S")
    except ValueError:
        return None


def get_sorted_frames(seq_dir: Path):
    crop_dir = seq_dir / "crop"
    source_dir = crop_dir if crop_dir.is_dir() else seq_dir
    frames = [
        p for p in source_dir.iterdir()
        if p.is_file() and p.suffix.lower() in IMG_EXTS
    ]
    return sorted(
        frames,
        key=lambda p: (
            parse_timestamp(p.name) is None,
            parse_timestamp(p.name) or datetime.max,
            p.name.lower(),
        ),
    )


def load_selected_sequences():
    if SELECTED_CSV.is_file():
        with SELECTED_CSV.open("r", newline="", encoding="utf-8-sig") as f:
            rows = list(csv.DictReader(f))
        if rows:
            return rows

    return [
        {"sequence_id": p.name}
        for p in sorted(ETH_RAW_DIR.iterdir(), key=lambda x: x.name)
        if p.is_dir()
    ]


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    sequences = load_selected_sequences()

    seq_summary_rows = []
    frame_manifest_rows = []
    missing_sequences = []
    total_saved = 0

    for seq_idx, row in enumerate(sequences, start=1):
        seq_id = (row.get("sequence_id") or "").strip()
        if not seq_id:
            continue

        seq_dir = ETH_RAW_DIR / seq_id
        if not seq_dir.is_dir():
            missing_sequences.append(seq_id)
            continue

        frames = get_sorted_frames(seq_dir)
        out_seq_dir = OUT_DIR / seq_id
        out_seq_dir.mkdir(parents=True, exist_ok=True)

        saved_count = 0
        timestamps = []

        for frame_idx, src_path in enumerate(frames):
            ts = parse_timestamp(src_path.name)
            ts_str = ts.isoformat(sep=" ") if ts else ""
            if ts:
                timestamps.append(ts)

            out_name = f"{frame_idx:03d}_{src_path.stem}.jpg"
            out_path = out_seq_dir / out_name

            try:
                with Image.open(src_path) as img:
                    img = ImageOps.exif_transpose(img).convert("RGB")
                    resized = img.resize(TARGET_SIZE, Image.Resampling.BILINEAR)
                    resized.save(out_path, format="JPEG", quality=92)

                saved_count += 1
                frame_manifest_rows.append({
                    "sequence_id": seq_id,
                    "plot_UID": row.get("plot_UID", ""),
                    "genotype_name": row.get("genotype_name", ""),
                    "fungicide_treatment": row.get("fungicide_treatment", ""),
                    "inoculation_treatment": row.get("inoculation_treatment", ""),
                    "trt": row.get("trt", ""),
                    "frame_index": frame_idx,
                    "timestamp": ts_str,
                    "source_file": src_path.name,
                    "relative_path": str(out_path.relative_to(PROJECT_ROOT)).replace("\\", "/"),
                })
            except Exception as exc:
                print(f"[WARN] Failed on {src_path}: {exc}")

        total_saved += saved_count
        enriched = dict(row)
        enriched["frame_count"] = saved_count
        enriched["first_timestamp"] = timestamps[0].isoformat(sep=" ") if timestamps else ""
        enriched["last_timestamp"] = timestamps[-1].isoformat(sep=" ") if timestamps else ""
        enriched["output_dir"] = str(out_seq_dir.relative_to(PROJECT_ROOT)).replace("\\", "/")
        seq_summary_rows.append(enriched)

        if seq_idx % 10 == 0 or seq_idx == len(sequences):
            print(f"[{seq_idx}/{len(sequences)}] {seq_id}: {saved_count} frames saved")

    if seq_summary_rows:
        with SEQ_MANIFEST_CSV.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=list(seq_summary_rows[0].keys()))
            writer.writeheader()
            writer.writerows(seq_summary_rows)

    if frame_manifest_rows:
        with FRAME_MANIFEST_CSV.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=list(frame_manifest_rows[0].keys()))
            writer.writeheader()
            writer.writerows(frame_manifest_rows)

    print("\n--- ETH Dataset Preparation Complete ---")
    print(f"Sequences processed : {len(seq_summary_rows)}")
    print(f"Total 224x224 frames: {total_saved}")
    print(f"Sequence manifest   : {SEQ_MANIFEST_CSV}")
    print(f"Frame manifest      : {FRAME_MANIFEST_CSV}")
    if missing_sequences:
        print(f"Missing folders ({len(missing_sequences)}): {missing_sequences}")


if __name__ == "__main__":
    main()