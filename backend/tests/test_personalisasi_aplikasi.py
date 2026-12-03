"""Model personalisasi dipakai aplikasi (T4): artefak JSON = sklearn, pemuatan aman, penjadwal memilih slot
berpeluang tinggi (varian A), rekomendasi hari ini memakai peluang (varian B), dan tanpa model perilaku
aplikasi tidak berubah."""

import json
import random
from datetime import datetime, time, timedelta

import numpy as np
import pandas as pd
import pytest

from ai_model.personalisasi import artefak
from ai_model.personalisasi.artefak import ModelPersonalisasi
from ai_model.personalisasi.fitur import FITUR_A, FITUR_B
from ai_model.personalisasi.latih import buat_model, siapkan
from ai_model.personalisasi.sintetis import buat_dataset
from app.api.v1 import jadwal as jadwal_api
from app.core.status import JADWAL_SELESAI, JADWAL_TERJADWAL
from app.models import Goal, JadwalTask, Milestone, Task, User
from app.services import jadwal_service, personalisasi_service
from app.services.jadwal_service import fitur_snapshot, jadwalkan_goal
from app.services.scheduler import SKOR_MARGIN, Interval, TaskToSchedule, schedule_tasks

SENIN = datetime(2026, 10, 5)


def model_buatan(varian: str, bobot: dict[str, float], intersep: float = 0.0, **lain) -> ModelPersonalisasi:
    """Model dengan koefisien tertentu (fitur lain berbobot 0) — untuk menguji integrasi secara terkendali."""
    fitur = FITUR_A if varian == "A" else FITUR_B
    return ModelPersonalisasi(varian=varian, fitur=list(fitur), median=[0.0] * len(fitur), mean=[0.0] * len(fitur),
                              skala=[1.0] * len(fitur), koefisien=[bobot.get(f, 0.0) for f in fitur],
                              intersep=intersep, **lain)


@pytest.fixture
def folder_model(tmp_path, monkeypatch):
    monkeypatch.setattr(personalisasi_service.settings, "MODEL_PERSONALISASI_DIR", str(tmp_path))
    personalisasi_service._cache.clear()
    yield tmp_path
    personalisasi_service._cache.clear()


# ---------- artefak ----------

def test_artefak_sama_dengan_sklearn(tmp_path):
    d = siapkan(pd.DataFrame(buat_dataset(n_user=6, n_minggu=2, seed=4)))
    for varian in ("A", "B"):
        pipa = buat_model("logistik", varian).fit(d, d["label"])
        model = artefak.dari_pipeline(pipa, varian, n_latih=len(d), dilatih_pada="2026-12-02T00:00:00")
        harapan = pipa.predict_proba(d)[:, 1]
        hasil = [model.peluang(b) for b in d.to_dict("records")]
        assert np.allclose(hasil, harapan, atol=1e-9)

        dimuat = artefak.muat(artefak.simpan(model, tmp_path))
        assert dimuat == model


def test_artefak_menolak_versi_dan_panjang_salah():
    data = model_buatan("A", {}).ke_dict()
    with pytest.raises(ValueError):
        ModelPersonalisasi.dari_dict({**data, "versi_artefak": 99})
    with pytest.raises(ValueError):
        ModelPersonalisasi.dari_dict({**data, "koefisien": [0.0]})
    assert artefak.muat(__import__("pathlib").Path("tidak/ada.json")) is None


def test_nilai_kosong_diisi_median():
    model = model_buatan("A", {"sisa_hari_deadline": 1.0})
    model = ModelPersonalisasi(**{**model.ke_dict(), "median": [3.0 if f == "sisa_hari_deadline" else 0.0
                                                                  for f in model.fitur]})
    assert model.peluang({"sisa_hari_deadline": None}) == pytest.approx(model.peluang({"sisa_hari_deadline": 3}))


# ---------- pemuatan model ----------

def test_tanpa_folder_tidak_ada_model(monkeypatch):
    monkeypatch.setattr(personalisasi_service.settings, "MODEL_PERSONALISASI_DIR", "")
    assert personalisasi_service.muat_model("A") is None


def test_file_tidak_ada_tidak_ada_model(folder_model):
    assert personalisasi_service.muat_model("A") is None


def test_model_dimuat_dan_dimuat_ulang_saat_berubah(folder_model):
    artefak.simpan(model_buatan("A", {}, intersep=0.0), folder_model)
    assert personalisasi_service.muat_model("A").intersep == 0.0
    path = artefak.simpan(model_buatan("A", {}, intersep=1.0), folder_model)
    import os
    os.utime(path, (path.stat().st_atime, path.stat().st_mtime + 5))
    assert personalisasi_service.muat_model("A").intersep == 1.0


@pytest.mark.parametrize("ubah", [
    {"data_tiruan": True},
    {"versi_fitur": 99},
    {"varian": "B"},
])
def test_model_tidak_cocok_ditolak(folder_model, ubah):
    data = {**model_buatan("A", {}).ke_dict(), **ubah}
    if ubah.get("varian") == "B":
        data["fitur"] = list(FITUR_A)  # isi file varian B tapi diberi nama model_A.json
    (folder_model / "model_A.json").write_text(json.dumps(data), encoding="utf-8")
    assert personalisasi_service.muat_model("A") is None


def test_model_tiruan_boleh_bila_diizinkan(folder_model, monkeypatch):
    monkeypatch.setattr(personalisasi_service.settings, "IZINKAN_MODEL_TIRUAN", True)
    artefak.simpan(model_buatan("A", {}, data_tiruan=True), folder_model)
    assert personalisasi_service.muat_model("A") is not None


def test_file_rusak_diabaikan(folder_model):
    (folder_model / "model_A.json").write_text(json.dumps({"versi_artefak": 1, "fitur": ["x"]}), encoding="utf-8")
    assert personalisasi_service.muat_model("A") is None


# ---------- penjadwal murni ----------

def _slot_hari(*hari):
    return [Interval(SENIN + timedelta(days=h, hours=8), SENIN + timedelta(days=h, hours=21)) for h in hari]


def skor_malam(id_task, mulai, menit):
    return mulai.hour / 24  # makin malam makin tinggi


def test_penjadwal_memilih_slot_berpeluang_tertinggi():
    hasil = schedule_tasks([TaskToSchedule(1, 60)], _slot_hari(0, 1, 2), skor_slot=skor_malam)
    assert hasil.scored == [1]
    assert hasil.sessions[0].interval.start == SENIN + timedelta(hours=20)  # 20.00–21.00 hari pertama


def test_penjadwal_hanya_menilai_dua_hari_pertama():
    def skor_hari_ketiga(id_task, mulai, menit):
        return 0.9 if mulai.day == 7 else 0.1
    hasil = schedule_tasks([TaskToSchedule(1, 60)], _slot_hari(0, 1, 2), skor_slot=skor_hari_ketiga)
    assert hasil.scored == [] and hasil.sessions[0].interval.start == SENIN + timedelta(hours=8)


def test_penjadwal_tetap_paling_awal_bila_selisih_kecil():
    def hampir_sama(id_task, mulai, menit):
        return 0.5 + (SKOR_MARGIN / 2) * (mulai.hour / 21)
    hasil = schedule_tasks([TaskToSchedule(1, 60)], _slot_hari(0, 1), skor_slot=hampir_sama)
    assert hasil.scored == [] and hasil.sessions[0].interval.start == SENIN + timedelta(hours=8)


def test_task_dengan_penerus_dan_task_eksplorasi_tidak_dinilai():
    tasks = [TaskToSchedule(1, 60), TaskToSchedule(2, 60, depends_on=(1,)), TaskToSchedule(3, 60)]
    hasil = schedule_tasks(tasks, _slot_hari(0, 1), skor_slot=skor_malam)
    assert 1 not in hasil.scored and set(hasil.scored) == {2, 3}

    eksplor = schedule_tasks([TaskToSchedule(1, 60)], _slot_hari(0, 1), explore_rate=1.0,
                             rng=random.Random(0), skor_slot=skor_malam)
    assert eksplor.explored == [1] and eksplor.scored == []


def test_tanpa_skor_penjadwal_sama_seperti_dulu():
    tasks = [TaskToSchedule(i, 60) for i in range(1, 5)]
    assert schedule_tasks(tasks, _slot_hari(0, 1)).sessions == schedule_tasks(tasks, _slot_hari(0, 1),
                                                                               skor_slot=None).sessions


# ---------- integrasi: penjadwalan goal (varian A) ----------

def _goal(db, user, durasi=(60,)):
    goal = Goal(user=user, judul_goal="Belajar Git")
    milestone = Milestone(goal=goal, judul_milestone="Minggu 1")
    tasks = [Task(milestone=milestone, nama_task=f"Git {i}", durasi_estimasi=d, tingkat_effort="medium")
             for i, d in enumerate(durasi)]
    db.add_all([goal, milestone, *tasks])
    db.flush()
    return goal, tasks


@pytest.fixture
def jam_8_21(monkeypatch):
    monkeypatch.setattr(jadwal_service.settings, "JAM_AKTIF_MULAI", time(8))
    monkeypatch.setattr(jadwal_service.settings, "JAM_AKTIF_SELESAI", time(21))


def test_jadwalkan_goal_memakai_model_a(db, folder_model, jam_8_21):
    user = User(nama="Uji", email="a@contoh.com", password="x")
    db.add(user)
    goal, tasks = _goal(db, user)
    artefak.simpan(model_buatan("A", {"jam_mulai": 1.0}, intersep=-15), folder_model)

    hasil = jadwalkan_goal(db, user, goal, SENIN + timedelta(hours=7))
    [sesi] = hasil.sesi_baru
    assert sesi.waktu_mulai == SENIN + timedelta(hours=20)  # slot paling malam di hari pertama
    assert sesi.fitur["dipilih_model"] is True and sesi.fitur["jam_mulai"] == 20.0


def test_jadwalkan_goal_tanpa_model_tetap_paling_awal(db, folder_model, jam_8_21):
    user = User(nama="Uji", email="b@contoh.com", password="x")
    db.add(user)
    goal, _ = _goal(db, user)
    [sesi] = jadwalkan_goal(db, user, goal, SENIN + timedelta(hours=7)).sesi_baru
    assert sesi.waktu_mulai == SENIN + timedelta(hours=8)
    assert "dipilih_model" not in sesi.fitur


def test_riwayat_lampau_hanya_milik_user_dan_terkonfirmasi(db):
    user = User(nama="Uji", email="c@contoh.com", password="x")
    lain = User(nama="Lain", email="d@contoh.com", password="x")
    db.add_all([user, lain])
    _, [t] = _goal(db, user)
    _, [t_lain] = _goal(db, lain)
    db.add_all([
        JadwalTask(task=t, waktu_mulai=SENIN + timedelta(hours=9), waktu_selesai=SENIN + timedelta(hours=10),
                   status=JADWAL_SELESAI),
        JadwalTask(task=t, waktu_mulai=SENIN + timedelta(hours=11), waktu_selesai=SENIN + timedelta(hours=12),
                   status=JADWAL_TERJADWAL),
        JadwalTask(task=t, waktu_mulai=SENIN + timedelta(days=2, hours=9),
                   waktu_selesai=SENIN + timedelta(days=2, hours=10), status=JADWAL_SELESAI),  # masa depan
        JadwalTask(task=t_lain, waktu_mulai=SENIN + timedelta(hours=9), waktu_selesai=SENIN + timedelta(hours=10),
                   status=JADWAL_SELESAI),
    ])
    db.flush()
    assert personalisasi_service.riwayat_lampau(db, user, SENIN + timedelta(days=1)) == [(9.0, 1)]


# ---------- integrasi: rekomendasi hari ini (varian B) ----------

def _bekukan_jadwal_api(monkeypatch, sekarang):
    class JamTetap(datetime):
        @classmethod
        def now(cls, tz=None):
            return sekarang
    monkeypatch.setattr(jadwal_api, "datetime", JamTetap)


def _tiga_task_hari_ini(db, user):
    milestone = Milestone(goal=Goal(user=user, judul_goal="Belajar Docker"), judul_milestone="M1")
    for jam, (nama, effort, impact) in enumerate(
        [("Ringan penting", "low", "high"), ("Berat", "high", "low"), ("Biasa", "medium", "medium")], start=19
    ):
        t = Task(milestone=milestone, nama_task=nama, tingkat_effort=effort, tingkat_impact=impact,
                 durasi_estimasi=30)
        mulai = datetime(2026, 10, 5, jam)
        db.add(t)
        db.flush()
        db.add(JadwalTask(task=t, waktu_mulai=mulai, waktu_selesai=mulai.replace(minute=30), status=JADWAL_TERJADWAL,
                          fitur=fitur_snapshot(t, mulai, mulai.replace(minute=30), SENIN, urutan=jam - 18, jumlah=3,
                                               selesai=0, dilewati=0)))
    db.commit()


MOOD_LOW = {"q1_focus": 1, "q2_calm": 1, "q3_motivated": 1, "q4_sleep": 1, "q5_readiness": 1}


def test_rekomendasi_tanpa_model_tidak_berubah(client, db, auth_headers, hari_ini_beku, folder_model):
    headers = auth_headers(email="tanpa@contoh.com")
    _tiga_task_hari_ini(db, db.query(User).filter_by(email="tanpa@contoh.com").one())
    rekomendasi = client.post("/api/v1/mood", json=MOOD_LOW, headers=headers).json()["rekomendasi"]
    assert [t["nama_task"] for t in rekomendasi["disarankan_ditunda"]] == ["Berat"]
    assert all(t["peluang"] is None for t in rekomendasi["direkomendasikan"])


MOOD_HIGH = {"q1_focus": 5, "q2_calm": 5, "q3_motivated": 5, "q4_sleep": 5, "q5_readiness": 5}


def test_rekomendasi_memakai_peluang_model_b(client, db, auth_headers, hari_ini_beku, folder_model, monkeypatch):
    """Mood HIGH: ketiga task berskor heuristik sama (impact + effort = 4). Model yang yakin user ini
    menyelesaikan task berat menaruh 'Berat' paling depan; tanpa model urutannya urutan masukan."""
    monkeypatch.setattr("app.core.waktu.sekarang", lambda: SENIN + timedelta(hours=7))
    headers = auth_headers(email="model@contoh.com")
    _tiga_task_hari_ini(db, db.query(User).filter_by(email="model@contoh.com").one())

    tanpa = client.post("/api/v1/mood", json=MOOD_HIGH, headers=headers).json()["rekomendasi"]
    assert tanpa["direkomendasikan"][0]["nama_task"] == "Ringan penting"

    artefak.simpan(model_buatan("B", {"effort_angka": 6.0}, intersep=-12), folder_model)
    dengan = client.post("/api/v1/mood", json=MOOD_HIGH, headers=headers).json()["rekomendasi"]
    urutan = [t["nama_task"] for t in dengan["direkomendasikan"]]
    assert urutan[0] == "Berat"
    peluang = {t["nama_task"]: t["peluang"] for t in dengan["direkomendasikan"]}
    assert peluang["Berat"] > 0.99 > 0.01 > peluang["Ringan penting"]


def test_bobot_peluang_tidak_mengalahkan_mood_low(client, db, auth_headers, hari_ini_beku, folder_model, monkeypatch):
    """Bobot peluang dibatasi: mood LOW tetap menunda task berat walaupun model yakin (aturan mood dihormati)."""
    monkeypatch.setattr("app.core.waktu.sekarang", lambda: SENIN + timedelta(hours=7))
    headers = auth_headers(email="low@contoh.com")
    _tiga_task_hari_ini(db, db.query(User).filter_by(email="low@contoh.com").one())
    artefak.simpan(model_buatan("B", {"effort_angka": 6.0}, intersep=-12), folder_model)
    rekomendasi = client.post("/api/v1/mood", json=MOOD_LOW, headers=headers).json()["rekomendasi"]
    assert [t["nama_task"] for t in rekomendasi["disarankan_ditunda"]] == ["Berat"]
    assert rekomendasi["disarankan_ditunda"][0]["peluang"] > 0.99


def test_model_baseline_repo_dipakai_aplikasi(client, db, auth_headers, hari_ini_beku, monkeypatch):
    """Model baseline yang ikut di repo (ai_model/personalisasi/model, data tiruan) dimuat bila diizinkan
    dan menghasilkan peluang 0–1 untuk rekomendasi hari ini — seperti konfigurasi docker-compose.prod.yml."""
    from pathlib import Path
    folder = Path(__file__).resolve().parent.parent / "ai_model" / "personalisasi" / "model"
    monkeypatch.setattr(personalisasi_service.settings, "MODEL_PERSONALISASI_DIR", str(folder))
    monkeypatch.setattr(personalisasi_service.settings, "IZINKAN_MODEL_TIRUAN", True)
    monkeypatch.setattr("app.core.waktu.sekarang", lambda: SENIN + timedelta(hours=7))
    personalisasi_service._cache.clear()
    try:
        assert personalisasi_service.muat_model("A") and personalisasi_service.muat_model("B")
        headers = auth_headers(email="baseline@contoh.com")
        _tiga_task_hari_ini(db, db.query(User).filter_by(email="baseline@contoh.com").one())
        rekomendasi = client.post("/api/v1/mood", json=MOOD_HIGH, headers=headers).json()["rekomendasi"]
        assert rekomendasi["direkomendasikan"]
        assert all(0 <= t["peluang"] <= 1 for t in rekomendasi["direkomendasikan"])
    finally:
        personalisasi_service._cache.clear()
