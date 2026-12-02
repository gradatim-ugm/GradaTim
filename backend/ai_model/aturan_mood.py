"""Aturan if-else kapasitas mood (baseline model mood).

Total skor 5 jawaban (5–25): ≤13 LOW, 14–18 MEDIUM, ≥19 HIGH — ambang yang sama dengan yang dipakai
`generate_data.py` untuk membuat label data sintetis model lama.

Kelas ini meniru antarmuka model sklearn (`predict`, `predict_proba`, `classes_`) supaya bisa disimpan sebagai
`mood_model.pkl` dan dipakai `mood_predictor.py` tanpa perubahan, bila data survei menunjukkan model ML belum
lebih baik dari aturan ini (lihat `latih_mood_survei.py`). Sengaja hanya bergantung pada numpy: backend produksi
tidak memasang pandas/sklearn-training.
"""

import numpy as np

AMBANG_LOW = 13
AMBANG_MEDIUM = 18


def kelas_dari_total(total) -> np.ndarray:
    total = np.asarray(total)
    return np.where(total <= AMBANG_LOW, 0, np.where(total <= AMBANG_MEDIUM, 1, 2)).astype(int)


class AturanSkor:
    """Input: matriks (n, 6) = 5 jawaban + total_score (urutan FEATURE_COLUMNS). Total dihitung ulang dari 5 jawaban."""

    classes_ = np.array([0, 1, 2])

    def predict(self, X) -> np.ndarray:
        X = np.asarray(X, dtype=float)
        return kelas_dari_total(X[:, :5].sum(axis=1))

    def predict_proba(self, X) -> np.ndarray:
        return np.eye(3)[self.predict(X)]
