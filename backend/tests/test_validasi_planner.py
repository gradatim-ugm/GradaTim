"""Logika pemeriksaan scripts/validasi_planner.py — tanpa memanggil LLM sungguhan."""

import importlib.util
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from openai import OpenAIError

from app.schemas.ai_decomposition import GoalPlan, PlannedTarget, PlannedTask, WeekTasks
from app.services.rencana import kerangka_rencana

_spec = importlib.util.spec_from_file_location(
    "validasi_planner", Path(__file__).resolve().parent.parent / "scripts" / "validasi_planner.py")
V = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(V)

G01 = V.KASUS_GOAL[0]


def _task(n, menit=60, dep=()):
    return PlannedTask(task_number=n, depends_on=list(dep), task_title=f"Kerjakan bagian {n}",
                       estimated_minutes=menit, effort_level="medium", impact_level="high")


def _rencana_patuh(k):
    kerangka = kerangka_rencana(k.hari_ini, k.deadline)
    return GoalPlan(
        goal_title=k.judul,
        months=[PlannedTarget(number=b.bulan_ke, title=f"Bulan {b.bulan_ke}", description="x") for b in kerangka],
        weeks=[PlannedTarget(number=m.minggu_ke, title=f"Minggu {m.minggu_ke}", description="x")
               for b in kerangka for m in b.minggu],
        first_week_tasks=[_task(1), _task(2, dep=[1]), _task(3)],
    )


def _gagal(cek):
    return {n for n, lolos, _ in cek if not lolos}


def _client(parsed):
    c = MagicMock()
    c.chat.completions.parse.return_value = SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(
        parsed=parsed))])
    return c


def test_kasus_unik_dan_valid():
    ids = [k.id for k in [*V.KASUS_GOAL, *V.KASUS_MINGGU]]
    assert len(ids) == len(set(ids))
    for k in V.KASUS_GOAL:
        assert k.deadline >= k.hari_ini


def test_rencana_patuh_lolos_semua():
    assert _gagal(V.cek_rencana(G01, _rencana_patuh(G01))) == set()


def test_rencana_melanggar_terdeteksi():
    raw = _rencana_patuh(G01)
    raw.weeks = raw.weeks[:-1]  # satu minggu hilang
    raw.weeks[1].title = raw.weeks[0].title  # target kembar
    raw.first_week_tasks = [_task(1, 5), _task(3, 300, dep=[3]), _task(4, 240, dep=[9])]
    assert _gagal(V.cek_rencana(G01, raw)) == {
        "kerangka minggu diikuti persis", "target mingguan tidak ada yang kembar", "nomor task unik & urut 1..N",
        "dependensi hanya ke task sebelumnya", "durasi tiap task 10–240 menit", "total menit muat di waktu luang"}


def test_minggu_tertinggal_batas_dan_task_ulang():
    w04 = next(k for k in V.KASUS_MINGGU if k.id == "W04")
    assert V._batas_minggu(w04) == (30, 1)  # waktu minggu ini habis oleh task lama
    raw = WeekTasks(tasks=[PlannedTask(task_number=1, depends_on=[], task_title="Latihan soal pandas bagian 1",
                                       estimated_minutes=60, effort_level="low", impact_level="low"), _task(2, 20)])
    assert _gagal(V.cek_minggu(w04, raw)) == {"jumlah task sesuai aturan", "total menit muat di waktu luang",
                                              "tidak mengulang task lama"}


def test_jalankan_dan_laporan_dengan_client_palsu(tmp_path):
    hasil = [V.jalankan_goal(G01, _client(_rencana_patuh(G01))),
             V.jalankan_minggu(V.KASUS_MINGGU[0], _client(WeekTasks(tasks=[_task(1), _task(2, dep=[1])])))]
    gagal = MagicMock()
    gagal.chat.completions.parse.side_effect = OpenAIError("kuota")
    hasil.append(V.jalankan_goal(V.KASUS_GOAL[1], gagal))
    assert hasil[0]["error"] is None and all(c[1] for c in hasil[0]["cek_normal"])
    assert hasil[2]["error"] and "kuota" in hasil[2]["error"]

    md = V.ringkasan_md(hasil, {"model": "palsu", "waktu": "-", "n_kasus": 3, "ulang": 1})
    assert "2/3 (67%)" in md and "GAGAL" in md
    rencana = V.rencana_md(hasil)
    assert "## G01" in rencana and "## W01" in rencana and "G02" not in rencana

    path = tmp_path / "penilaian.csv"
    V.tulis_templat_penilaian(path, hasil)
    teks = path.read_text(encoding="utf-8").splitlines()
    assert teks[0].startswith("kasus,penilai,relevansi") and len(teks) == 3
    assert "Belum ada" in V.rekap_penilaian(path)
    path.write_text("kasus,penilai,relevansi,actionable,realistis,urutan_logis,catatan\n"
                    "G01,A,4,5,3,4,\nG01,B,5,4,3,5,ok\n", encoding="utf-8")
    rekap = V.rekap_penilaian(path)
    assert "2 penilai" in rekap and "| relevansi | 4.50 | 4 | 5 |" in rekap


@pytest.mark.parametrize("k", V.KASUS_MINGGU, ids=lambda k: k.id)
def test_batas_minggu_konsisten_dengan_prompt(k):
    batas, n_max = V._batas_minggu(k)
    assert n_max in (1, 10) and (batas is None or batas >= 30)
