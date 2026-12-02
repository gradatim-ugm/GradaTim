"""Ekspor dataset model personalisasi ke CSV + cetak ringkasannya (docs/AI.md §2).

Jalankan dari folder backend (memakai DATABASE_URL di .env):
    .\\venv\\Scripts\\python.exe scripts\\ekspor_dataset.py
    .\\venv\\Scripts\\python.exe scripts\\ekspor_dataset.py --keluaran data.csv --sampai 2026-12-01T00:00

Arti tiap kolom: docs/KAMUS_DATA_DATASET.md. Untuk training, pakai baris yang kolom `label`-nya terisi.
"""

import argparse
import sys
from datetime import datetime
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))
sys.stdout.reconfigure(encoding="utf-8")

import app.models  # noqa: E402,F401 — daftarkan semua tabel
from app.core import waktu  # noqa: E402
from app.db.session import SessionLocal  # noqa: E402
from app.services.dataset_service import baris_dataset, ringkasan, teks_ringkasan, tulis_csv  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--keluaran", type=Path, default=Path("dataset_personalisasi.csv"))
    parser.add_argument("--sampai", type=datetime.fromisoformat, default=None,
                        help="hanya sesi yang berakhir paling lambat waktu ini (WIB); default sekarang")
    args = parser.parse_args()

    sampai = args.sampai or waktu.sekarang()
    with SessionLocal() as db:
        baris = baris_dataset(db, sampai)
    tulis_csv(baris, args.keluaran)
    print(f"{len(baris)} baris → {args.keluaran.resolve()} (sesi berakhir s.d. {sampai:%Y-%m-%d %H:%M})\n")
    print(teks_ringkasan(ringkasan(baris)))


if __name__ == "__main__":
    main()
