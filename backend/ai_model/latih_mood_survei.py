"""Latih & uji model kapasitas mood dari data SURVEI ASLI (Google Form), menggantikan model sintetis lama.

Kenapa skrip baru: model lama (`train_model.py`) dilatih dari data acak yang labelnya dibuat dari aturan total
skor, jadi ia hanya menghafal aturan itu. Di sini label berasal dari kejadian nyata: berapa tugas yang benar-benar
selesai hari itu (laporan responden), dipetakan ke kapasitas aplikasi (max_tasks 2/4/6):

    selesai ≤ 2 → LOW · 3–4 → MEDIUM · ≥ 5 → HIGH

Fitur sama persis dengan aplikasi (5 jawaban 1–5 + total), jadi `mood_predictor.py` tidak berubah.

Pengujian (data sedikit → tidak memakai satu train/test split):
- cross-validation berulang (stratified k-fold, default 5 fold × 20 ulangan): tiap responden diprediksi model yang
  tidak pernah melihat jawabannya;
- pembanding: aturan if-else lama (`aturan_mood.py`) dan tebakan kelas terbanyak, dinilai pada responden yang sama;
- metrik utama balanced accuracy (tidak tertipu kelas mayoritas); juga macro-F1, akurasi, MAE (selisih level);
- "layak" ⇔ model terbaik mengalahkan KEDUA pembanding: batas bawah interval 95% bootstrap berpasangan dari
  selisih balanced accuracy > 0.

Label tersensor: responden yang menyelesaikan SEMUA rencananya tapi berlabel < HIGH (mis. rencana 2, selesai 2)
mungkin sebenarnya sanggup lebih. Jumlahnya dilaporkan dan hasil diuji ulang tanpa mereka (sensitivitas).

Pakai (dari folder backend, CSV = File → Download → CSV di tab Jawaban Google Form):
    .\\venv\\Scripts\\python.exe -m ai_model.latih_mood_survei --data survei_mood.csv
    ... --simpan        # tulis mood_model.pkl: model ML bila layak, kalau tidak aturan if-else (jujur)
    ... --simpan --paksa  # pakai model ML walau belum terbukti lebih baik (dicatat di metadata)
Latihan alur tanpa data asli:
    ... --buat-tiruan survei_tiruan.csv   lalu   --data survei_tiruan.csv --tiruan
"""

import argparse
import json
import re
import shutil
from datetime import datetime
from pathlib import Path

import sys

import joblib
from joblib import Parallel, delayed
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import RepeatedKFold, RepeatedStratifiedKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from ai_model.aturan_mood import AMBANG_LOW, AMBANG_MEDIUM, AturanSkor, kelas_dari_total

FOLDER_MODEL = Path(__file__).parent
KOLOM_JAWABAN = ["q1_focus", "q2_calm", "q3_motivated", "q4_sleep", "q5_readiness"]
FEATURE_COLUMNS = [*KOLOM_JAWABAN, "total_score"]  # sama dengan train_model.py & mood_predictor.py
LABEL = ("LOW", "MEDIUM", "HIGH")
MODEL = ("random_forest", "logistik")
BASELINE = ("aturan_lama", "mayoritas")
METODE = (*MODEL, *BASELINE)
N_MINIMUM = 15  # di bawah ini cross-validation tidak bermakna

# Kolom CSV dicari dari potongan teks pertanyaannya (urutan kolom di form boleh berubah).
KATA_KUNCI = {
    "q1_focus": "fokus",
    "q2_calm": "tenang",
    "q3_motivated": "termotivasi",
    "q4_sleep": "tidur",
    "q5_readiness": "siap",
    "rencana": "rencanakan",
    "selesai": "benar-benar selesai",
    "kegiatan": "kegiatan utama",  # opsional
}
KOLOM_WAKTU = ("timestamp", "stempel waktu", "cap waktu")
TEKS_FORM = {  # teks pertanyaan di form (dipakai --buat-tiruan agar CSV tiruan mirip ekspor asli)
    "q1_focus": "Seberapa fokus kamu hari ini?",
    "q2_calm": "Seberapa tenang perasaanmu?",
    "q3_motivated": "Seberapa termotivasi kamu?",
    "q4_sleep": "Seberapa cukup tidurmu semalam?",
    "q5_readiness": "Seberapa siap kamu menghadapi tugas?",
    "rencana": "Berapa tugas/kegiatan produktif yang kamu rencanakan hari ini? (belajar, tugas kuliah, kerja, proyek)",
    "selesai": "Berapa yang benar-benar selesai?",
    "kegiatan": "Kegiatan utama hari ini",
}


# ============================================================
# DATA
# ============================================================

def label_dari_selesai(selesai) -> np.ndarray:
    selesai = np.asarray(selesai)
    return np.where(selesai <= 2, 0, np.where(selesai <= 4, 1, 2)).astype(int)


def _angka(v) -> float:
    """'3' → 3, '6 atau lebih' → 6, kosong/teks bebas → NaN."""
    if pd.isna(v):
        return np.nan
    m = re.match(r"\s*(\d+)", str(v))
    return float(m.group(1)) if m else np.nan


def _petakan_kolom(kolom: list[str]) -> dict[str, str]:
    peta, kecil = {}, {k: k.lower() for k in kolom}
    for kunci, kata in KATA_KUNCI.items():
        cocok = [k for k in kolom if kata in kecil[k] and k not in peta.values()]
        if cocok:
            peta[kunci] = cocok[0]
        elif kunci != "kegiatan":
            raise ValueError(f"Kolom untuk '{kunci}' (teks memuat '{kata}') tidak ditemukan di CSV. Kolom: {kolom}")
    waktu = [k for k in kolom if kecil[k].strip() in KOLOM_WAKTU]
    if waktu:
        peta["waktu"] = waktu[0]
    return peta


def muat_survei(path) -> tuple[pd.DataFrame, dict]:
    """CSV ekspor Google Form → DataFrame bersih (+ label, tersensor) dan ringkasan pembersihan."""
    mentah = pd.read_csv(path, dtype=str)
    peta = _petakan_kolom(list(mentah.columns))
    df = pd.DataFrame({k: mentah[peta[k]].map(_angka) for k in [*KOLOM_JAWABAN, "rencana", "selesai"]})
    if "kegiatan" in peta:
        df["kegiatan"] = mentah[peta["kegiatan"]].fillna("").str.strip()
    if "waktu" in peta:
        df["waktu"] = pd.to_datetime(mentah[peta["waktu"]], errors="coerce", dayfirst=True)

    dibuang = {}

    def buang(alasan, masker):
        nonlocal df
        dibuang[alasan] = int(masker.sum())
        df = df[~masker]

    wajib = [*KOLOM_JAWABAN, "rencana", "selesai"]
    buang("kosong / tidak terbaca", df[wajib].isna().any(axis=1))
    buang("jawaban mood di luar 1–5", ((df[KOLOM_JAWABAN] < 1) | (df[KOLOM_JAWABAN] > 5)).any(axis=1))
    buang("selesai > rencana", df["selesai"] > df["rencana"])
    buang("tidak merencanakan apa pun (rencana 0)", df["rencana"] == 0)

    df = df.copy()
    df[wajib] = df[wajib].astype(int)
    df["total_score"] = df[KOLOM_JAWABAN].sum(axis=1)
    df["label"] = label_dari_selesai(df["selesai"])
    df["tersensor"] = (df["selesai"] == df["rencana"]) & (df["label"] < 2)
    df = df.reset_index(drop=True)

    info = {
        "file": Path(path).name,
        "n_mentah": len(mentah),
        "dibuang": dibuang,
        "n_bersih": len(df),
        "distribusi_label": {LABEL[i]: int((df["label"] == i).sum()) for i in range(3)},
        "n_tersensor": int(df["tersensor"].sum()),
        "rentang_waktu": None,
    }
    if "waktu" in df and df["waktu"].notna().any():
        info["rentang_waktu"] = [str(df["waktu"].min()), str(df["waktu"].max())]
    return df, info


def buat_csv_tiruan(path, n: int = 60, seed: int = 0) -> None:
    """CSV TIRUAN berformat ekspor Google Form — hanya untuk latihan alur & tes, BUKAN data penelitian."""
    rng = np.random.default_rng(seed)
    kondisi = rng.normal(0, 1, n)  # kondisi tersembunyi responden hari itu
    jawaban = np.clip(np.round(3 + kondisi[:, None] * 0.9 + rng.normal(0, 0.8, (n, 5))), 1, 5).astype(int)
    rencana = rng.integers(1, 8, n)
    sanggup = np.clip(np.round(3 + 1.4 * kondisi + 0.5 * (jawaban[:, 3] - 3) + rng.normal(0, 1.0, n)), 0, None)
    selesai = np.minimum(rencana, sanggup).astype(int)
    teks = lambda x: "6 atau lebih" if x >= 6 else str(int(x))  # noqa: E731
    baris = {
        "Timestamp": [f"02/12/2026 {19 + i % 5}:{i % 60:02d}:00" for i in range(n)],
        **{TEKS_FORM[k]: jawaban[:, j] for j, k in enumerate(KOLOM_JAWABAN)},
        TEKS_FORM["rencana"]: [teks(x) for x in rencana],
        TEKS_FORM["selesai"]: [teks(x) for x in selesai],
        TEKS_FORM["kegiatan"]: rng.choice(["Kuliah", "Kerja", "Libur", ""], n),
    }
    pd.DataFrame(baris).to_csv(path, index=False)


# ============================================================
# MODEL & METRIK
# ============================================================

def buat_model(nama: str, seed: int = 0):
    if nama == "random_forest":
        return RandomForestClassifier(n_estimators=100, min_samples_leaf=3, class_weight="balanced",
                                      random_state=seed)
    if nama == "logistik":
        return make_pipeline(StandardScaler(), LogisticRegression(class_weight="balanced", max_iter=2000))
    raise ValueError(nama)


def _cm(y, p) -> np.ndarray:
    """Confusion matrix 3×3; p boleh berdimensi (R, n) → hasil (R, 3, 3) sekaligus (cepat untuk bootstrap)."""
    p = np.atleast_2d(p)
    kode = 9 * np.arange(len(p))[:, None] + 3 * y[None, :] + p
    return np.bincount(kode.ravel(), minlength=9 * len(p)).reshape(len(p), 3, 3)


def _diag(cm):
    return np.diagonal(cm, axis1=1, axis2=2)


def _bacc(cm) -> np.ndarray:
    dukungan = cm.sum(axis=2)
    with np.errstate(invalid="ignore", divide="ignore"):
        return np.nanmean(np.where(dukungan > 0, _diag(cm) / dukungan, np.nan), axis=1)


def _f1(cm) -> np.ndarray:
    tp, kolom, baris = _diag(cm), cm.sum(axis=1), cm.sum(axis=2)
    ada = (kolom + baris) > 0
    with np.errstate(invalid="ignore", divide="ignore"):
        return np.nanmean(np.where(ada, 2 * tp / (kolom + baris), np.nan), axis=1)


def _akurasi(cm) -> np.ndarray:
    return _diag(cm).sum(axis=1) / cm.sum(axis=(1, 2))


def _mae(cm) -> np.ndarray:  # rata-rata selisih level (lebih kecil lebih baik)
    jarak = np.abs(np.subtract.outer(np.arange(3), np.arange(3)))
    return (cm * jarak).sum(axis=(1, 2)) / cm.sum(axis=(1, 2))


METRIK = {"balanced_accuracy": _bacc, "macro_f1": _f1, "akurasi": _akurasi, "mae_level": _mae}


def balanced_accuracy(y, p) -> float:
    return float(_bacc(_cm(np.asarray(y), np.asarray(p)))[0])


def macro_f1(y, p) -> float:
    return float(_f1(_cm(np.asarray(y), np.asarray(p)))[0])


def _splitter(y: np.ndarray, n_ulang: int, seed: int):
    jumlah = np.bincount(y, minlength=3)
    terkecil = jumlah[jumlah > 0].min()
    if terkecil >= 2:
        k = int(min(5, terkecil))
        return RepeatedStratifiedKFold(n_splits=k, n_repeats=n_ulang, random_state=seed), k
    k = int(min(5, len(y)))
    return RepeatedKFold(n_splits=k, n_repeats=n_ulang, random_state=seed), k


def prediksi_oof(X: np.ndarray, y: np.ndarray, n_ulang: int = 20, seed: int = 0) -> tuple[dict, int]:
    """Prediksi out-of-fold tiap metode: {nama: array (n_ulang, n)}."""
    splitter, k = _splitter(y, n_ulang, seed)
    P = {m: np.full((n_ulang, len(y)), -1, dtype=int) for m in METODE}
    lipatan = list(splitter.split(X, y))

    def satu_lipatan(i, latih, uji):
        r = i // k
        return {m: clone(buat_model(m, seed + r)).fit(X[latih], y[latih]).predict(X[uji]) for m in MODEL}

    # fold dijalankan paralel (RF di mesin lambat ±0,3 dtk/fit × 100 fit)
    hasil = Parallel(n_jobs=-1)(delayed(satu_lipatan)(i, la, uj) for i, (la, uj) in enumerate(lipatan))
    for i, ((latih, uji), pred) in enumerate(zip(lipatan, hasil)):
        r = i // k
        for m in MODEL:
            P[m][r, uji] = pred[m]
        P["mayoritas"][r, uji] = np.bincount(y[latih], minlength=3).argmax()
    P["aturan_lama"][:] = kelas_dari_total(X[:, 5])
    return P, k


def skor(y, P, fn) -> float:
    """Metrik dirata-rata atas ulangan CV; P berdimensi (R, n)."""
    return float(fn(_cm(y, P)).mean())


def bootstrap(y, fn, Pa, Pb=None, n: int = 1000, seed: int = 0) -> dict:
    """Interval 95% skor Pa (atau selisih Pa − Pb, berpasangan per responden), dirata-rata atas ulangan CV."""
    rng = np.random.default_rng(seed)
    nilai = skor(y, Pa, fn) - (skor(y, Pb, fn) if Pb is not None else 0.0)
    sampel = []
    for _ in range(n):
        i = rng.integers(0, len(y), len(y))
        s = skor(y[i], Pa[:, i], fn)
        if Pb is not None:
            s -= skor(y[i], Pb[:, i], fn)
        sampel.append(s)
    bawah, atas = np.percentile(sampel, [2.5, 97.5])
    return {"nilai": round(nilai, 4), "bawah": round(float(bawah), 4), "atas": round(float(atas), 4)}


# ============================================================
# EVALUASI
# ============================================================

def _matriks(df: pd.DataFrame) -> tuple[np.ndarray, np.ndarray]:
    return df[FEATURE_COLUMNS].to_numpy(float), df["label"].to_numpy(int)


def evaluasi(df: pd.DataFrame, n_ulang: int = 20, n_bootstrap: int = 1000, seed: int = 0) -> tuple[dict, dict]:
    if len(df) < N_MINIMUM:
        raise ValueError(f"Baru {len(df)} respons bersih; minimal {N_MINIMUM} agar cross-validation bermakna.")
    X, y = _matriks(df)
    P, k = prediksi_oof(X, y, n_ulang, seed)
    utama = METRIK["balanced_accuracy"]

    metrik = {}
    for m in METODE:
        metrik[m] = {nama: round(skor(y, P[m], fn), 4) for nama, fn in METRIK.items()}
        metrik[m]["balanced_accuracy_ci"] = bootstrap(y, utama, P[m], n=n_bootstrap, seed=seed)
    terbaik = max(MODEL, key=lambda m: metrik[m]["balanced_accuracy"])
    selisih = {m: {b: bootstrap(y, utama, P[m], P[b], n=n_bootstrap, seed=seed) for b in BASELINE} for m in MODEL}
    mengalahkan = {m: all(s["bawah"] > 0 for s in selisih[m].values()) for m in MODEL}

    # sensitivitas: tanpa label tersensor
    sisa = df[~df["tersensor"]]
    sensitivitas = {"n": len(sisa), "balanced_accuracy": None, "catatan": ""}
    if len(sisa) >= N_MINIMUM and sisa["label"].nunique() >= 2:
        Xs, ys = _matriks(sisa)
        Ps, _ = prediksi_oof(Xs, ys, max(5, n_ulang // 4), seed)
        sensitivitas["balanced_accuracy"] = {m: round(skor(ys, Ps[m], utama), 4) for m in METODE}
    else:
        sensitivitas["catatan"] = "data tanpa label tersensor terlalu sedikit untuk diuji ulang"

    rf_penuh = buat_model("random_forest", seed).fit(X, y)
    laporan = {
        "dibuat": datetime.now().isoformat(timespec="seconds"),
        "cv": {"fold": k, "ulangan": n_ulang, "bootstrap": n_bootstrap, "seed": seed},
        "metrik": metrik,
        "model_terbaik": terbaik,
        "selisih_balanced_accuracy_vs_baseline": selisih,
        "mengalahkan_kedua_baseline": mengalahkan,
        "layak_dipakai": mengalahkan[terbaik],
        "sensitivitas_tanpa_tersensor": sensitivitas,
        "korelasi_spearman_dengan_selesai": {
            f: round(float(v), 3) if pd.notna(v) else None
            for f, v in df[[*FEATURE_COLUMNS, "selesai"]].corr(method="spearman")["selesai"].drop("selesai").items()
        },
        "pentingnya_fitur_rf": dict(zip(FEATURE_COLUMNS, np.round(rf_penuh.feature_importances_, 3).tolist())),
        "confusion_matrix": {m: (_cm(y, P[m]).sum(axis=0) / n_ulang).round(1).tolist()
                             for m in (terbaik, "aturan_lama")},
    }
    return laporan, P


# ============================================================
# LAPORAN
# ============================================================

NAMA_METODE = {"random_forest": "Random Forest", "logistik": "Regresi logistik",
               "aturan_lama": "Aturan if-else lama", "mayoritas": "Tebak kelas terbanyak"}


def ringkasan_md(laporan: dict, info: dict, tiruan: bool = False) -> str:
    L = []
    if tiruan:
        L += ["> **DATA TIRUAN** — hanya latihan alur, bukan hasil penelitian.", ""]
    cv = laporan["cv"]
    L += ["# Model kapasitas mood dari data survei", "",
          f"Responden: **{info['n_bersih']}** respons bersih dari {info['n_mentah']} "
          f"(dibuang: {', '.join(f'{k} {v}' for k, v in info['dibuang'].items() if v) or 'tidak ada'}).",
          f"Distribusi label: {', '.join(f'{k} {v}' for k, v in info['distribusi_label'].items())}. "
          f"Label: selesai ≤2 LOW, 3–4 MEDIUM, ≥5 HIGH.",
          f"Pengujian: stratified {cv['fold']}-fold cross-validation × {cv['ulangan']} ulangan; "
          f"interval 95% dari {cv['bootstrap']} bootstrap berpasangan.", "",
          "| Metode | Balanced acc. (95% CI) | Macro-F1 | Akurasi | MAE level |", "|---|---|---|---|---|"]
    for m in METODE:
        r = laporan["metrik"][m]
        ci = r["balanced_accuracy_ci"]
        L.append(f"| {NAMA_METODE[m]} | {r['balanced_accuracy']:.3f} ({ci['bawah']:.3f}–{ci['atas']:.3f}) | "
                 f"{r['macro_f1']:.3f} | {r['akurasi']:.3f} | {r['mae_level']:.2f} |")
    t = laporan["model_terbaik"]
    L += ["", f"Selisih balanced accuracy **{NAMA_METODE[t]}** (model terbaik) terhadap pembanding:", ""]
    for b, s in laporan["selisih_balanced_accuracy_vs_baseline"][t].items():
        L.append(f"- vs {NAMA_METODE[b]}: {s['nilai']:+.3f} (95% CI {s['bawah']:+.3f} sampai {s['atas']:+.3f})")
    L += ["", "**Keputusan:** " + (
        f"{NAMA_METODE[t]} terbukti lebih baik dari kedua pembanding → dipakai aplikasi."
        if laporan["layak_dipakai"] else
        "model ML **belum terbukti** lebih baik dari aturan if-else / tebakan terbanyak pada data ini "
        "(interval selisih masih mencakup nol) → aplikasi memakai aturan if-else sampai data lebih banyak."), ""]
    L += ["Korelasi Spearman jawaban dengan jumlah tugas selesai: " + ", ".join(
        f"{f} {v:+.2f}" for f, v in laporan["korelasi_spearman_dengan_selesai"].items() if v is not None) + ".", ""]
    s = laporan["sensitivitas_tanpa_tersensor"]
    L.append(f"Label tersensor (semua rencana selesai tapi < HIGH): {info['n_tersensor']} respons. " + (
        "Tanpa mereka (n={}): ".format(s["n"]) + ", ".join(
            f"{NAMA_METODE[m]} {v:.3f}" for m, v in s["balanced_accuracy"].items())
        if s["balanced_accuracy"] else s["catatan"]) + ".")
    L += ["", "## Keterbatasan", "",
          "- Laporan diri (self-report), diisi malam hari: mood pagi diingat kembali, jumlah tugas diperkirakan sendiri.",
          "- Satu respons per orang per hari, responden dari lingkar pertemanan tim (bukan sampel acak).",
          "- Jumlah tugas selesai juga dipengaruhi rencana dan besar tugas, bukan hanya kondisi mood.",
          "- Data kecil → interval lebar; hasil perlu diuji ulang dengan data pemakaian aplikasi."]
    return "\n".join(L) + "\n"


def gambar(laporan: dict, folder: Path) -> None:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, ax = plt.subplots(figsize=(7, 3.6))
    nilai = [laporan["metrik"][m]["balanced_accuracy"] for m in METODE]
    ci = [laporan["metrik"][m]["balanced_accuracy_ci"] for m in METODE]
    err = [[v - c["bawah"] for v, c in zip(nilai, ci)], [c["atas"] - v for v, c in zip(nilai, ci)]]
    ax.barh([NAMA_METODE[m] for m in METODE][::-1], nilai[::-1], xerr=[e[::-1] for e in err],
            color=["#9aa5b1", "#9aa5b1", "#2f6fdf", "#2f6fdf"], capsize=4)
    ax.axvline(1 / 3, color="#c0392b", ls="--", lw=1, label="tebakan acak (1/3)")
    ax.set_xlim(0, 1)
    ax.set_xlabel("Balanced accuracy (cross-validation, 95% CI)")
    ax.legend(loc="lower right", fontsize=8)
    fig.tight_layout()
    fig.savefig(folder / "perbandingan.png", dpi=150)
    plt.close(fig)

    fig, axes = plt.subplots(1, 2, figsize=(8, 3.6))
    for ax, (m, cm) in zip(axes, laporan["confusion_matrix"].items()):
        cm = np.array(cm)
        ax.imshow(cm, cmap="Blues")
        for i in range(3):
            for j in range(3):
                ax.text(j, i, f"{cm[i, j]:.0f}", ha="center", va="center",
                        color="white" if cm[i, j] > cm.max() / 2 else "black")
        ax.set_xticks(range(3), LABEL)
        ax.set_yticks(range(3), LABEL)
        ax.set_xlabel("Prediksi")
        ax.set_ylabel("Label (survei)")
        ax.set_title(NAMA_METODE[m])
    fig.tight_layout()
    fig.savefig(folder / "confusion.png", dpi=150)
    plt.close(fig)


def tulis_laporan(laporan: dict, info: dict, folder, tiruan: bool = False) -> Path:
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    data = {"data_tiruan": tiruan, "dataset": info, **laporan}
    (folder / "hasil.json").write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    (folder / "ringkasan.md").write_text(ringkasan_md(laporan, info, tiruan), encoding="utf-8")
    gambar(laporan, folder)
    return folder


# ============================================================
# SIMPAN MODEL UNTUK APLIKASI
# ============================================================

def simpan_model(df: pd.DataFrame, laporan: dict, info: dict, folder=FOLDER_MODEL,
                 tiruan: bool = False, paksa: bool = False) -> tuple[Path, str]:
    """Tulis mood_model.pkl + model_metadata.json. Model ML hanya bila layak (atau dipaksa); selain itu aturan
    if-else. Model lama (sintetis) dicadangkan sekali sebagai *_sintetis_v1."""
    folder = Path(folder)
    if tiruan and folder.resolve() == FOLDER_MODEL.resolve():
        raise ValueError("Data tiruan tidak boleh menimpa model aplikasi; pakai folder lain.")
    X, y = _matriks(df)
    terbaik = laporan["model_terbaik"]
    catatan = ""
    if (laporan["layak_dipakai"] or paksa) and len(set(y)) == 3:
        jenis, model = terbaik, buat_model(terbaik, laporan["cv"]["seed"]).fit(X, y)
        if not laporan["layak_dipakai"]:
            catatan = "DIPAKSA: model belum terbukti lebih baik dari pembanding pada data survei."
    else:
        jenis, model = "aturan_lama", AturanSkor()
        catatan = ("Data survei tidak memuat ketiga kelas; memakai aturan." if len(set(y)) < 3 else
                   "Model ML belum terbukti lebih baik dari aturan pada data survei; aplikasi memakai aturan.")

    for nama, cadangan in (("mood_model.pkl", "mood_model_sintetis_v1.pkl"),
                           ("model_metadata.json", "model_metadata_sintetis_v1.json")):
        if (folder / nama).exists() and not (folder / cadangan).exists():
            shutil.copy2(folder / nama, folder / cadangan)

    path = folder / "mood_model.pkl"
    joblib.dump(model, path)
    m = laporan["metrik"]
    metadata = {
        "model_type": type(model).__name__,
        "jenis": jenis,
        "feature_columns": FEATURE_COLUMNS,
        "label_map": {"0": "LOW", "1": "MEDIUM", "2": "HIGH"},
        "sumber_data": "survei Google Form (laporan diri, anonim)",
        "data_tiruan": tiruan,
        "definisi_label": "jumlah tugas selesai hari itu: ≤2 LOW, 3–4 MEDIUM, ≥5 HIGH",
        "aturan_lama": f"total skor ≤{AMBANG_LOW} LOW, ≤{AMBANG_MEDIUM} MEDIUM, selain itu HIGH",
        "n_responden": info["n_bersih"],
        "rentang_waktu": info["rentang_waktu"],
        "evaluasi_cv": {
            **laporan["cv"],
            "balanced_accuracy": {k: m[k]["balanced_accuracy"] for k in METODE},
            "model_terbaik": terbaik,
            "selisih_vs_baseline": laporan["selisih_balanced_accuracy_vs_baseline"][terbaik],
            "layak_dipakai": laporan["layak_dipakai"],
        },
        "catatan": catatan,
        "dilatih_pada": datetime.now().isoformat(timespec="seconds"),
        "version": "2.0.0",
    }
    (folder / "model_metadata.json").write_text(json.dumps(metadata, indent=2, ensure_ascii=False),
                                                encoding="utf-8")
    return path, jenis


# ============================================================
# CLI
# ============================================================

def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", help="CSV ekspor Google Form")
    ap.add_argument("--keluaran", default="laporan_mood", help="folder laporan (default laporan_mood)")
    ap.add_argument("--ulang", type=int, default=20, help="ulangan cross-validation")
    ap.add_argument("--bootstrap", type=int, default=1000)
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--tiruan", action="store_true", help="tandai sebagai data tiruan (tidak bisa --simpan ke aplikasi)")
    ap.add_argument("--simpan", action="store_true", help="tulis mood_model.pkl + model_metadata.json")
    ap.add_argument("--paksa", action="store_true", help="pakai model ML walau belum terbukti lebih baik")
    ap.add_argument("--folder-model", default=str(FOLDER_MODEL), help=argparse.SUPPRESS)
    ap.add_argument("--buat-tiruan", metavar="CSV", help="buat CSV tiruan berformat Google Form lalu keluar")
    a = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):  # konsol Windows cp1252 tidak bisa mencetak ≤, ×, –
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    if a.buat_tiruan:
        buat_csv_tiruan(a.buat_tiruan, seed=a.seed)
        print(f"CSV tiruan ditulis ke {a.buat_tiruan}")
        return
    if not a.data:
        ap.error("--data wajib diisi")

    df, info = muat_survei(a.data)
    laporan, _ = evaluasi(df, a.ulang, a.bootstrap, a.seed)
    folder = tulis_laporan(laporan, info, a.keluaran, a.tiruan)
    print(ringkasan_md(laporan, info, a.tiruan))
    print(f"Laporan: {folder.resolve()}")
    if a.simpan:
        path, jenis = simpan_model(df, laporan, info, a.folder_model, a.tiruan, a.paksa)
        print(f"Model aplikasi ditulis ke {path} (jenis: {jenis})")


if __name__ == "__main__":
    main()
