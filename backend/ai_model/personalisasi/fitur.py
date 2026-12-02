"""Definisi fitur model personalisasi — dipakai BERSAMA oleh training (latih.py) dan aplikasi
(personalisasi_service.py) agar cara hitungnya identik (tidak ada *training–serving skew*).

Masukan per sesi adalah dict berkolom seperti dataset (docs/KAMUS_DATA_DATASET.md): snapshot fitur
(`jam_mulai`, `effort`, ...) + kolom mood. Nilai kosong boleh None atau NaN.
"""

import math
from typing import Any, Iterable, Optional

from app.services.dataset_service import KOLOM_MOOD

FITUR_A = [
    "jam_mulai", "jam_sin", "jam_cos", "hari", "akhir_pekan", "durasi_menit", "jam_sebelum_mulai",
    "effort_angka", "impact_angka", "effort_berat_malam", "durasi_estimasi_task",
    "sisa_hari_deadline", "deadline_kosong", "urutan_sesi_hari_itu", "jumlah_sesi_hari_itu",
    "riwayat_selesai", "riwayat_dilewati", "tingkat_selesai_riwayat", "riwayat_kosong",
    # riwayat panjang per user (riwayat_panjang) — sumber utama aspek "personal". Jumlah sesinya
    # (n_riwayat_user, n_jam_serupa) sengaja TIDAK jadi fitur: nilainya terus naik selama aplikasi dipakai,
    # sehingga setelah pengumpulan data akan di luar rentang data latih. Ketidakpastian user baru sudah
    # ditangani penghalusan PRIOR_N.
    "tingkat_user", "tingkat_jam_serupa",
]
FITUR_MOOD = [*KOLOM_MOOD, "mood_total", "mood_diisi"]
FITUR_B = FITUR_A + FITUR_MOOD

LEVEL = {"low": 1, "medium": 2, "high": 3}
JAM_MALAM = 21.0  # hipotesis docs/AI.md §2: task berat mulai jam 21.00 ke atas sering dilewati
JAM_SERUPA = 2.0  # sesi lain dianggap "jam serupa" bila jam mulainya berselisih ≤ 2 jam
PRIOR_N = 4       # penghalusan: tingkat = (selesai + PRIOR_N·0,5) / (n + PRIOR_N), agar user baru tidak ekstrem


def kosong(x: Any) -> bool:
    return x is None or (isinstance(x, float) and math.isnan(x))


def fitur_turunan(b: dict[str, Any]) -> dict[str, Any]:
    """Fitur yang dihitung dari kolom baris itu sendiri (tanpa melihat sesi lain)."""
    jam = float(b["jam_mulai"])
    sudut = 2 * math.pi * jam / 24
    mood = [b.get(k) for k in KOLOM_MOOD]
    return {
        "jam_sin": math.sin(sudut),
        "jam_cos": math.cos(sudut),
        "akhir_pekan": int(b["hari"] >= 5),
        "effort_angka": LEVEL.get(b.get("effort")),
        "impact_angka": LEVEL.get(b.get("impact")),
        "effort_berat_malam": int(b.get("effort") == "high" and jam >= JAM_MALAM),
        "deadline_kosong": int(kosong(b.get("sisa_hari_deadline"))),
        "riwayat_kosong": int(kosong(b.get("tingkat_selesai_riwayat"))),
        "mood_total": None if any(kosong(m) for m in mood) else float(sum(mood)),
    }


def tingkat_halus(selesai: int, n: int) -> float:
    return (selesai + PRIOR_N * 0.5) / (n + PRIOR_N)


def riwayat_panjang(lampau: Iterable[tuple[float, int]], jam_mulai: float) -> dict[str, Any]:
    """Fitur riwayat panjang dari sesi terkonfirmasi user yang sudah berakhir sebelum snapshot.

    lampau: (jam_mulai, label) tiap sesi lampau tersebut — label 1 = selesai, 0 = dilewati.
    """
    semua = [(j, int(l)) for j, l in lampau]
    serupa = [l for j, l in semua if abs(j - jam_mulai) <= JAM_SERUPA]
    return {
        "tingkat_user": tingkat_halus(sum(l for _, l in semua), len(semua)),
        "n_riwayat_user": len(semua),
        "tingkat_jam_serupa": tingkat_halus(sum(serupa), len(serupa)),
        "n_jam_serupa": len(serupa),
    }


def vektor(b: dict[str, Any], fitur: list[str]) -> list[Optional[float]]:
    """Nilai fitur berurutan (None untuk yang kosong) — masukan model."""
    return [None if kosong(b.get(f)) else float(b[f]) for f in fitur]
