"""Dataset tiruan untuk menguji pipeline training model personalisasi (docs/AI.md §5 langkah 4).

Kolom dan formatnya sama persis dengan ekspor asli (`dataset_service.KOLOM`, docs/KAMUS_DATA_DATASET.md),
jadi pipeline yang lulus di data ini bisa langsung dipakai untuk data dogfooding.

**Bukan data asli.** Hanya untuk menguji kode; jangan dipakai sebagai hasil di laporan.

Pola tersembunyi yang seharusnya ditemukan model (lihat `peluang_selesai`):
- tiap user punya jam puncak (tipe pagi/malam); makin jauh dari jam itu, makin kecil peluang selesai
- task effort tinggi di malam hari (mulai >= 21.00) lebih sering gagal
- sesi ke-n di hari yang sama makin kecil peluangnya (lelah)
- deadline dekat (<= 2 hari) menaikkan peluang; akhir pekan sedikit menurunkan
- mood harian (laten) memengaruhi peluang, tapi hanya terlihat bila kuesioner diisi sebelum sesi mulai
- tingkat dasar tiap user berbeda, sehingga riwayat 7 hari informatif

Penjadwal tiruan meniru penjadwal asli: sesi ditaruh di slot kosong paling awal mulai jam luang user;
sebagian sesi (default 20%) memakai slot acak (eksplorasi). User lebih rajin mengonfirmasi sesi yang
selesai daripada yang gagal, sehingga bias konfirmasi ikut tersimulasi.

Jalankan dari folder backend:
    .\\venv\\Scripts\\python.exe -m ai_model.personalisasi.sintetis --keluaran dataset_sintetis.csv
"""

import argparse
import math
import random
import sys
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any, Optional

from app.services.dataset_service import KOLOM, KOLOM_MOOD, ringkasan, teks_ringkasan, tulis_csv
from app.services.jadwal_service import RIWAYAT_HARI, VERSI_FITUR

JAM_AKTIF_MULAI = 6.0
JAM_AKTIF_SELESAI = 22.0
LANGKAH_JAM = 0.25  # slot per 15 menit
DURASI_PILIHAN = (25, 30, 45, 60, 90)
LEVEL = ("low", "medium", "high")


@dataclass(frozen=True)
class UserTiruan:
    kode: str
    jam_puncak: float        # jam paling produktif (tipe pagi ≈ 8–9, tipe malam ≈ 19–20)
    dasar: float             # logit dasar peluang selesai
    jam_luang_kerja: float   # jam mulai luang Senin–Jumat (setelah kuliah/kerja)
    jam_luang_libur: float   # jam mulai luang Sabtu–Minggu
    rasio_konfirmasi: float  # peluang dasar sesi dikonfirmasi
    rasio_mood: float        # peluang mengisi kuesioner mood per hari


def _sigmoid(z: float) -> float:
    return 1 / (1 + math.exp(-z))


def peluang_selesai(user: UserTiruan, jam_mulai: float, hari: int, effort: Optional[str], urutan: int,
                    sisa_hari_deadline: Optional[int], mood_laten: float) -> float:
    """Peluang sebenarnya sesi dikerjakan (tidak terlihat oleh model)."""
    z = user.dasar
    z -= 0.025 * (jam_mulai - user.jam_puncak) ** 2
    z += {"low": 0.3, "medium": 0.0, "high": -0.3}.get(effort or "", 0.0)
    if effort == "high" and jam_mulai >= 21:
        z -= 1.0
    z -= 0.25 * (urutan - 1)
    if sisa_hari_deadline is not None and sisa_hari_deadline <= 2:
        z += 0.6
    if hari >= 5:
        z -= 0.3
    z += 0.6 * mood_laten
    return _sigmoid(z)


def buat_user(n_user: int, rng: random.Random) -> list[UserTiruan]:
    users = []
    for i in range(1, n_user + 1):
        tipe_pagi = i % 2 == 1
        users.append(UserTiruan(
            kode=f"u{i:02d}",
            jam_puncak=rng.gauss(8.5, 1.5) if tipe_pagi else rng.gauss(19.5, 1.5),
            dasar=rng.gauss(1.4, 0.7),
            jam_luang_kerja=rng.choice((6.0, 13.0, 16.0, 18.0)),
            jam_luang_libur=rng.choice((7.0, 8.0, 9.0, 10.0)),
            rasio_konfirmasi=rng.uniform(0.55, 0.95),
            rasio_mood=rng.uniform(0.3, 0.9),
        ))
    return users


def _bebas(terisi: list[tuple[float, float]], mulai: float, selesai: float) -> bool:
    return all(selesai <= a or mulai >= b for a, b in terisi)


def _slot_awal(terisi: list[tuple[float, float]], dari: float, durasi_jam: float) -> Optional[float]:
    """Slot kosong paling awal mulai `dari` (seperti penjadwal asli)."""
    t = dari
    while t + durasi_jam <= JAM_AKTIF_SELESAI:
        if _bebas(terisi, t, t + durasi_jam):
            return t
        t += LANGKAH_JAM
    return None


def _slot_acak(terisi: list[tuple[float, float]], durasi_jam: float, rng: random.Random) -> Optional[float]:
    """Slot kosong acak di jam aktif (eksplorasi)."""
    kandidat = []
    t = JAM_AKTIF_MULAI
    while t + durasi_jam <= JAM_AKTIF_SELESAI:
        if _bebas(terisi, t, t + durasi_jam):
            kandidat.append(t)
        t += LANGKAH_JAM
    return rng.choice(kandidat) if kandidat else None


def _jawaban_mood(mood_laten: float, rng: random.Random) -> list[int]:
    return [min(5, max(1, round(3 + mood_laten + rng.gauss(0, 0.7)))) for _ in range(5)]


def _sesi_user(user: UserTiruan, mulai: date, n_hari: int, rasio_eksplorasi: float,
               rng: random.Random) -> list[dict[str, Any]]:
    """Simulasikan sesi satu user hari demi hari; riwayat hanya dari sesi terkonfirmasi sebelum snapshot."""
    hasil: list[dict[str, Any]] = []
    for d in range(n_hari):
        hari_ini = mulai + timedelta(days=d)
        hari = hari_ini.weekday()
        libur = hari >= 5
        n_sesi = rng.randint(1, 3) if libur else rng.randint(2, 5)
        dari = user.jam_luang_libur if libur else user.jam_luang_kerja

        terisi: list[tuple[float, float, bool, int]] = []  # (mulai, selesai, eksplorasi, durasi)
        for _ in range(n_sesi):
            durasi = rng.choice(DURASI_PILIHAN)
            eksplorasi = rng.random() < rasio_eksplorasi
            interval = [(a, b) for a, b, _, _ in terisi]
            jam = _slot_acak(interval, durasi / 60, rng) if eksplorasi else _slot_awal(interval, dari, durasi / 60)
            if jam is not None:
                terisi.append((jam, jam + durasi / 60, eksplorasi, durasi))
        terisi.sort()

        # dijadwalkan malam sebelumnya; mood harian laten, kuesioner diisi pada jam acak (atau tidak sama sekali)
        snapshot = datetime.combine(hari_ini, datetime.min.time()) - timedelta(hours=rng.uniform(1, 6))
        mood_laten = rng.gauss(0, 1)
        jam_isi_mood = (min(JAM_AKTIF_SELESAI, max(JAM_AKTIF_MULAI, rng.gauss(9, 2.5)))  # kebanyakan pagi
                        if rng.random() < user.rasio_mood else None)
        jawaban = _jawaban_mood(mood_laten, rng)

        riwayat = [s for s in hasil
                   if s["label"] is not None and s["_selesai"] <= snapshot
                   and s["_mulai"] >= snapshot - timedelta(days=RIWAYAT_HARI)]
        n_selesai = sum(s["label"] == 1 for s in riwayat)
        n_dilewati = sum(s["label"] == 0 for s in riwayat)

        for urutan, (jam, jam_akhir, eksplorasi, durasi) in enumerate(terisi, start=1):
            waktu_mulai = datetime.combine(hari_ini, datetime.min.time()) + timedelta(hours=jam)
            effort = rng.choices(LEVEL, weights=(0.35, 0.45, 0.2))[0]
            impact = rng.choices(LEVEL, weights=(0.25, 0.45, 0.3))[0]
            sisa = None if rng.random() < 0.1 else min(rng.randint(0, 30), rng.randint(0, 30))
            p = peluang_selesai(user, jam, hari, effort, urutan, sisa, mood_laten)
            selesai = rng.random() < p
            dikonfirmasi = rng.random() < min(1.0, user.rasio_konfirmasi + (0.05 if selesai else -0.1))
            label = int(selesai) if dikonfirmasi else None
            mood_diisi = jam_isi_mood is not None and jam_isi_mood <= jam

            hasil.append({
                "id_sesi": None,  # diisi setelah semua user digabung
                "user": user.kode,
                "tanggal": hari_ini.isoformat(),
                "minggu": (hari_ini - timedelta(days=hari)).isoformat(),
                "status": {1: "selesai", 0: "dilewati", None: "tidak_diketahui"}[label],
                "label": label,
                "dipindah": int(rng.random() < 0.05),
                "eksplorasi": int(eksplorasi),
                "fitur_versi": VERSI_FITUR,
                "jam_mulai": jam,
                "hari": hari,
                "durasi_menit": durasi,
                "jam_sebelum_mulai": round((waktu_mulai - snapshot).total_seconds() / 3600, 2),
                "effort": effort,
                "impact": impact,
                "durasi_estimasi_task": durasi * rng.choice((1, 1, 2, 3)),
                "sisa_hari_deadline": sisa,
                "urutan_sesi_hari_itu": urutan,
                "jumlah_sesi_hari_itu": len(terisi),
                "riwayat_selesai": n_selesai,
                "riwayat_dilewati": n_dilewati,
                "tingkat_selesai_riwayat": (round(n_selesai / (n_selesai + n_dilewati), 4)
                                            if n_selesai + n_dilewati else None),
                "mood_diisi": int(mood_diisi),
                **{kolom: (jawaban[i] if mood_diisi else None)
                   for i, kolom in enumerate(KOLOM_MOOD)},
                "_mulai": waktu_mulai,
                "_selesai": waktu_mulai + timedelta(minutes=durasi),
                "_peluang": round(p, 4),
            })
    return hasil


def buat_dataset(n_user: int = 10, n_minggu: int = 3, mulai: date = date(2026, 12, 7),
                 rasio_eksplorasi: float = 0.2, seed: int = 0,
                 dengan_peluang: bool = False) -> list[dict[str, Any]]:
    """Baris dataset tiruan berformat sama dengan `dataset_service.baris_dataset`.

    `mulai` digeser ke Senin terdekat sebelumnya. `dengan_peluang=True` menambah kolom `_peluang`
    (peluang sebenarnya) untuk pengujian; kolom itu tidak ada di data asli dan tidak boleh dipakai model.
    """
    rng = random.Random(seed)
    senin = mulai - timedelta(days=mulai.weekday())
    semua: list[dict[str, Any]] = []
    for user in buat_user(n_user, rng):
        semua.extend(_sesi_user(user, senin, n_minggu * 7, rasio_eksplorasi, rng))
    semua.sort(key=lambda s: (s["_mulai"], s["user"]))

    hasil = []
    for i, s in enumerate(semua, start=1):
        baris = {k: s[k] for k in KOLOM}
        baris["id_sesi"] = i
        if dengan_peluang:
            baris["_peluang"] = s["_peluang"]
        hasil.append(baris)
    return hasil


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--keluaran", type=Path, default=Path("dataset_sintetis.csv"))
    parser.add_argument("--user", type=int, default=10)
    parser.add_argument("--minggu", type=int, default=3)
    parser.add_argument("--eksplorasi", type=float, default=0.2)
    parser.add_argument("--seed", type=int, default=0)
    args = parser.parse_args()

    baris = buat_dataset(n_user=args.user, n_minggu=args.minggu, rasio_eksplorasi=args.eksplorasi, seed=args.seed)
    tulis_csv(baris, args.keluaran)
    print(f"{len(baris)} baris TIRUAN → {args.keluaran.resolve()}\n")
    print(teks_ringkasan(ringkasan(baris)))


if __name__ == "__main__":
    main()
