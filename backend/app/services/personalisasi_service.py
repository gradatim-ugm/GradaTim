"""Pemakaian model personalisasi di aplikasi (docs/AI.md §2 "Integrasi").

- Varian A (penjadwal, FR-4): menilai slot kandidat; `jadwal_service.jadwalkan_goal` memberi fungsi
  `skor_slot` ke `scheduler.schedule_tasks`.
- Varian B (rekomendasi hari ini, FR-7): peluang tiap task hari ini, dengan mood hari itu.

Model dimuat dari `settings.MODEL_PERSONALISASI_DIR` (artefak JSON, lihat ai_model/personalisasi/artefak.py).
Tanpa model, semua fungsi di sini mengembalikan None dan aplikasi memakai heuristik (cold start).
Fitur dihitung dengan fungsi yang sama seperti saat training (ai_model/personalisasi/fitur.py).
"""

import logging
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Callable, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session as DbSession

from ai_model.personalisasi.artefak import ModelPersonalisasi, muat
from ai_model.personalisasi.fitur import KOLOM_MOOD, fitur_turunan, riwayat_panjang
from app.core.config import settings
from app.core.status import JADWAL_DILEWATI, JADWAL_SELESAI
from app.models import Goal, JadwalTask, Milestone, MoodQuestionnaire, Task, User
from app.services.jadwal_service import VERSI_FITUR, fitur_snapshot, riwayat_terkonfirmasi

log = logging.getLogger(__name__)

_cache: dict[str, tuple[float, Optional[ModelPersonalisasi]]] = {}


def muat_model(varian: str) -> Optional[ModelPersonalisasi]:
    """Model varian A/B atau None (folder tidak diatur, file tidak ada, rusak, atau tidak cocok).
    Dimuat ulang otomatis bila file berubah."""
    if not settings.MODEL_PERSONALISASI_DIR:
        return None
    path = Path(settings.MODEL_PERSONALISASI_DIR) / f"model_{varian}.json"
    try:
        mtime = path.stat().st_mtime
    except FileNotFoundError:
        return None
    kunci = str(path.resolve())
    if kunci in _cache and _cache[kunci][0] == mtime:
        return _cache[kunci][1]

    model: Optional[ModelPersonalisasi] = None
    try:
        model = muat(path)
    except (ValueError, TypeError, KeyError) as e:
        log.warning("Model personalisasi %s diabaikan: %s", path, e)
    if model is not None and model.varian != varian:
        log.warning("Model personalisasi %s diabaikan: berisi varian %s", path, model.varian)
        model = None
    if model is not None and model.versi_fitur != VERSI_FITUR:
        log.warning("Model personalisasi %s diabaikan: versi fitur %s ≠ %s", path, model.versi_fitur, VERSI_FITUR)
        model = None
    if model is not None and model.data_tiruan and not settings.IZINKAN_MODEL_TIRUAN:
        log.warning("Model personalisasi %s diabaikan: dilatih dari data tiruan", path)
        model = None
    _cache[kunci] = (mtime, model)
    return model


def riwayat_lampau(db: DbSession, user: User, sebelum: datetime) -> list[tuple[float, int]]:
    """(jam_mulai, label) semua sesi terkonfirmasi user yang sudah berakhir sebelum `sebelum`."""
    rows = db.execute(
        select(JadwalTask.waktu_mulai, JadwalTask.status)
        .join(Task, JadwalTask.id_task == Task.id_task)
        .join(Milestone, Task.id_milestone == Milestone.id_milestone)
        .join(Goal, Milestone.id_goal == Goal.id_goal)
        .where(Goal.id_user == user.id_user,
               JadwalTask.status.in_((JADWAL_SELESAI, JADWAL_DILEWATI)),
               JadwalTask.waktu_selesai <= sebelum)
    ).all()
    return [(mulai.hour + mulai.minute / 60, int(status == JADWAL_SELESAI)) for mulai, status in rows]


def peluang(model: ModelPersonalisasi, snapshot: dict, lampau: list[tuple[float, int]],
            mood: Optional[list[int]] = None) -> float:
    """Peluang satu sesi dikerjakan dari snapshot fitur (format `fitur_snapshot`) + riwayat + mood."""
    baris = dict(snapshot)
    baris["mood_diisi"] = int(mood is not None)
    for i, kolom in enumerate(KOLOM_MOOD):
        baris[kolom] = mood[i] if mood is not None else None
    baris.update(fitur_turunan(baris))
    baris.update(riwayat_panjang(lampau, baris["jam_mulai"]))
    return model.peluang(baris)


def skor_slot_penjadwal(db: DbSession, user: User, tasks: list[Task], sekarang: datetime,
                        sesi_ada: list[datetime]) -> Optional[Callable[[int, datetime, int], float]]:
    """Fungsi (id_task, mulai, menit) → peluang untuk `scheduler.schedule_tasks(skor_slot=...)`, atau None
    bila model A tidak tersedia. `sesi_ada`: jam mulai sesi lain user di rentang penjadwalan (untuk
    fitur urutan/jumlah sesi hari itu)."""
    model = muat_model("A")
    if model is None:
        return None
    by_id = {t.id_task: t for t in tasks}
    selesai, dilewati = riwayat_terkonfirmasi(db, user, sekarang)
    lampau = riwayat_lampau(db, user, sekarang)
    per_hari: dict[date, list[datetime]] = {}
    for m in sesi_ada:
        per_hari.setdefault(m.date(), []).append(m)

    def skor(id_task: int, mulai: datetime, menit: int) -> float:
        hari_itu = sorted(per_hari.get(mulai.date(), []) + [mulai])
        snapshot = fitur_snapshot(by_id[id_task], mulai, mulai + timedelta(minutes=menit), sekarang,
                                  urutan=hari_itu.index(mulai) + 1, jumlah=len(hari_itu),
                                  selesai=selesai, dilewati=dilewati)
        return peluang(model, snapshot, lampau)

    return skor


def jawaban_mood(db: DbSession, user: User, hari: date) -> Optional[list[int]]:
    """5 jawaban kuesioner mood user pada `hari` (urut nomor), atau None."""
    m = db.scalars(select(MoodQuestionnaire)
                   .where(MoodQuestionnaire.id_user == user.id_user, MoodQuestionnaire.tanggal == hari)).first()
    if m is None:
        return None
    nilai = {a.nomor_questionnaire: a.nilai_jawaban for a in m.answers}
    return [nilai.get(i) for i in range(1, 6)] if len(nilai) >= 5 else None


def peluang_task_hari_ini(db: DbSession, user: User, sesi_per_task: dict[int, list[JadwalTask]], hari: date,
                          sekarang: datetime) -> Optional[dict[int, float]]:
    """Peluang tiap task hari ini (dari sesi terjadwal pertamanya) memakai model B, atau None bila model B
    tidak tersedia. Sesi tanpa snapshot versi yang sama dilewati."""
    model = muat_model("B")
    if model is None:
        return None
    mood = jawaban_mood(db, user, hari)
    lampau = riwayat_lampau(db, user, sekarang)
    hasil = {}
    for id_task, sesi in sesi_per_task.items():
        snapshot = (sesi[0].fitur or {}) if sesi else {}
        if snapshot.get("versi") != VERSI_FITUR:
            continue
        hasil[id_task] = round(peluang(model, snapshot, lampau, mood), 4)
    return hasil

