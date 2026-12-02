"""Pipeline training model personalisasi (ai_model/personalisasi/latih.py): split waktu, varian A tanpa
mood, transformasi di-fit di data latih saja, riwayat per user tanpa kebocoran, dan model mengalahkan
baseline di data tiruan yang punya pola."""

import numpy as np
import pandas as pd
import pytest

from ai_model.personalisasi import fitur as F
from ai_model.personalisasi import latih as L
from ai_model.personalisasi.sintetis import buat_dataset
from app.services.dataset_service import KOLOM, KOLOM_MOOD


@pytest.fixture(scope="module")
def df():
    return pd.DataFrame(buat_dataset(n_user=8, n_minggu=3, seed=2))


@pytest.fixture(scope="module")
def hasil(df):
    return L.latih_semua(df)


def _baris(user, tanggal, jam, label, jam_sebelum=12.0, **lain):
    b = {k: None for k in KOLOM}
    b.update(user=user, tanggal=tanggal, minggu=tanggal, jam_mulai=jam, durasi_menit=60,
             jam_sebelum_mulai=jam_sebelum, label=label, fitur_versi=1, hari=0, effort="medium",
             impact="medium", mood_diisi=0, **lain)
    return b


# ---------- persiapan data ----------

def test_siapkan_hanya_baris_berlabel_dengan_snapshot(df):
    df2 = df.copy()
    df2.loc[df2.index[:5], "fitur_versi"] = np.nan
    d = L.siapkan(df2)
    assert len(d) == (df2["label"].notna() & df2["fitur_versi"].notna()).sum()
    assert set(d["label"]) <= {0, 1}
    assert set(L.FITUR_B) <= set(d.columns)


def test_fitur_turunan(df):
    d = L.siapkan(df)
    malam_berat = d[(d["effort"] == "high") & (d["jam_mulai"] >= 21)]
    assert (malam_berat["effort_berat_malam"] == 1).all()
    assert (d.loc[d["mood_diisi"] == 0, "mood_total"].isna()).all()
    assert (d.loc[d["mood_diisi"] == 1, "mood_total"] == d.loc[d["mood_diisi"] == 1, KOLOM_MOOD].sum(axis=1)).all()
    assert np.allclose(d["jam_sin"] ** 2 + d["jam_cos"] ** 2, 1)


def test_bagi_waktu_latih_selalu_sebelum_uji(df):
    latih, uji = L.bagi_waktu(L.siapkan(df), minggu_uji=1)
    assert latih["minggu"].max() < uji["minggu"].min()
    assert uji["minggu"].nunique() == 1
    assert len(latih) + len(uji) == len(L.siapkan(df))


def test_bagi_waktu_butuh_lebih_dari_satu_minggu():
    d = L.siapkan(pd.DataFrame(buat_dataset(n_user=3, n_minggu=1, seed=0)))
    with pytest.raises(ValueError):
        L.bagi_waktu(d)


# ---------- riwayat per user ----------

def test_riwayat_user_hanya_sesi_berlabel_sebelum_snapshot():
    data = pd.DataFrame([
        _baris("u01", "2026-12-07", 8.0, 1),
        _baris("u01", "2026-12-07", 19.0, 0),
        _baris("u01", "2026-12-08", 9.0, None),     # belum dikonfirmasi → tidak dihitung
        _baris("u01", "2026-12-09", 8.5, 1),        # snapshot 2026-12-08 20:30
        _baris("u02", "2026-12-09", 8.0, 0),        # user lain tidak tercampur
    ])
    d = L.tambah_riwayat_user(data)
    pertama, _, _, keempat, lain = d.to_dict("records")
    assert pertama["n_riwayat_user"] == 0 and pertama["tingkat_user"] == 0.5  # prior saja
    assert keempat["n_riwayat_user"] == 2
    assert keempat["tingkat_user"] == pytest.approx((1 + F.PRIOR_N * 0.5) / (2 + F.PRIOR_N))
    assert keempat["n_jam_serupa"] == 1  # hanya sesi 08.00, bukan 19.00
    assert keempat["tingkat_jam_serupa"] == pytest.approx((1 + F.PRIOR_N * 0.5) / (1 + F.PRIOR_N))
    assert lain["n_riwayat_user"] == 0


def test_riwayat_user_tidak_terpengaruh_label_masa_depan(df):
    """Mengubah semua label minggu terakhir tidak boleh mengubah fitur riwayat minggu-minggu sebelumnya."""
    terakhir = df["minggu"].max()
    diubah = df.copy()
    maska = diubah["minggu"] == terakhir
    diubah.loc[maska & diubah["label"].notna(), "label"] = 1 - diubah.loc[maska & diubah["label"].notna(), "label"]
    kolom = ["tingkat_user", "n_riwayat_user", "tingkat_jam_serupa", "n_jam_serupa"]
    asli = L.tambah_riwayat_user(df).loc[~maska, kolom]
    baru = L.tambah_riwayat_user(diubah).loc[~maska, kolom]
    pd.testing.assert_frame_equal(asli, baru)


# ---------- model & baseline ----------

def test_varian_a_tidak_memakai_mood(hasil):
    assert not set(L.FITUR_A) & set(L.FITUR_MOOD)
    h = hasil["A"]
    uji_acak = h.uji.copy()
    uji_acak[KOLOM_MOOD] = 5
    uji_acak["mood_diisi"] = 1
    uji_acak["mood_total"] = 25
    for nama in L.MODEL:
        assert np.allclose(h.model[nama].predict_proba(h.uji), h.model[nama].predict_proba(uji_acak))


def test_varian_b_memakai_mood(hasil):
    assert set(L.FITUR_MOOD) <= set(hasil["B"].model["logistik"].kolom)


def test_transformasi_di_fit_di_data_latih_saja(hasil):
    h = hasil["A"]
    imputer = h.model["logistik"].estimator[0]
    assert np.allclose(imputer.statistics_, h.latih[L.FITUR_A].median().to_numpy(), equal_nan=True)


def test_rata_rata_user_dan_user_baru():
    latih = pd.DataFrame({"user": ["u01", "u01", "u02"]})
    m = L.RataRataUser().fit(latih, pd.Series([1, 0, 1]))
    p = m.predict_proba(pd.DataFrame({"user": ["u01", "u02", "u99"]}))[:, 1]
    assert p.tolist() == pytest.approx([0.5, 1.0, 2 / 3])


def test_skor_heuristik_mengikuti_aturan_lama():
    d = pd.DataFrame({"effort_angka": [2, 2, 3], "impact_angka": [2, 2, 3],
                      "sisa_hari_deadline": [0, np.nan, 10], "mood_total": [np.nan, np.nan, 10]})
    tanpa_mood = L.skor_heuristik(d, pakai_mood=False)
    assert tanpa_mood[0] > tanpa_mood[1]  # deadline hari ini lebih mendesak
    dengan_mood = L.skor_heuristik(d, pakai_mood=True)
    assert dengan_mood[2] == 3 * 3 - 3 * 2  # kapasitas LOW: impact×3 − effort×2, tanpa urgensi
    assert tanpa_mood[2] == 3 * 1.5 - 3 * 0.5  # varian A selalu MEDIUM


def test_semua_model_menghasilkan_peluang_valid(hasil):
    for h in hasil.values():
        assert set(h.peluang) == {*L.MODEL, *L.BASELINE}
        for p in h.peluang.values():
            assert len(p) == len(h.uji)
            assert ((p >= 0) & (p <= 1)).all()


def test_model_mengalahkan_baseline_di_data_berpola():
    """Rata-rata beberapa dataset tiruan: logistic regression > rata-rata user > tebakan acak."""
    auc = {"logistik": [], "rata_rata_user": [], "heuristik": []}
    for seed in range(4):
        h = L.latih_semua(pd.DataFrame(buat_dataset(n_user=10, n_minggu=3, seed=seed)))["A"].auc()
        for k in auc:
            auc[k].append(h[k])
    rata = {k: float(np.mean(v)) for k, v in auc.items()}
    assert rata["logistik"] > rata["rata_rata_user"] + 0.02
    assert rata["logistik"] > rata["heuristik"] + 0.15


def test_model_tidak_dikenal():
    with pytest.raises(ValueError):
        L.buat_model("svm", "A")
    with pytest.raises(ValueError):
        L.fitur_varian("C")


def test_cli(tmp_path, capsys, monkeypatch):
    from app.services.dataset_service import tulis_csv
    csv = tmp_path / "data.csv"
    tulis_csv(buat_dataset(n_user=4, n_minggu=2, seed=0), csv)
    monkeypatch.setattr("sys.argv", ["latih", "--data", str(csv)])
    L.main()
    keluaran = capsys.readouterr().out
    assert "Varian A" in keluaran and "Varian B" in keluaran and "rata_rata_user" in keluaran
