"""Generator dataset tiruan (ai_model/personalisasi/sintetis.py): format sama dengan ekspor asli,
konsisten secara internal, tanpa kebocoran informasi masa depan, dan punya pola yang bisa dipelajari."""

import csv
from collections import defaultdict
from datetime import date, datetime, timedelta

import pytest
from sklearn.metrics import roc_auc_score

from ai_model.personalisasi.sintetis import JAM_AKTIF_MULAI, JAM_AKTIF_SELESAI, buat_dataset
from app.services.dataset_service import KOLOM, KOLOM_MOOD, ringkasan, tulis_csv
from app.services.jadwal_service import RIWAYAT_HARI


@pytest.fixture(scope="module")
def data():
    return buat_dataset(n_user=8, n_minggu=3, seed=1)


def _mulai(b):
    return datetime.fromisoformat(b["tanggal"]) + timedelta(hours=b["jam_mulai"])


def test_kolom_sama_persis_dengan_ekspor_asli(data):
    assert all(list(b) == KOLOM for b in data)


def test_deterministik_per_seed():
    assert buat_dataset(n_user=3, n_minggu=1, seed=7) == buat_dataset(n_user=3, n_minggu=1, seed=7)
    assert buat_dataset(n_user=3, n_minggu=1, seed=7) != buat_dataset(n_user=3, n_minggu=1, seed=8)


def test_id_sesi_urut_dan_baris_urut_waktu(data):
    assert [b["id_sesi"] for b in data] == list(range(1, len(data) + 1))
    assert [_mulai(b) for b in data] == sorted(_mulai(b) for b in data)


def test_mulai_digeser_ke_senin():
    data = buat_dataset(n_user=2, n_minggu=1, mulai=date(2026, 12, 10), seed=0)  # Kamis
    assert min(b["tanggal"] for b in data) >= "2026-12-07"
    assert max(b["tanggal"] for b in data) <= "2026-12-13"


def test_label_status_dan_mood_konsisten(data):
    for b in data:
        assert (b["status"], b["label"]) in {("selesai", 1), ("dilewati", 0), ("tidak_diketahui", None)}
        jawaban = [b[k] for k in KOLOM_MOOD]
        if b["mood_diisi"]:
            assert all(1 <= j <= 5 for j in jawaban)
        else:
            assert jawaban == [None] * 5


def test_waktu_dan_urutan_sesi_konsisten(data):
    per_hari = defaultdict(list)
    for b in data:
        tanggal = date.fromisoformat(b["tanggal"])
        assert b["hari"] == tanggal.weekday()
        assert date.fromisoformat(b["minggu"]) == tanggal - timedelta(days=tanggal.weekday())
        assert JAM_AKTIF_MULAI <= b["jam_mulai"] and b["jam_mulai"] + b["durasi_menit"] / 60 <= JAM_AKTIF_SELESAI
        assert b["jam_sebelum_mulai"] > 0
        assert b["durasi_estimasi_task"] >= b["durasi_menit"]
        per_hari[(b["user"], b["tanggal"])].append(b)

    for sesi in per_hari.values():
        sesi.sort(key=lambda b: b["jam_mulai"])
        assert [b["urutan_sesi_hari_itu"] for b in sesi] == list(range(1, len(sesi) + 1))
        assert {b["jumlah_sesi_hari_itu"] for b in sesi} == {len(sesi)}
        for a, b in zip(sesi, sesi[1:]):  # tidak bertumpuk
            assert a["jam_mulai"] + a["durasi_menit"] / 60 <= b["jam_mulai"]


def test_riwayat_hanya_dari_sesi_terkonfirmasi_sebelum_snapshot(data):
    """Tidak ada kebocoran: riwayat dihitung ulang dari baris lain memakai waktu snapshot."""
    per_user = defaultdict(list)
    for b in data:
        per_user[b["user"]].append(b)
    for sesi in per_user.values():
        for b in sesi:
            snapshot = _mulai(b) - timedelta(hours=b["jam_sebelum_mulai"])
            riwayat = [r for r in sesi
                       if r["label"] is not None
                       and _mulai(r) + timedelta(minutes=r["durasi_menit"]) <= snapshot + timedelta(seconds=36)
                       and _mulai(r) >= snapshot - timedelta(days=RIWAYAT_HARI, seconds=36)]
            assert b["riwayat_selesai"] == sum(r["label"] == 1 for r in riwayat)
            assert b["riwayat_dilewati"] == sum(r["label"] == 0 for r in riwayat)
            total = b["riwayat_selesai"] + b["riwayat_dilewati"]
            assert b["tingkat_selesai_riwayat"] == (round(b["riwayat_selesai"] / total, 4) if total else None)


def test_mood_hanya_bila_diisi_sebelum_sesi_dan_jawaban_sama_sehari(data):
    per_hari = defaultdict(set)
    for b in data:
        if b["mood_diisi"]:
            per_hari[(b["user"], b["tanggal"])].add(tuple(b[k] for k in KOLOM_MOOD))
    assert per_hari, "harus ada sesi dengan mood"
    assert all(len(j) == 1 for j in per_hari.values())  # satu kuesioner per hari


def test_proporsi_realistis():
    r = ringkasan(buat_dataset(n_user=10, n_minggu=4, seed=3))
    assert 15 <= r["eksplorasi_persen"] <= 25
    assert 55 <= r["tingkat_konfirmasi_persen"] <= 95
    assert 15 <= r["dengan_mood_persen"] <= 60
    assert 0.3 <= r["selesai"] / (r["selesai"] + r["dilewati"]) <= 0.75
    assert r["tanpa_snapshot"] == 0


def test_tanpa_eksplorasi():
    assert all(b["eksplorasi"] == 0 for b in buat_dataset(n_user=3, n_minggu=1, rasio_eksplorasi=0, seed=0))


def test_ada_pola_yang_bisa_dipelajari():
    """Peluang sebenarnya jauh lebih baik dari tebakan acak, dan lebih baik dari riwayat saja
    → model punya ruang untuk mengalahkan baseline."""
    b = [r for r in buat_dataset(n_user=10, n_minggu=3, seed=0, dengan_peluang=True) if r["label"] is not None]
    y = [r["label"] for r in b]
    auc_benar = roc_auc_score(y, [r["_peluang"] for r in b])
    auc_riwayat = roc_auc_score(y, [r["tingkat_selesai_riwayat"] if r["tingkat_selesai_riwayat"] is not None
                                    else 0.5 for r in b])
    assert auc_benar > 0.75
    assert auc_benar > auc_riwayat + 0.05


def test_peluang_tidak_ikut_bila_tidak_diminta(data):
    assert all("_peluang" not in b for b in data)


def test_csv_bisa_ditulis_dengan_writer_ekspor(tmp_path, data):
    keluaran = tmp_path / "sintetis.csv"
    tulis_csv(data, keluaran)
    with keluaran.open(encoding="utf-8") as f:
        baris = list(csv.DictReader(f))
    assert len(baris) == len(data)
    assert list(baris[0]) == KOLOM
    tanpa_label = next(b for b in baris if b["status"] == "tidak_diketahui")
    assert tanpa_label["label"] == ""
