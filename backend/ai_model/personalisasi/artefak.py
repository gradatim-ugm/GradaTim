"""Artefak model personalisasi: logistic regression terlatih disimpan sebagai JSON (median imputasi,
mean & skala standardisasi, koefisien). Aplikasi menghitung peluang dengan Python biasa — server tidak
perlu sklearn/pandas dan modelnya mudah diperiksa/dijelaskan.

Hanya logistic regression yang diekspor (docs/AI.md §2: mudah dijelaskan). File: `model_A.json`
(penjadwal) dan `model_B.json` (rekomendasi hari ini).
"""

import json
import math
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Optional

from ai_model.personalisasi.fitur import vektor
from app.services.jadwal_service import VERSI_FITUR

VERSI_ARTEFAK = 1


@dataclass(frozen=True)
class ModelPersonalisasi:
    varian: str
    fitur: list[str]
    median: list[float]
    mean: list[float]
    skala: list[float]
    koefisien: list[float]
    intersep: float
    versi_fitur: int = VERSI_FITUR
    versi_artefak: int = VERSI_ARTEFAK
    dilatih_pada: str = ""
    n_latih: int = 0
    data_tiruan: bool = False
    catatan: str = ""

    def peluang(self, baris: dict[str, Any]) -> float:
        """Peluang sesi dikerjakan, 0–1. `baris` berisi semua nama di `fitur` (None/NaN = kosong)."""
        z = self.intersep
        for x, med, mu, sd, w in zip(vektor(baris, self.fitur), self.median, self.mean, self.skala, self.koefisien):
            nilai = med if x is None else x
            z += w * (nilai - mu) / (sd or 1.0)
        return 1 / (1 + math.exp(-z))

    def ke_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def dari_dict(cls, data: dict[str, Any]) -> "ModelPersonalisasi":
        if data.get("versi_artefak") != VERSI_ARTEFAK:
            raise ValueError(f"Versi artefak {data.get('versi_artefak')} tidak didukung (butuh {VERSI_ARTEFAK})")
        panjang = {len(data[k]) for k in ("fitur", "median", "mean", "skala", "koefisien")}
        if len(panjang) != 1:
            raise ValueError("Panjang fitur/median/mean/skala/koefisien tidak sama")
        return cls(**data)


def dari_pipeline(pembungkus: Any, varian: str, n_latih: int, dilatih_pada: str,
                  data_tiruan: bool = False, catatan: str = "") -> ModelPersonalisasi:
    """Ambil parameter dari model `logistik` buatan latih.buat_model (SimpleImputer → StandardScaler → LR)."""
    imputer, scaler, lr = pembungkus.estimator
    return ModelPersonalisasi(
        varian=varian,
        fitur=list(pembungkus.kolom),
        median=[float(v) for v in imputer.statistics_],
        mean=[float(v) for v in scaler.mean_],
        skala=[float(v) for v in scaler.scale_],
        koefisien=[float(v) for v in lr.coef_[0]],
        intersep=float(lr.intercept_[0]),
        dilatih_pada=dilatih_pada,
        n_latih=n_latih,
        data_tiruan=data_tiruan,
        catatan=catatan,
    )


def simpan(model: ModelPersonalisasi, folder: Path) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"model_{model.varian}.json"
    path.write_text(json.dumps(model.ke_dict(), indent=2, ensure_ascii=False), encoding="utf-8")
    return path


def muat(path: Path) -> Optional[ModelPersonalisasi]:
    """None bila file tidak ada."""
    if not path.exists():
        return None
    return ModelPersonalisasi.dari_dict(json.loads(path.read_text(encoding="utf-8")))
