"""Validasi planner LLM (pemecah goal) dengan Gemini SUNGGUHAN — bukan mock.

Dua lapis validasi:
1. Otomatis — setiap keluaran MENTAH LLM (sebelum dinormalisasi aplikasi) dicek terhadap aturan prompt:
   kerangka bulan/minggu diikuti persis, jumlah task, penomoran, dependensi tidak maju/melingkar, durasi
   10–240 menit, total menit muat di waktu luang, tidak mengulang task yang sudah selesai, dll. Lalu dicek
   lagi SETELAH normalisasi (yang benar-benar dipakai aplikasi). Juga dicatat: gagal panggil & latensi.
   Tiap kasus dijalankan beberapa kali (default 2) untuk melihat konsistensi.
2. Penilaian manusia — `rencana.md` berisi rencana yang mudah dibaca + `penilaian.csv` (templat) untuk dinilai
   anggota tim (skala 1–5: relevansi, actionable, realistis, urutan logis). Rekap: --nilai penilaian.csv

Jalankan dari folder backend (memakai LLM_API_KEY / LLM_MODEL di .env):
    .\\venv\\Scripts\\python.exe scripts\\validasi_planner.py
    .\\venv\\Scripts\\python.exe scripts\\validasi_planner.py --ulang 1 --kasus G01,G07   # cepat
    .\\venv\\Scripts\\python.exe scripts\\validasi_planner.py --nilai laporan_llm\\penilaian.csv
"""

import argparse
import csv
import difflib
import json
import statistics
import sys
import time
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path
from typing import Optional

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

from app.core.config import settings  # noqa: E402
from app.schemas.ai_decomposition import (  # noqa: E402
    GoalDecompositionRequest,
    GoalPlan,
    PlannedTask,
    ProgresTask,
    RincianMingguRequest,
    TargetMinggu,
    WeekTasks,
)
from app.services import ai_service as A  # noqa: E402
from app.services.rencana import kerangka_rencana  # noqa: E402

D = date.fromisoformat


# ============================================================
# KASUS UJI
# ============================================================

@dataclass
class KasusGoal:
    id: str
    judul: str
    deskripsi: Optional[str]
    hari_ini: date
    deadline: date
    menit_harian: Optional[int]
    jenis: str = "normal"


@dataclass
class KasusMinggu:
    id: str
    judul_goal: str
    deskripsi_goal: str
    deadline_goal: date
    hari_ini: date
    target: TargetMinggu
    target_berikutnya: Optional[TargetMinggu]
    progres: list[ProgresTask] = field(default_factory=list)
    menit_harian: Optional[int] = None
    jenis: str = "normal"


KASUS_GOAL = [
    KasusGoal("G01", "Belajar Python dasar untuk analisis data", "Bisa olah CSV pakai pandas dan bikin grafik",
              D("2026-12-07"), D("2027-01-31"), 60),
    KasusGoal("G02", "Persiapan TOEFL ITP skor 550", "Skor latihan sekarang sekitar 470",
              D("2026-12-07"), D("2027-02-28"), 90),
    KasusGoal("G03", "Lari 5K tanpa berhenti", "Sekarang baru kuat lari 1 km", D("2026-12-07"), D("2027-01-17"), 40),
    KasusGoal("G04", "Menyelesaikan proposal skripsi (Bab 1–3)", "Topik sudah disetujui dosen pembimbing",
              D("2026-12-10"), D("2027-02-15"), 120, "minggu pertama pendek (mulai Kamis)"),
    KasusGoal("G05", "Membuat portofolio web pribadi dengan Next.js", None, D("2026-12-07"), D("2026-12-31"), None,
              "tanpa batas waktu harian"),
    KasusGoal("G06", "Belajar bahasa Jepang sampai level JLPT N5", "Mulai dari nol, belum hafal hiragana",
              D("2026-12-07"), D("2027-03-31"), 30, "jangka panjang (4 bulan)"),
    KasusGoal("G07", "Lulus ujian akhir Kalkulus 2", "Materi: integral lipat, deret, persamaan diferensial",
              D("2026-12-07"), D("2026-12-18"), 120, "deadline dekat (2 minggu)"),
    KasusGoal("G08", "Membaca 4 buku nonfiksi", "Buku sudah ada, sering berhenti di tengah",
              D("2026-12-07"), D("2027-01-31"), 30),
    KasusGoal("G09", "Membuat aplikasi to-do dengan Flutter dan rilis di Play Store", "Sudah paham dasar Dart",
              D("2026-12-07"), D("2027-02-28"), 90),
    KasusGoal("G10", "Menurunkan berat badan 3 kg dengan pola makan sehat", None,
              D("2026-12-07"), D("2027-01-31"), 45),
    KasusGoal("G11", "Menyiapkan presentasi senior project", "Slide, demo aplikasi, dan latihan tanya jawab",
              D("2026-12-02"), D("2026-12-04"), 180, "deadline minggu ini (3 hari)"),
    KasusGoal("G12", "Jadi lebih produktif", None, D("2026-12-07"), D("2027-01-10"), None, "goal samar"),
    KasusGoal("G13", "Belajar Docker dan Kubernetes", "Untuk deploy aplikasi kuliah",
              D("2026-12-07"), D("2027-01-31"), 15, "waktu luang sangat sempit (15 menit/hari)"),
]


def _tm(ke, mulai, akhir, judul, deskripsi=""):
    return TargetMinggu(minggu_ke=ke, mulai=D(mulai), akhir=D(akhir), judul=judul, deskripsi=deskripsi)


_PROGRES_PY = [
    ("Install Python, VS Code, dan Jupyter", 45), ("Pelajari variabel, tipe data, dan operator", 60),
    ("Latihan percabangan dan perulangan", 60), ("Pelajari list, dict, dan fungsi", 90),
    ("Install pandas dan baca file CSV pertama", 45), ("Latihan filter dan sortir DataFrame", 60),
]

KASUS_MINGGU = [
    KasusMinggu("W01", KASUS_GOAL[0].judul, KASUS_GOAL[0].deskripsi, KASUS_GOAL[0].deadline, D("2026-12-21"),
                _tm(3, "2026-12-21", "2026-12-27", "Agregasi dan groupby di pandas",
                    "Bisa merangkum data per kategori"),
                _tm(4, "2026-12-28", "2027-01-03", "Visualisasi dengan matplotlib"),
                [ProgresTask(minggu_ke=1 + i // 3, judul=j, menit=m, selesai=True) for i, (j, m) in
                 enumerate(_PROGRES_PY)], 60, "progres lancar (semua selesai)"),
    KasusMinggu("W02", KASUS_GOAL[0].judul, KASUS_GOAL[0].deskripsi, KASUS_GOAL[0].deadline, D("2026-12-21"),
                _tm(3, "2026-12-21", "2026-12-27", "Agregasi dan groupby di pandas",
                    "Bisa merangkum data per kategori"),
                _tm(4, "2026-12-28", "2027-01-03", "Visualisasi dengan matplotlib"),
                [ProgresTask(minggu_ke=1 + i // 3, judul=j, menit=m, selesai=i < 2) for i, (j, m) in
                 enumerate(_PROGRES_PY)], 60, "tertinggal (4 dari 6 task belum selesai)"),
    KasusMinggu("W03", KASUS_GOAL[1].judul, KASUS_GOAL[1].deskripsi, KASUS_GOAL[1].deadline, D("2026-12-17"),
                _tm(2, "2026-12-14", "2026-12-20", "Structure: subject-verb agreement & tenses",
                    "Akurasi soal structure latihan ≥ 60%"),
                _tm(3, "2026-12-21", "2026-12-27", "Listening Part A"),
                [ProgresTask(minggu_ke=1, judul="Kerjakan tes diagnostik TOEFL lengkap", menit=120, selesai=True),
                 ProgresTask(minggu_ke=1, judul="Analisis kesalahan tes diagnostik", menit=60, selesai=True),
                 ProgresTask(minggu_ke=1, judul="Hafalkan 50 kosakata akademik", menit=60, selesai=False)],
                90, "dirinci di tengah minggu (Kamis)"),
    KasusMinggu("W04", KASUS_GOAL[0].judul, KASUS_GOAL[0].deskripsi, KASUS_GOAL[0].deadline, D("2026-12-21"),
                _tm(3, "2026-12-21", "2026-12-27", "Agregasi dan groupby di pandas"),
                None,
                [ProgresTask(minggu_ke=2, judul=f"Latihan soal pandas bagian {i}", menit=120, selesai=False)
                 for i in range(1, 5)], 60, "waktu minggu ini habis oleh task lama"),
]


# ============================================================
# PEMERIKSAAN OTOMATIS
# ============================================================

def _cek_task(tasks: list[PlannedTask], n_min: int, n_max: int, batas_menit: Optional[int]) -> list[tuple]:
    nomor = [t.task_number for t in tasks]
    menit = [t.estimated_minutes for t in tasks]
    dep_salah = [(t.task_number, d) for t in tasks for d in t.depends_on if d not in nomor or d >= t.task_number]
    hasil = [
        ("jumlah task sesuai aturan", n_min <= len(tasks) <= n_max, f"{len(tasks)} task (aturan {n_min}–{n_max})"),
        ("nomor task unik & urut 1..N", nomor == list(range(1, len(tasks) + 1)), str(nomor)),
        ("dependensi hanya ke task sebelumnya", not dep_salah, f"salah: {dep_salah}" if dep_salah else "ok"),
        ("durasi tiap task 10–240 menit", all(10 <= m <= 240 for m in menit),
         f"min {min(menit, default=0)}, maks {max(menit, default=0)}"),
        ("judul task terisi", all(t.task_title.strip() for t in tasks), ""),
    ]
    if batas_menit is not None:
        hasil.append(("total menit muat di waktu luang", sum(menit) <= batas_menit,
                      f"{sum(menit)} / {batas_menit} menit"))
    return hasil


def cek_rencana(k: KasusGoal, raw: GoalPlan) -> list[tuple]:
    kerangka = kerangka_rencana(k.hari_ini, k.deadline)
    no_bulan = [b.bulan_ke for b in kerangka]
    no_minggu = [m.minggu_ke for b in kerangka for m in b.minggu]
    hari_m1 = kerangka[0].minggu[0].jumlah_hari
    judul_minggu = [w.title.strip().lower() for w in raw.weeks]
    batas = k.menit_harian * hari_m1 if k.menit_harian else None
    return [
        ("kerangka bulan diikuti persis", [m.number for m in raw.months] == no_bulan,
         f"{[m.number for m in raw.months]} vs {no_bulan}"),
        ("kerangka minggu diikuti persis", [w.number for w in raw.weeks] == no_minggu,
         f"{len(raw.weeks)} minggu vs {len(no_minggu)}"),
        ("target mingguan tidak ada yang kembar", len(set(judul_minggu)) == len(judul_minggu), ""),
        ("semua target punya judul & tujuan", all(t.title.strip() and t.description.strip()
                                                  for t in [*raw.months, *raw.weeks]), ""),
        *_cek_task(raw.first_week_tasks, 2, 10, batas),
    ]


def _batas_minggu(k: KasusMinggu) -> tuple[Optional[int], int]:
    """(batas menit task baru, jumlah task maksimal) — sama dengan logika prompt di ai_service."""
    if not k.menit_harian:
        return None, 10
    hari = (k.target.akhir - max(k.hari_ini, k.target.mulai)).days + 1
    sisa = k.menit_harian * hari - sum(p.menit or 0 for p in k.progres if not p.selesai)
    if sisa < A.MENIT_MINIMAL_MINGGU:
        return A.MENIT_MINIMAL_MINGGU, 1
    return sisa, 10


def cek_minggu(k: KasusMinggu, raw: WeekTasks) -> list[tuple]:
    batas, n_max = _batas_minggu(k)
    lama = [p.judul.lower() for p in k.progres]
    ulang = [t.task_title for t in raw.tasks
             if any(difflib.SequenceMatcher(None, t.task_title.lower(), j).ratio() >= 0.85 for j in lama)]
    return [*_cek_task(raw.tasks, 1, n_max, batas),
            ("tidak mengulang task lama", not ulang, f"mirip: {ulang}" if ulang else "ok")]


# ============================================================
# MENJALANKAN
# ============================================================

def _panggil(fungsi):
    mulai = time.perf_counter()
    try:
        return fungsi(), None, round(time.perf_counter() - mulai, 1)
    except A.AIServiceError as e:
        sebab = repr(e.__cause__)[:300] if e.__cause__ else ""
        return None, f"{e} {sebab}".strip(), round(time.perf_counter() - mulai, 1)


def jalankan_goal(k: KasusGoal, client) -> dict:
    req = GoalDecompositionRequest(judul_goal=k.judul, deskripsi=k.deskripsi, deadline=k.deadline,
                                   menit_harian=k.menit_harian)
    kerangka = kerangka_rencana(k.hari_ini, k.deadline)
    prompt = A._build_plan_prompt(req, k.hari_ini, kerangka)
    raw, err, detik = _panggil(lambda: A._panggil_llm(client, A.PLAN_SYSTEM_PROMPT, prompt, GoalPlan))
    r = {"id": k.id, "jenis": k.jenis, "fitur": "rencana goal", "detik": detik, "error": err, "prompt": prompt}
    if raw is None:
        return r
    r["mentah"] = raw.model_dump()
    r["cek_mentah"] = cek_rencana(k, raw)
    try:  # normalisasi mengubah objek di tempat → pakai salinan
        norm = A._normalize_plan(raw.model_copy(deep=True), kerangka)
        r["normal"] = norm.model_dump(mode="json")
        tasks = norm.task_minggu_ini
        hari_m1 = kerangka[0].minggu[0].jumlah_hari
        r["cek_normal"] = _cek_task(tasks, 1, 10, k.menit_harian * hari_m1 if k.menit_harian else None)
    except A.AIServiceError as e:
        r["error_normalisasi"] = str(e)
    return r


def jalankan_minggu(k: KasusMinggu, client) -> dict:
    req = RincianMingguRequest(judul_goal=k.judul_goal, deskripsi_goal=k.deskripsi_goal, deadline_goal=k.deadline_goal,
                               target=k.target, target_berikutnya=k.target_berikutnya, progres=k.progres,
                               menit_harian=k.menit_harian)
    prompt = A._build_week_prompt(req, max(k.hari_ini, k.target.mulai))
    raw, err, detik = _panggil(lambda: A._panggil_llm(client, A.WEEK_SYSTEM_PROMPT, prompt, WeekTasks))
    r = {"id": k.id, "jenis": k.jenis, "fitur": "rinci minggu", "detik": detik, "error": err, "prompt": prompt}
    if raw is None:
        return r
    r["mentah"] = raw.model_dump()
    r["cek_mentah"] = cek_minggu(k, raw)
    batas, n_max = _batas_minggu(k)
    norm = A._normalize_planned_tasks([t.model_copy(deep=True) for t in raw.tasks])
    r["normal"] = {"tasks": [t.model_dump() for t in norm]}
    r["cek_normal"] = _cek_task(norm, 1, 10, batas)
    return r


# ============================================================
# LAPORAN
# ============================================================

def _persen(a, b):
    return f"{a}/{b} ({100 * a / b:.0f}%)" if b else "-"


def ringkasan_md(hasil: list[dict], meta: dict) -> str:
    ok = [r for r in hasil if not r["error"]]
    lat = [r["detik"] for r in ok]
    L = ["# Validasi planner LLM", "",
         f"Model: `{meta['model']}` · dijalankan {meta['waktu']} · {meta['n_kasus']} kasus × {meta['ulang']} ulangan "
         f"= {len(hasil)} panggilan.", "",
         f"- Panggilan berhasil (JSON valid sesuai schema): **{_persen(len(ok), len(hasil))}**",
         f"- Latensi: median {statistics.median(lat):.1f} dtk, maks {max(lat):.1f} dtk" if lat else "- Latensi: -"]
    lolos_m = sum(all(c[1] for c in r["cek_mentah"]) for r in ok)
    lolos_n = sum(all(c[1] for c in r.get("cek_normal", [])) and "error_normalisasi" not in r for r in ok)
    L += [f"- Keluaran **mentah** LLM lolos semua aturan: **{_persen(lolos_m, len(ok))}**",
          f"- Setelah **normalisasi aplikasi** lolos semua aturan: **{_persen(lolos_n, len(ok))}**", "",
          "## Kepatuhan per aturan (keluaran mentah LLM)", "", "| Aturan | Lolos |", "|---|---|"]
    aturan: dict[str, list[bool]] = {}
    for r in ok:
        for nama, lolos, _ in r["cek_mentah"]:
            aturan.setdefault(nama, []).append(lolos)
    for nama, v in aturan.items():
        L.append(f"| {nama} | {_persen(sum(v), len(v))} |")
    L += ["", "## Per kasus", "", "| Kasus | Fitur | Kondisi | Hasil | Pelanggaran (mentah) | Detik |",
          "|---|---|---|---|---|---|"]
    for r in hasil:
        if r["error"]:
            L.append(f"| {r['id']} | {r['fitur']} | {r['jenis']} | GAGAL | {r['error'][:80]} | {r['detik']} |")
            continue
        salah = [f"{n} ({d})" for n, lolos, d in r["cek_mentah"] if not lolos]
        L.append(f"| {r['id']} | {r['fitur']} | {r['jenis']} | {'lolos' if not salah else 'melanggar'} | "
                 f"{'; '.join(salah) or '-'} | {r['detik']} |")
    L += ["", "Catatan: pelanggaran pada keluaran mentah diperbaiki normalisasi aplikasi (durasi dibatasi 10–240, "
          "nomor diurutkan ulang, dependensi maju/melingkar dibuang, kerangka tanggal selalu dari sistem). "
          "Total menit yang melebihi waktu luang TIDAK dikoreksi normalisasi.", "",
          "Kualitas isi (relevan, bisa langsung dikerjakan, realistis) dinilai manusia: lihat `rencana.md` dan "
          "`penilaian.csv`."]
    return "\n".join(L) + "\n"


def rencana_md(hasil: list[dict]) -> str:
    """Rencana yang mudah dibaca untuk penilaian manusia (ulangan pertama tiap kasus)."""
    L = ["# Rencana hasil planner (untuk dinilai)", "",
         "Nilai tiap kasus 1–5 di `penilaian.csv`: **relevansi** (sesuai goal), **actionable** (task bisa langsung "
         "dikerjakan), **realistis** (durasi & beban masuk akal), **urutan_logis** (target/task saling membangun).", ""]
    terlihat = set()
    semua = {k.id: k for k in [*KASUS_GOAL, *KASUS_MINGGU]}
    for r in hasil:
        if r["id"] in terlihat or r["error"]:
            continue
        terlihat.add(r["id"])
        k = semua[r["id"]]
        if isinstance(k, KasusGoal):
            L += [f"## {k.id} — {k.judul}", "",
                  f"Deskripsi: {k.deskripsi or '-'} · {k.hari_ini} → {k.deadline} · "
                  f"waktu luang: {k.menit_harian or 'tidak dibatasi'} menit/hari · kondisi: {k.jenis}", ""]
            for b in r["normal"]["bulan"]:
                L.append(f"- **{b['judul']}** — {b['deskripsi']}")
                for m in b["minggu"]:
                    L.append(f"  - Minggu {m['minggu_ke']} ({m['mulai']}–{m['akhir']}): {m['judul']}")
            tasks = r["normal"]["task_minggu_ini"]
            L += ["", "Task minggu ke-1:"]
        else:
            L += [f"## {k.id} — rinci minggu ke-{k.target.minggu_ke}: {k.target.judul}", "",
                  f"Goal: {k.judul_goal} · kondisi: {k.jenis}", "", "Progres sebelumnya:"]
            L += [f"- [{'x' if p.selesai else ' '}] {p.judul} ({p.menit} mnt)" for p in k.progres]
            tasks = r["normal"]["tasks"]
            L += ["", "Task baru:"]
        for t in tasks:
            dep = f" ← {t['depends_on']}" if t["depends_on"] else ""
            L.append(f"{t['task_number']}. {t['task_title']} — {t['estimated_minutes']} mnt, "
                     f"effort {t['effort_level']}, impact {t['impact_level']}{dep}")
        L.append(f"\nTotal: {sum(t['estimated_minutes'] for t in tasks)} menit\n")
    return "\n".join(L)


KRITERIA = ("relevansi", "actionable", "realistis", "urutan_logis")


def tulis_templat_penilaian(path: Path, hasil: list[dict]) -> None:
    ids = list(dict.fromkeys(r["id"] for r in hasil if not r["error"]))
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["kasus", "penilai", *KRITERIA, "catatan"])
        for i in ids:
            w.writerow([i, "", "", "", "", "", ""])


def rekap_penilaian(path: Path) -> str:
    with path.open(encoding="utf-8") as f:
        baris = [b for b in csv.DictReader(f) if all((b.get(k) or "").strip() for k in KRITERIA)]
    if not baris:
        return "Belum ada baris penilaian yang terisi lengkap."
    L = [f"Penilaian manusia: {len(baris)} baris, {len({b['penilai'] for b in baris})} penilai, "
         f"{len({b['kasus'] for b in baris})} kasus.", "", "| Kriteria | Rata-rata (1–5) | Min | Maks |", "|---|---|---|---|"]
    for k in KRITERIA:
        v = [int(b[k]) for b in baris]
        L.append(f"| {k} | {statistics.mean(v):.2f} | {min(v)} | {max(v)} |")
    return "\n".join(L)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--ulang", type=int, default=2, help="berapa kali tiap kasus dijalankan (default 2)")
    ap.add_argument("--kasus", help="hanya kasus tertentu, mis. G01,W02")
    ap.add_argument("--jeda", type=float, default=4.0, help="detik antar panggilan (batas kuota per menit)")
    ap.add_argument("--keluaran", type=Path, default=Path("laporan_llm"))
    ap.add_argument("--nilai", type=Path, help="rekap penilaian.csv yang sudah diisi, lalu keluar")
    a = ap.parse_args()

    if a.nilai:
        print(rekap_penilaian(a.nilai))
        return

    pilih = set(a.kasus.split(",")) if a.kasus else None
    goal = [k for k in KASUS_GOAL if not pilih or k.id in pilih]
    minggu = [k for k in KASUS_MINGGU if not pilih or k.id in pilih]
    client = A._get_client()
    hasil = []
    total = (len(goal) + len(minggu)) * a.ulang
    for u in range(a.ulang):
        for k in [*goal, *minggu]:
            r = jalankan_goal(k, client) if isinstance(k, KasusGoal) else jalankan_minggu(k, client)
            r["ulangan"] = u + 1
            hasil.append(r)
            status = "GAGAL: " + r["error"][:60] if r["error"] else (
                "lolos" if all(c[1] for c in r["cek_mentah"]) else "melanggar: " + ", ".join(
                    n for n, lolos, _ in r["cek_mentah"] if not lolos))
            print(f"[{len(hasil)}/{total}] {k.id} ulangan {u + 1}: {status} ({r['detik']} dtk)", flush=True)
            time.sleep(a.jeda)

    meta = {"model": settings.LLM_MODEL, "waktu": datetime.now().isoformat(timespec="minutes"),
            "n_kasus": len(goal) + len(minggu), "ulang": a.ulang}
    a.keluaran.mkdir(parents=True, exist_ok=True)
    (a.keluaran / "hasil.json").write_text(json.dumps({"meta": meta, "hasil": hasil}, indent=2, ensure_ascii=False,
                                                      default=str), encoding="utf-8")
    (a.keluaran / "ringkasan.md").write_text(ringkasan_md(hasil, meta), encoding="utf-8")
    (a.keluaran / "rencana.md").write_text(rencana_md(hasil), encoding="utf-8")
    if not (a.keluaran / "penilaian.csv").exists():  # jangan timpa penilaian yang sudah diisi
        tulis_templat_penilaian(a.keluaran / "penilaian.csv", hasil)
    print()
    print(ringkasan_md(hasil, meta))
    print(f"Laporan: {a.keluaran.resolve()}")


if __name__ == "__main__":
    main()
