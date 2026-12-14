"""Inspect an extracted ETH SYMPATHIQUE dataset and optionally inventory it in PostgreSQL.

Usage:
  python inspect_eth_dataset.py --root "D:/datasets/eth_sample" --output "eth_report"

Optional PostgreSQL:
  pip install "sqlalchemy>=2" "psycopg[binary]"
  set DATABASE_URL=postgresql+psycopg://postgres:YOUR_PASSWORD@localhost:5432/wheat_monitoring

Optional RDS inspection:
  pip install pyreadr

The script inventories files, inspects image dimensions, samples CSV/TSV/JSON/RDS
metadata, and reports folder/filename clues. It does not infer disease labels,
train a model, or modify the source dataset.
"""
import argparse
import csv
import json
import os
import re
from collections import Counter
from datetime import datetime
from pathlib import Path

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".tif", ".tiff", ".bmp", ".webp"}
TABLE_EXTS = {".csv", ".tsv"}
RDS_EXTS = {".rds"}


def size_text(n):
    x = float(n)
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if x < 1024 or unit == "TB":
            return f"{x:.2f} {unit}"
        x /= 1024


def rel(path, root):
    return str(path.relative_to(root)).replace("\\", "/")


def scan(root):
    rows = []
    for p in root.rglob("*"):
        if p.is_file():
            try:
                s = p.stat()
                rows.append({
                    "relative_path": rel(p, root),
                    "extension": p.suffix.lower(),
                    "size_bytes": s.st_size,
                    "modified_time": datetime.fromtimestamp(s.st_mtime).isoformat(timespec="seconds")
                })
            except OSError as e:
                print(f"[WARN] {p}: {e}")
    return rows


def inspect_images(root, files):
    try:
        from PIL import Image
    except ImportError:
        print("Install Pillow to inspect image dimensions: pip install Pillow")
        return []
    rows = []
    paths = [root / f["relative_path"] for f in files if f["extension"] in IMAGE_EXTS]
    for i, p in enumerate(paths, 1):
        row = {"relative_path": rel(p, root), "filename": p.name,
               "extension": p.suffix.lower(), "size_bytes": p.stat().st_size}
        try:
            with Image.open(p) as im:
                row.update(width=im.width, height=im.height, format=im.format, mode=im.mode)
        except Exception as e:
            row["error"] = str(e)
        rows.append(row)
        if i % 500 == 0:
            print(f"  inspected {i}/{len(paths)} images")
    return rows


def inspect_table(path, root):
    out = {"relative_path": rel(path, root)}
    try:
        import pandas as pd
        sep = "\t" if path.suffix.lower() == ".tsv" else None
        df = pd.read_csv(path, sep=sep, engine="python" if sep is None else "c",
                         nrows=100000)
        out["columns"] = [str(c) for c in df.columns]
        out["rows_loaded"] = len(df)
        out["dtypes"] = {str(k): str(v) for k, v in df.dtypes.items()}
        out["sample_rows"] = df.head(5).fillna("").astype(str).to_dict("records")
        out["row_count_note"] = "At most 100,000 rows loaded for safety."
    except Exception as e:
        out["error"] = str(e)
    return out


def inspect_rds(path, root):
    out = {"relative_path": rel(path, root)}
    try:
        import pyreadr
        objects = pyreadr.read_r(str(path))
        out["status"] = "read_successfully"
        out["objects"] = {}
        for name, obj in objects.items():
            info = {"type": type(obj).__name__}
            if hasattr(obj, "shape"):
                info["shape"] = list(obj.shape)
            if hasattr(obj, "columns"):
                info["columns"] = [str(c) for c in obj.columns]
                info["sample_rows"] = obj.head(3).fillna("").astype(str).to_dict("records")
            out["objects"][str(name)] = info
    except ImportError:
        out["status"] = "pyreadr_missing; install with pip install pyreadr"
    except Exception as e:
        out["status"] = "read_failed"
        out["error"] = str(e)
    return out


def save_csv(path, rows):
    if not rows:
        return
    columns = sorted({k for row in rows for k in row})
    with path.open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=columns)
        writer.writeheader()
        writer.writerows(rows)


def store_postgres(url, files, images):
    try:
        from sqlalchemy import create_engine, text
    except ImportError as e:
        raise RuntimeError('Install PostgreSQL packages: pip install "sqlalchemy>=2" "psycopg[binary]"') from e
    engine = create_engine(url)
    with engine.begin() as conn:
        conn.execute(text("""CREATE TABLE IF NOT EXISTS eth_file_inventory (
            relative_path TEXT PRIMARY KEY, extension TEXT, size_bytes BIGINT, modified_time TEXT)"""))
        conn.execute(text("""CREATE TABLE IF NOT EXISTS eth_image_inventory (
            relative_path TEXT PRIMARY KEY, filename TEXT, extension TEXT,
            width INTEGER, height INTEGER, format TEXT, mode TEXT, size_bytes BIGINT, error TEXT)"""))
        for r in files:
            conn.execute(text("""INSERT INTO eth_file_inventory
                (relative_path, extension, size_bytes, modified_time)
                VALUES (:relative_path, :extension, :size_bytes, :modified_time)
                ON CONFLICT (relative_path) DO UPDATE SET extension=EXCLUDED.extension,
                size_bytes=EXCLUDED.size_bytes, modified_time=EXCLUDED.modified_time"""), r)
        for r in images:
            item = {k: r.get(k) for k in (
                "relative_path", "filename", "extension", "width", "height",
                "format", "mode", "size_bytes", "error")}
            conn.execute(text("""INSERT INTO eth_image_inventory
                (relative_path, filename, extension, width, height, format, mode, size_bytes, error)
                VALUES (:relative_path, :filename, :extension, :width, :height,
                :format, :mode, :size_bytes, :error)
                ON CONFLICT (relative_path) DO UPDATE SET filename=EXCLUDED.filename,
                extension=EXCLUDED.extension, width=EXCLUDED.width, height=EXCLUDED.height,
                format=EXCLUDED.format, mode=EXCLUDED.mode, size_bytes=EXCLUDED.size_bytes,
                error=EXCLUDED.error"""), item)
    engine.dispose()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", required=True, help="Folder containing the extracted dataset")
    ap.add_argument("--output", default="eth_dataset_report")
    ap.add_argument("--database-url", default=os.getenv("DATABASE_URL"))
    args = ap.parse_args()
    root = Path(args.root).expanduser().resolve()
    output = Path(args.output).expanduser().resolve()
    if not root.is_dir():
        raise SystemExit(f"Dataset folder not found: {root}")
    output.mkdir(parents=True, exist_ok=True)

    print("[1/4] Scanning files...")
    files = scan(root)
    print("[2/4] Inspecting images...")
    images = inspect_images(root, files)
    print("[3/4] Inspecting metadata files...")
    tables, json_files, rds_files = [], [], []
    for f in files:
        p = root / f["relative_path"]
        if f["extension"] in TABLE_EXTS:
            tables.append(inspect_table(p, root))
        elif f["extension"] == ".json":
            try:
                obj = json.loads(p.read_text(encoding="utf-8"))
                json_files.append({"relative_path": f["relative_path"],
                                   "type": type(obj).__name__,
                                   "keys": list(obj)[:100] if isinstance(obj, dict) else None,
                                   "list_length": len(obj) if isinstance(obj, list) else None})
            except Exception as e:
                json_files.append({"relative_path": f["relative_path"], "error": str(e)})
        elif f["extension"] in RDS_EXTS:
            rds_files.append(inspect_rds(p, root))

    parent_counts = Counter(str(Path(r["relative_path"]).parent) for r in images)
    date_re = re.compile(r"(20\\d{2}[-_]?\\d{2}[-_]?\\d{2}|\\d{8})")
    date_like = sum(bool(date_re.search(r["filename"])) for r in images)
    report = {
        "dataset_root": str(root),
        "created_at": datetime.now().isoformat(timespec="seconds"),
        "summary": {
            "file_count": len(files),
            "total_size_bytes": sum(f["size_bytes"] for f in files),
            "total_size_human": size_text(sum(f["size_bytes"] for f in files)),
            "extension_counts": dict(Counter(f["extension"] or "[none]" for f in files)),
            "image_count": len(images),
            "csv_tsv_count": len(tables),
            "rds_count": len(rds_files)
        },
        "image_folder_counts": [{"folder": k, "images": v} for k, v in parent_counts.most_common(40)],
        "filenames_with_date_like_pattern": date_like,
        "tabular_files": tables,
        "json_files": json_files,
        "rds_files": rds_files,
        "cautions": [
            "Folder/filename patterns are clues, not verified leaf IDs or labels.",
            "Do not assume PNG masks represent lesions; verify their meaning in documentation.",
            "Do not infer categorical disease labels from numerical damage measurements.",
            "For ML evaluation, keep all observations of a leaf/sequence in one split."
        ]
    }
    print("[4/4] Saving report and optional PostgreSQL inventory...")
    (output / "analysis_report.json").write_text(json.dumps(report, indent=2, default=str), encoding="utf-8")
    save_csv(output / "file_inventory.csv", files)
    save_csv(output / "image_inventory.csv", images)
    if args.database_url:
        store_postgres(args.database_url, files, images)
        print("PostgreSQL inventory tables updated.")
    else:
        print("No DATABASE_URL supplied; PostgreSQL step skipped.")

    print("\\n=== DATASET SUMMARY ===")
    print(f"Files: {len(files)} | Images: {len(images)}")
    print(f"Total size: {report['summary']['total_size_human']}")
    print(f"CSV/TSV: {len(tables)} | RDS: {len(rds_files)}")
    print(f"Reports saved to: {output}")
    print("Open analysis_report.json and share it for interpretation.")


if __name__ == "__main__":
    main()
