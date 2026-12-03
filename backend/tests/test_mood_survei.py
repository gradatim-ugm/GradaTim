"""Pelatihan model mood dari survei (ai_model/latih_mood_survei.py): baca CSV Google Form, label, metrik,
keputusan layak, dan file model yang bisa dipakai mood_predictor."""

import json

import joblib
import numpy as np
import pandas as pd
import pytest
from sklearn.metrics import balanced_accuracy_score, f1_score

from ai_model import latih_mood_survei as S
from ai_model.aturan_mood import AturanSkor, kelas_dari_total

pytest.importorskip("matplotlib")


@pytest.fixture(scope="module")
def csv(tmp_path_factory):
    path = tmp_path_factory.mktemp("survei") / "survei_tiruan.csv"
    S.buat_csv_tiruan(path, n=60, seed=1)
    return path


@pytest.fixture(scope="module")
def hasil(csv):
    df, info = S.muat_survei(csv)
    laporan, P = S.evaluasi(df, n_ulang=3, n_bootstrap=100)
    return df, info, laporan, P


def test_aturan_sama_dengan_ambang_lama():
    assert kelas_dari_total([5, 13, 14, 18, 19, 25]).tolist() == [0, 0, 1, 1, 2, 2]
    X = np.array([[1, 1, 1, 1, 1, 5], [3, 3, 3, 3, 3, 15], [5, 5, 5, 5, 5, 25]])
    assert AturanSkor().predict(X).tolist() == [0, 1, 2]
    assert AturanSkor().predict_proba(X).sum(axis=1).tolist() == [1, 1, 1]


def test_label_dari_selesai():
    assert S.label_dari_selesai([0, 2, 3, 4, 5, 6]).tolist() == [0, 0, 1, 1, 2, 2]


def test_baca_csv_google_form_dan_pembersihan(tmp_path):
    kolom = ["Timestamp", *(S.TEKS_FORM[k] for k in [*S.KOLOM_JAWABAN, "rencana", "selesai", "kegiatan"])]
    baris = [
        ["02/12/2026 20:00:00", 4, 4, 5, 3, 4, "6 atau lebih", "5", "Kuliah"],  # valid, HIGH
        ["02/12/2026 20:01:00", 2, 2, 1, 2, 2, "3", "3", ""],  # valid, MEDIUM tersensor (semua rencana selesai)
        ["02/12/2026 20:02:00", 3, 3, 3, 3, 3, "2", "4", "Kerja"],  # selesai > rencana
        ["02/12/2026 20:03:00", 3, 3, 3, 3, 3, "0", "0", "Libur"],  # tidak ada rencana
        ["02/12/2026 20:04:00", 3, "", 3, 3, 3, "3", "1", ""],  # kosong
        ["02/12/2026 20:05:00", 3, 3, 3, 3, 3, "banyak", "1", ""],  # teks bebas
    ]
    path = tmp_path / "s.csv"
    pd.DataFrame(baris, columns=kolom).to_csv(path, index=False)
    df, info = S.muat_survei(path)
    assert info["n_mentah"] == 6 and info["n_bersih"] == 2
    assert info["dibuang"] == {"kosong / tidak terbaca": 2, "jawaban mood di luar 1–5": 0,
                               "selesai > rencana": 1, "tidak merencanakan apa pun (rencana 0)": 1}
    assert df["label"].tolist() == [2, 1] and df["tersensor"].tolist() == [False, True]
    assert df["total_score"].tolist() == [20, 9] and df["rencana"].tolist() == [6, 3]
    assert info["rentang_waktu"][0].startswith("2026-12-02")


def test_kolom_wajib_hilang(tmp_path):
    path = tmp_path / "s.csv"
    pd.DataFrame({"Timestamp": ["x"], "Seberapa fokus kamu hari ini?": [3]}).to_csv(path, index=False)
    with pytest.raises(ValueError, match="tenang"):
        S.muat_survei(path)


def test_metrik_sama_dengan_sklearn():
    rng = np.random.default_rng(0)
    y, p = rng.integers(0, 3, 200), rng.integers(0, 3, 200)
    assert S.balanced_accuracy(y, p) == pytest.approx(balanced_accuracy_score(y, p))
    assert S.macro_f1(y, p) == pytest.approx(f1_score(y, p, average="macro"))
    P = np.stack([p, y])
    assert S.skor(y, P, S.METRIK["balanced_accuracy"]) == pytest.approx((balanced_accuracy_score(y, p) + 1) / 2)


def test_data_terlalu_sedikit(csv):
    df, _ = S.muat_survei(csv)
    with pytest.raises(ValueError, match="minimal"):
        S.evaluasi(df.head(S.N_MINIMUM - 1))


def test_struktur_dan_keputusan(hasil):
    df, _, laporan, P = hasil
    assert set(laporan["metrik"]) == set(S.METODE)
    assert all(P[m].shape == (3, len(df)) and (P[m] >= 0).all() for m in S.METODE)
    assert laporan["metrik"]["mayoritas"]["balanced_accuracy"] == pytest.approx(1 / 3, abs=1e-3)
    for m in S.MODEL:
        menang = all(s["bawah"] > 0 for s in laporan["selisih_balanced_accuracy_vs_baseline"][m].values())
        assert laporan["mengalahkan_kedua_baseline"][m] == menang
    assert laporan["layak_dipakai"] == laporan["mengalahkan_kedua_baseline"][laporan["model_terbaik"]]


def test_tulis_laporan(tmp_path, hasil):
    _, info, laporan, _ = hasil
    S.tulis_laporan(laporan, info, tmp_path, tiruan=True)
    for f in ("hasil.json", "ringkasan.md", "perbandingan.png", "confusion.png"):
        assert (tmp_path / f).stat().st_size > 0
    md = (tmp_path / "ringkasan.md").read_text(encoding="utf-8")
    assert "DATA TIRUAN" in md and "Keputusan" in md and "Keterbatasan" in md
    assert json.loads((tmp_path / "hasil.json").read_text(encoding="utf-8"))["data_tiruan"] is True


def test_tiruan_tidak_boleh_menimpa_model_aplikasi(hasil):
    df, info, laporan, _ = hasil
    with pytest.raises(ValueError, match="tiruan"):
        S.simpan_model(df, laporan, info, tiruan=True)


def _prediksi_lewat_aplikasi(monkeypatch, path):
    from ai_model import mood_predictor
    monkeypatch.setattr(mood_predictor, "MODEL_PATH", path)
    monkeypatch.setattr(mood_predictor, "_model", None)
    return [mood_predictor.predict_capacity([s] * 5)["capacity_level"] for s in (1, 3, 5)]


@pytest.mark.parametrize("layak", [False, True])
def test_simpan_model_dipakai_aplikasi(tmp_path, monkeypatch, hasil, layak):
    df, info, laporan, _ = hasil
    laporan = {**laporan, "layak_dipakai": layak}
    (tmp_path / "mood_model.pkl").write_bytes(b"lama")
    path, jenis = S.simpan_model(df, laporan, info, tmp_path)
    assert (tmp_path / "mood_model_sintetis_v1.pkl").read_bytes() == b"lama"  # model lama dicadangkan
    meta = json.loads((tmp_path / "model_metadata.json").read_text(encoding="utf-8"))
    assert meta["jenis"] == jenis and meta["n_responden"] == info["n_bersih"]
    if layak:
        assert jenis == laporan["model_terbaik"] and meta["catatan"] == ""
    else:
        assert jenis == "aturan_lama" and isinstance(joblib.load(path), AturanSkor)
        assert _prediksi_lewat_aplikasi(monkeypatch, path) == ["LOW", "MEDIUM", "HIGH"]
    hasil_app = _prediksi_lewat_aplikasi(monkeypatch, path)
    assert all(h in S.LABEL for h in hasil_app)


def test_simpan_dipaksa_dicatat(tmp_path, hasil):
    df, info, laporan, _ = hasil
    _, jenis = S.simpan_model(df, {**laporan, "layak_dipakai": False}, info, tmp_path, paksa=True)
    assert jenis in S.MODEL
    assert "DIPAKSA" in json.loads((tmp_path / "model_metadata.json").read_text(encoding="utf-8"))["catatan"]


def test_cli(tmp_path, csv, capsys, monkeypatch):
    monkeypatch.setattr("sys.argv", ["x", "--data", str(csv), "--keluaran", str(tmp_path / "lap"),
                                     "--ulang", "2", "--bootstrap", "50", "--tiruan"])
    S.main()
    assert "Keputusan" in capsys.readouterr().out
    assert (tmp_path / "lap" / "ringkasan.md").exists()
