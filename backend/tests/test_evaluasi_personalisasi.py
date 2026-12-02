"""Evaluasi model personalisasi (ai_model/personalisasi/evaluasi.py): metrik cepat sama dengan sklearn,
bootstrap konsisten, keputusan "layak dipakai" mengikuti aturan docs/AI.md, dan laporan tertulis lengkap."""

import json

import numpy as np
import pandas as pd
import pytest
from sklearn.metrics import brier_score_loss, f1_score, log_loss, roc_auc_score

from ai_model.personalisasi import evaluasi as E
from ai_model.personalisasi.latih import BASELINE, MODEL, VARIAN
from ai_model.personalisasi.sintetis import buat_dataset


@pytest.fixture(scope="module")
def df():
    return pd.DataFrame(buat_dataset(n_user=8, n_minggu=3, seed=3))


@pytest.fixture(scope="module")
def hasil_eval(df):
    return E.evaluasi(df, n_bootstrap=100)


def test_metrik_cepat_sama_dengan_sklearn():
    rng = np.random.default_rng(0)
    y = rng.integers(0, 2, 300)
    p = np.round(rng.random(300), 2)  # ada nilai kembar
    assert E.auc_cepat(y, p) == pytest.approx(roc_auc_score(y, p))
    assert E._metrik_fn("brier", 0.5)(y, p) == pytest.approx(brier_score_loss(y, p))
    assert E._metrik_fn("log_loss", 0.5)(y, p) == pytest.approx(log_loss(y, np.clip(p, 1e-6, 1 - 1e-6)))
    assert E._metrik_fn("f1", 0.4)(y, p) == pytest.approx(f1_score(y, (p >= 0.4).astype(int)))


def test_auc_satu_kelas_none():
    assert E.auc_cepat(np.array([1, 1, 1]), np.array([0.2, 0.5, 0.9])) is None
    assert E.bootstrap(np.array([1, 1]), E._metrik_fn("roc_auc", 0.5), np.array([0.1, 0.2]), n=10) == \
        {"nilai": None, "bawah": None, "atas": None}


def test_bootstrap_memuat_nilai_titik_dan_deterministik():
    rng = np.random.default_rng(1)
    y = rng.integers(0, 2, 200)
    p = np.clip(y * 0.3 + rng.random(200) * 0.7, 0, 1)
    fn = E._metrik_fn("roc_auc", 0.5)
    a = E.bootstrap(y, fn, p, n=200, seed=5)
    assert a["bawah"] <= a["nilai"] <= a["atas"]
    assert a == E.bootstrap(y, fn, p, n=200, seed=5)


def test_bootstrap_selisih_berpasangan():
    rng = np.random.default_rng(2)
    y = rng.integers(0, 2, 300)
    bagus = np.clip(y * 0.5 + rng.random(300) * 0.5, 0, 1)
    acak = rng.random(300)
    s = E.bootstrap(y, E._metrik_fn("roc_auc", 0.5), bagus, acak, n=200)
    assert s["nilai"] == pytest.approx(round(roc_auc_score(y, bagus) - roc_auc_score(y, acak), 4))
    assert s["bawah"] > 0
    nol = E.bootstrap(y, E._metrik_fn("roc_auc", 0.5), acak, acak, n=50)
    assert nol == {"nilai": 0.0, "bawah": 0.0, "atas": 0.0}


def test_ambang_f1_dipilih_dari_data():
    y = np.array([0, 0, 0, 1, 1, 1])
    p = np.array([0.1, 0.2, 0.3, 0.7, 0.8, 0.9])
    t = E.ambang_f1_terbaik(y, p)
    assert 0.3 < t <= 0.7


def test_struktur_laporan(hasil_eval):
    laporan, _ = hasil_eval
    assert set(laporan["varian"]) == set(VARIAN)
    for r in laporan["varian"].values():
        assert set(r["metrik"]) == {*MODEL, *BASELINE}
        for m in r["metrik"].values():
            assert set(E.METRIK) <= set(m)
        assert set(r["selisih_auc_vs_baseline"]) == set(MODEL)
        assert r["model_terbaik"] in MODEL
    assert laporan["dataset"]["user"] == 8
    assert {"nilai", "bawah", "atas"} == set(laporan["selisih_auc_b_vs_a"])


def test_keputusan_layak_mengikuti_aturan(hasil_eval):
    """Layak dipakai ⇔ model terbaik menang (batas bawah selisih > 0) melawan KEDUA baseline."""
    laporan, _ = hasil_eval
    for r in laporan["varian"].values():
        terbaik = r["model_terbaik"]
        menang = all(s["bawah"] is not None and s["bawah"] > 0
                     for s in r["selisih_auc_vs_baseline"][terbaik].values())
        assert r["layak_dipakai"] == menang


def test_koefisien_logistik_urut_dan_tanpa_mood_di_a(hasil_eval):
    laporan, _ = hasil_eval
    koef = laporan["koefisien_logistik"]["A"]
    nilai = [abs(k["koefisien"]) for k in koef]
    assert nilai == sorted(nilai, reverse=True)
    assert not any(k["fitur"].startswith("mood") for k in koef)


def test_tulis_laporan(tmp_path, hasil_eval):
    laporan, hasil = hasil_eval
    E.tulis_laporan(laporan, hasil, tmp_path, tiruan=True)
    for f in ("hasil.json", "ringkasan.md", "reliability_A.png", "reliability_B.png"):
        assert (tmp_path / f).stat().st_size > 0
    data = json.loads((tmp_path / "hasil.json").read_text(encoding="utf-8"))
    assert data["data_tiruan"] is True
    md = (tmp_path / "ringkasan.md").read_text(encoding="utf-8")
    assert "DATA TIRUAN" in md and "Keterbatasan" in md and "Varian A" in md


def test_ringkasan_tanpa_tanda_tiruan(hasil_eval):
    assert "DATA TIRUAN" not in E.ringkasan_md(hasil_eval[0], tiruan=False)


def test_cli(tmp_path, capsys, monkeypatch):
    from app.services.dataset_service import tulis_csv
    csv = tmp_path / "data.csv"
    tulis_csv(buat_dataset(n_user=4, n_minggu=2, seed=0), csv)
    monkeypatch.setattr("sys.argv", ["evaluasi", "--data", str(csv), "--keluaran", str(tmp_path / "lap"),
                                     "--bootstrap", "50", "--tiruan"])
    E.main()
    assert "Varian A" in capsys.readouterr().out
    assert (tmp_path / "lap" / "ringkasan.md").exists()


def test_simpan_model_hanya_varian_layak(tmp_path, df, hasil_eval):
    from ai_model.personalisasi.artefak import muat
    laporan, _ = hasil_eval
    hasil = E.simpan_model_final(df, laporan, tmp_path, tiruan=True)
    for v in VARIAN:
        layak = laporan["varian"][v]["mengalahkan_kedua_baseline"]["logistik"]
        path, _ = hasil[v]
        assert (path is not None) == layak
        if path:
            model = muat(path)
            assert model.varian == v and model.data_tiruan is True and model.catatan == ""


def test_simpan_model_dipaksa_diberi_catatan(tmp_path, df, hasil_eval):
    from ai_model.personalisasi.artefak import muat
    laporan, _ = hasil_eval
    laporan_gagal = json.loads(json.dumps(laporan))
    for v in VARIAN:
        laporan_gagal["varian"][v]["mengalahkan_kedua_baseline"]["logistik"] = False
    assert all(p is None for p, _ in E.simpan_model_final(df, laporan_gagal, tmp_path).values())
    hasil = E.simpan_model_final(df, laporan_gagal, tmp_path, paksa=True)
    for v in VARIAN:
        assert "DIPAKSA" in muat(hasil[v][0]).catatan
