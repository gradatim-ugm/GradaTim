"""Pipeline training model personalisasi (docs/AI.md §2 "Dua varian model" dan "Evaluasi").

Masukan: CSV ekspor (`scripts/ekspor_dataset.py`) atau tiruan (`sintetis.py`), kolom di
docs/KAMUS_DATA_DATASET.md. Yang dipakai hanya baris yang dikonfirmasi user (`label` terisi) dan punya
snapshot fitur.

- **Split berdasarkan waktu** (kolom `minggu`): minggu terakhir = uji, sebelumnya = latih. Semua
  transformasi (imputasi, skala) di-fit di data latih saja.
- **Varian A** (penjadwal): waktu + task + riwayat, tanpa kolom mood apa pun.
  **Varian B** (rekomendasi hari ini): A + 5 jawaban mood + `mood_diisi`.
- **Model:** logistic regression (mudah dijelaskan) dan gradient boosting.
- **Baseline:** (1) rata-rata penyelesaian tiap user di data latih, (2) heuristik rekomendasi yang dipakai
  sekarang (`mood_predictor.filter_tasks_by_capacity`: kecocokan effort/impact dengan kapasitas +
  urgensi deadline), dikalibrasi jadi peluang dengan logistic regression 1 fitur di data latih.

Jalankan dari folder backend:
    .\\venv\\Scripts\\python.exe -m ai_model.personalisasi.latih --data dataset_sintetis.csv
"""

import argparse
import math
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, ClassifierMixin
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from ai_model.mood_predictor import URGENCY_WEIGHT, urgency_score
from app.services.dataset_service import KOLOM_MOOD

VARIAN = ("A", "B")
MODEL = ("logistik", "gradient_boosting")
BASELINE = ("rata_rata_user", "heuristik")

# fitur turunan dihitung per baris tanpa melihat baris lain → aman dari kebocoran
FITUR_A = [
    "jam_mulai", "jam_sin", "jam_cos", "hari", "akhir_pekan", "durasi_menit", "jam_sebelum_mulai",
    "effort_angka", "impact_angka", "effort_berat_malam", "durasi_estimasi_task",
    "sisa_hari_deadline", "deadline_kosong", "urutan_sesi_hari_itu", "jumlah_sesi_hari_itu",
    "riwayat_selesai", "riwayat_dilewati", "tingkat_selesai_riwayat", "riwayat_kosong",
    # riwayat panjang per user (lihat tambah_riwayat_user) — sumber utama aspek "personal"
    "tingkat_user", "n_riwayat_user", "tingkat_jam_serupa", "n_jam_serupa",
]
FITUR_MOOD = [*KOLOM_MOOD, "mood_total", "mood_diisi"]
FITUR_B = FITUR_A + FITUR_MOOD
_LEVEL = {"low": 1, "medium": 2, "high": 3}
_KAPASITAS_DEFAULT = "MEDIUM"  # varian A: mood belum diketahui saat menjadwalkan
JAM_SERUPA = 2.0  # sesi lain dianggap "jam serupa" bila jam mulainya berselisih ≤ 2 jam
PRIOR_N = 4       # penghalusan: tingkat = (selesai + PRIOR_N·0,5) / (n + PRIOR_N), agar user baru tidak ekstrem


def muat_csv(path: Path | str) -> pd.DataFrame:
    """CSV dataset → DataFrame (sel kosong → NaN)."""
    return pd.read_csv(path)


def _tingkat_halus(selesai: int, n: int) -> float:
    return (selesai + PRIOR_N * 0.5) / (n + PRIOR_N)


def tambah_riwayat_user(df: pd.DataFrame) -> pd.DataFrame:
    """Fitur riwayat panjang per user, dihitung dari baris dataset lain milik user yang sama.

    Hanya sesi berlabel yang **sudah berakhir sebelum snapshot** sesi ini (snapshot = mulai −
    `jam_sebelum_mulai`) yang dihitung, jadi tidak ada informasi masa depan. Berbeda dengan
    `tingkat_selesai_riwayat` (7 hari), ini memakai seluruh riwayat dan membedakan jam:
    - tingkat_user / n_riwayat_user: tingkat selesai user (dihaluskan) dan jumlah sesi pembentuknya
    - tingkat_jam_serupa / n_jam_serupa: sama, hanya sesi yang jam mulainya berselisih ≤ JAM_SERUPA

    Asumsi: label sesi lampau dianggap sudah diketahui saat snapshot. Di aplikasi, konfirmasi bisa
    datang sampai 48 jam setelah sesi, jadi saat dipakai di penjadwal (T4) fitur dihitung dari status
    di database pada saat itu — sedikit lebih sedikit informasinya daripada di data latih.
    """
    d = df.copy()
    mulai = pd.to_datetime(d["tanggal"]) + pd.to_timedelta(d["jam_mulai"], unit="h")
    selesai_sesi = mulai + pd.to_timedelta(d["durasi_menit"], unit="m")
    snapshot = mulai - pd.to_timedelta(d["jam_sebelum_mulai"].fillna(0), unit="h")
    kolom = {k: np.full(len(d), np.nan) for k in ("tingkat_user", "n_riwayat_user",
                                                  "tingkat_jam_serupa", "n_jam_serupa")}
    for _, idx in d.groupby("user").indices.items():
        berlabel = idx[d["label"].to_numpy()[idx] == d["label"].to_numpy()[idx]]  # buang NaN
        akhir_l = selesai_sesi.to_numpy()[berlabel]
        jam_l = d["jam_mulai"].to_numpy()[berlabel]
        label_l = d["label"].to_numpy()[berlabel]
        for i in idx:
            lampau = akhir_l <= snapshot.iloc[i]
            serupa = lampau & (np.abs(jam_l - d["jam_mulai"].iat[i]) <= JAM_SERUPA)
            n, n_s = int(lampau.sum()), int(serupa.sum())
            kolom["n_riwayat_user"][i] = n
            kolom["tingkat_user"][i] = _tingkat_halus(int(label_l[lampau].sum()), n)
            kolom["n_jam_serupa"][i] = n_s
            kolom["tingkat_jam_serupa"][i] = _tingkat_halus(int(label_l[serupa].sum()), n_s)
    for k, v in kolom.items():
        d[k] = v
    return d


def siapkan(df: pd.DataFrame) -> pd.DataFrame:
    """Baris layak latih (berlabel + punya snapshot) beserta fitur turunannya.

    Riwayat per user dihitung dari dataset utuh (termasuk minggu uji) sebelum difilter; ini sah karena
    tiap baris hanya melihat sesi yang sudah berakhir sebelum snapshot-nya sendiri.
    """
    d = tambah_riwayat_user(df)
    d = d[d["label"].notna() & d["fitur_versi"].notna()].copy()
    d["label"] = d["label"].astype(int)
    sudut = 2 * math.pi * d["jam_mulai"] / 24
    d["jam_sin"] = np.sin(sudut)
    d["jam_cos"] = np.cos(sudut)
    d["akhir_pekan"] = (d["hari"] >= 5).astype(int)
    d["effort_angka"] = d["effort"].map(_LEVEL)
    d["impact_angka"] = d["impact"].map(_LEVEL)
    # hipotesis utama docs/AI.md §2: task berat di malam hari sering dilewati (interaksi untuk model linear)
    d["effort_berat_malam"] = ((d["effort"] == "high") & (d["jam_mulai"] >= 21)).astype(int)
    d["deadline_kosong"] = d["sisa_hari_deadline"].isna().astype(int)
    d["riwayat_kosong"] = d["tingkat_selesai_riwayat"].isna().astype(int)
    d["mood_total"] = d[KOLOM_MOOD].sum(axis=1, min_count=5)
    return d.reset_index(drop=True)


def bagi_waktu(d: pd.DataFrame, minggu_uji: int = 1) -> tuple[pd.DataFrame, pd.DataFrame]:
    """`minggu_uji` minggu terakhir = data uji; sisanya data latih."""
    minggu = sorted(d["minggu"].unique())
    if len(minggu) <= minggu_uji:
        raise ValueError(f"Butuh lebih dari {minggu_uji} minggu data, baru ada {len(minggu)}")
    batas = minggu[-minggu_uji]
    return d[d["minggu"] < batas].reset_index(drop=True), d[d["minggu"] >= batas].reset_index(drop=True)


def fitur_varian(varian: str) -> list[str]:
    if varian not in VARIAN:
        raise ValueError(f"Varian harus salah satu dari {VARIAN}")
    return FITUR_A if varian == "A" else FITUR_B


# ---------- baseline ----------

class RataRataUser(BaseEstimator, ClassifierMixin):
    """Peluang = tingkat penyelesaian user di data latih; user baru memakai rata-rata semua user."""

    def fit(self, d: pd.DataFrame, y: pd.Series) -> "RataRataUser":
        self.global_ = float(y.mean())
        self.per_user_ = y.groupby(d["user"].to_numpy()).mean().to_dict()
        self.classes_ = np.array([0, 1])
        return self

    def predict_proba(self, d: pd.DataFrame) -> np.ndarray:
        p = d["user"].map(self.per_user_).fillna(self.global_).to_numpy(dtype=float)
        return np.column_stack([1 - p, p])


def _kapasitas(mood_total: float) -> str:
    """Ambang kapasitas mood yang dipakai aplikasi sekarang (docs/AI.md §3)."""
    if math.isnan(mood_total):
        return _KAPASITAS_DEFAULT
    return "LOW" if mood_total <= 13 else "MEDIUM" if mood_total <= 18 else "HIGH"


def skor_heuristik(d: pd.DataFrame, pakai_mood: bool) -> np.ndarray:
    """Skor prioritas aturan yang ada sekarang (salinan rumus `filter_tasks_by_capacity`)."""
    skor = []
    for effort, impact, sisa, total in zip(d["effort_angka"].fillna(2), d["impact_angka"].fillna(2),
                                           d["sisa_hari_deadline"], d["mood_total"]):
        kapasitas = _kapasitas(total) if pakai_mood else _KAPASITAS_DEFAULT
        if kapasitas == "LOW":
            cocok = impact * 3 - effort * 2
        elif kapasitas == "MEDIUM":
            cocok = impact * 1.5 - effort * 0.5
        else:
            cocok = impact + effort
        hari = None if pd.isna(sisa) else int(sisa)
        skor.append(cocok + URGENCY_WEIGHT * urgency_score(hari, 0))
    return np.array(skor, dtype=float)


class Heuristik(BaseEstimator, ClassifierMixin):
    """Skor heuristik → peluang lewat logistic regression 1 fitur (di-fit di data latih)."""

    def __init__(self, pakai_mood: bool = False):
        self.pakai_mood = pakai_mood

    def fit(self, d: pd.DataFrame, y: pd.Series) -> "Heuristik":
        self.lr_ = LogisticRegression().fit(skor_heuristik(d, self.pakai_mood).reshape(-1, 1), y)
        self.classes_ = self.lr_.classes_
        return self

    def predict_proba(self, d: pd.DataFrame) -> np.ndarray:
        return self.lr_.predict_proba(skor_heuristik(d, self.pakai_mood).reshape(-1, 1))


# ---------- model ----------

class _PilihKolom(BaseEstimator):
    """Bungkus estimator sklearn agar menerima DataFrame utuh lalu memakai kolom tertentu saja."""

    def __init__(self, kolom: list[str], estimator: Any):
        self.kolom = kolom
        self.estimator = estimator

    def fit(self, d: pd.DataFrame, y: pd.Series) -> "_PilihKolom":
        self.estimator.fit(d[self.kolom], y)
        self.classes_ = self.estimator.classes_
        return self

    def predict_proba(self, d: pd.DataFrame) -> np.ndarray:
        return self.estimator.predict_proba(d[self.kolom])


def buat_model(nama: str, varian: str, seed: int = 0) -> Any:
    """Model atau baseline yang menerima DataFrame hasil `siapkan` (fit / predict_proba)."""
    kolom = fitur_varian(varian)
    if nama == "logistik":
        est = make_pipeline(SimpleImputer(strategy="median"), StandardScaler(),
                            LogisticRegression(C=1.0, max_iter=2000))
        return _PilihKolom(kolom, est)
    if nama == "gradient_boosting":
        # data kecil → pohon dangkal + regularisasi; NaN ditangani langsung oleh model
        est = HistGradientBoostingClassifier(max_depth=3, learning_rate=0.05, max_iter=200,
                                             min_samples_leaf=20, l2_regularization=1.0, random_state=seed)
        return _PilihKolom(kolom, est)
    if nama == "rata_rata_user":
        return RataRataUser()
    if nama == "heuristik":
        return Heuristik(pakai_mood=varian == "B")
    raise ValueError(f"Model tidak dikenal: {nama}")


@dataclass
class HasilVarian:
    varian: str
    latih: pd.DataFrame
    uji: pd.DataFrame
    model: dict[str, Any] = field(default_factory=dict)
    peluang: dict[str, np.ndarray] = field(default_factory=dict)  # peluang di data uji per model/baseline

    def auc(self) -> dict[str, Optional[float]]:
        y = self.uji["label"]
        if y.nunique() < 2:
            return {nama: None for nama in self.peluang}
        return {nama: round(float(roc_auc_score(y, p)), 4) for nama, p in self.peluang.items()}


def latih_varian(d: pd.DataFrame, varian: str, minggu_uji: int = 1, seed: int = 0) -> HasilVarian:
    """Latih semua model + baseline untuk satu varian di data latih, lalu prediksi data uji."""
    latih, uji = bagi_waktu(d, minggu_uji)
    hasil = HasilVarian(varian=varian, latih=latih, uji=uji)
    for nama in (*MODEL, *BASELINE):
        model = buat_model(nama, varian, seed).fit(latih, latih["label"])
        hasil.model[nama] = model
        hasil.peluang[nama] = model.predict_proba(uji)[:, 1]
    return hasil


def latih_semua(df: pd.DataFrame, minggu_uji: int = 1, seed: int = 0) -> dict[str, HasilVarian]:
    d = siapkan(df)
    return {v: latih_varian(d, v, minggu_uji, seed) for v in VARIAN}


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data", type=Path, required=True, help="CSV hasil ekspor atau sintetis")
    parser.add_argument("--minggu-uji", type=int, default=1)
    parser.add_argument("--seed", type=int, default=0)
    args = parser.parse_args()

    hasil = latih_semua(muat_csv(args.data), args.minggu_uji, args.seed)
    for v, h in hasil.items():
        print(f"Varian {v}: latih {len(h.latih)} sesi, uji {len(h.uji)} sesi "
              f"(minggu uji mulai {h.uji['minggu'].min()})")
        for nama, auc in sorted(h.auc().items(), key=lambda x: -(x[1] or 0)):
            jenis = "baseline" if nama in BASELINE else "model"
            print(f"  {nama:<18} {jenis:<8} ROC-AUC {auc}")


if __name__ == "__main__":
    main()
