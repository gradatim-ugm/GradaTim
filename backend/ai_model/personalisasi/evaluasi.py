"""Evaluasi model personalisasi + laporan siap lampiran (docs/AI.md §2 "Evaluasi").

- Metrik di data uji (minggu terakhir): ROC-AUC, F1, Brier score, log loss. Ambang F1 dipilih di data
  latih (bukan data uji) agar tidak curang.
- Semua metrik diberi **interval kepercayaan bootstrap 95%** (test set kecil).
- **Bootstrap berpasangan** untuk selisih AUC model − baseline: model dianggap menang bila batas bawah
  intervalnya > 0. Model hanya layak dipakai bila mengalahkan **kedua** baseline; bila tidak, hasil negatif
  itu dilaporkan apa adanya dan aplikasi tetap memakai heuristik.
- Selisih AUC varian B − A menjawab: apakah kuesioner mood menambah daya prediksi?
- Reliability plot (kalibrasi) per varian dan koefisien logistic regression (untuk penjelasan).

Catatan: bootstrap per baris mengabaikan korelasi antar sesi milik user yang sama, sehingga intervalnya
cenderung terlalu sempit. Ini dinyatakan sebagai keterbatasan di laporan.

Jalankan dari folder backend:
    .\\venv\\Scripts\\python.exe -m ai_model.personalisasi.evaluasi --data dataset.csv --keluaran laporan_model
    (tambahkan --tiruan bila datanya dari sintetis.py)

Simpan model untuk aplikasi (hanya varian yang layak; lihat artefak.py):
    ... --simpan-model ai_model/personalisasi/model
"""

import argparse
import json
import sys
from datetime import datetime
from pathlib import Path
from typing import Any, Callable, Optional

import matplotlib

matplotlib.use("Agg")  # tanpa layar (server / CI)
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
from sklearn.calibration import calibration_curve  # noqa: E402
from sklearn.metrics import f1_score  # noqa: E402

from ai_model.personalisasi.artefak import dari_pipeline, simpan  # noqa: E402
from ai_model.personalisasi.latih import (  # noqa: E402
    BASELINE, MODEL, VARIAN, HasilVarian, buat_model, latih_semua, muat_csv, siapkan,
)

N_BOOTSTRAP = 1000
METRIK = ("roc_auc", "f1", "brier", "log_loss")
_LEBIH_KECIL_LEBIH_BAIK = {"brier", "log_loss"}


def ambang_f1_terbaik(y: np.ndarray, p: np.ndarray) -> float:
    """Ambang peluang yang memaksimalkan F1 (dipakai di data latih)."""
    kandidat = np.unique(np.round(p, 4))
    if len(kandidat) > 200:
        kandidat = np.quantile(p, np.linspace(0.01, 0.99, 99))
    skor = [(f1_score(y, (p >= t).astype(int), zero_division=0), -abs(t - 0.5), t) for t in kandidat]
    return float(max(skor)[2])


def auc_cepat(y: np.ndarray, p: np.ndarray) -> Optional[float]:
    """ROC-AUC lewat statistik Mann–Whitney (rank rata-rata untuk nilai kembar); sama dengan
    sklearn.roc_auc_score tetapi jauh lebih cepat untuk ribuan ulangan bootstrap."""
    n_pos = int(y.sum())
    n_neg = len(y) - n_pos
    if n_pos == 0 or n_neg == 0:
        return None
    rank = pd.Series(p).rank(method="average").to_numpy()
    return float((rank[y == 1].sum() - n_pos * (n_pos + 1) / 2) / (n_pos * n_neg))


def _f1(y: np.ndarray, prediksi: np.ndarray) -> float:
    tp = int(((prediksi == 1) & (y == 1)).sum())
    penyebut = int(prediksi.sum()) + int(y.sum())
    return 2 * tp / penyebut if penyebut else 0.0


def _metrik_fn(nama: str, ambang: float) -> Callable[[np.ndarray, np.ndarray], Optional[float]]:
    def fn(y: np.ndarray, p: np.ndarray) -> Optional[float]:
        if nama == "roc_auc":
            return auc_cepat(y, p)
        if nama == "f1":
            return _f1(y, (p >= ambang).astype(int))
        if nama == "brier":
            return float(np.mean((p - y) ** 2))
        q = np.clip(p, 1e-6, 1 - 1e-6)
        return float(-np.mean(y * np.log(q) + (1 - y) * np.log(1 - q)))
    return fn


def bootstrap(y: np.ndarray, fn: Callable[[np.ndarray, np.ndarray], Optional[float]], *p: np.ndarray,
              n: int = N_BOOTSTRAP, seed: int = 0) -> dict[str, Optional[float]]:
    """Nilai titik + interval 95% persentil. `p` satu array (metrik) atau dua (selisih fn(p1) − fn(p2))."""
    def nilai(idx: Optional[np.ndarray]) -> Optional[float]:
        yy = y if idx is None else y[idx]
        vs = [fn(yy, pp if idx is None else pp[idx]) for pp in p]
        if any(v is None for v in vs):
            return None
        return vs[0] if len(vs) == 1 else vs[0] - vs[1]

    titik = nilai(None)
    rng = np.random.default_rng(seed)
    sampel = [v for v in (nilai(rng.integers(0, len(y), len(y))) for _ in range(n)) if v is not None]
    if titik is None or not sampel:
        return {"nilai": titik, "bawah": None, "atas": None}
    bawah, atas = np.percentile(sampel, [2.5, 97.5])
    return {"nilai": round(titik, 4), "bawah": round(float(bawah), 4), "atas": round(float(atas), 4)}


def evaluasi_varian(h: HasilVarian, n_bootstrap: int = N_BOOTSTRAP, seed: int = 0) -> dict[str, Any]:
    y_uji = h.uji["label"].to_numpy()
    y_latih = h.latih["label"].to_numpy()
    metrik: dict[str, Any] = {}
    for nama, p in h.peluang.items():
        ambang = ambang_f1_terbaik(y_latih, h.model[nama].predict_proba(h.latih)[:, 1])
        metrik[nama] = {"ambang_f1": round(ambang, 4)}
        for m in METRIK:
            metrik[nama][m] = bootstrap(y_uji, _metrik_fn(m, ambang), p, n=n_bootstrap, seed=seed)

    auc = _metrik_fn("roc_auc", 0.5)
    selisih = {
        model: {base: bootstrap(y_uji, auc, h.peluang[model], h.peluang[base], n=n_bootstrap, seed=seed)
                for base in BASELINE}
        for model in MODEL
    }
    menang = {model: all((s["bawah"] or 0) > 0 for s in selisih[model].values()) for model in MODEL}
    terbaik = max(MODEL, key=lambda m: metrik[m]["roc_auc"]["nilai"] or 0)
    return {
        "n_latih": len(h.latih),
        "n_uji": len(h.uji),
        "minggu_uji": str(h.uji["minggu"].min()),
        "tingkat_selesai_uji": round(float(y_uji.mean()), 4),
        "metrik": metrik,
        "selisih_auc_vs_baseline": selisih,
        "mengalahkan_kedua_baseline": menang,
        "model_terbaik": terbaik,
        "layak_dipakai": menang[terbaik],
    }


def koefisien_logistik(h: HasilVarian) -> list[dict[str, Any]]:
    """Koefisien logistic regression (fitur sudah distandarkan) urut |koefisien| terbesar.
    Positif = menaikkan peluang sesi dikerjakan. Pola umum gabungan semua user, bukan pola per orang."""
    pembungkus = h.model["logistik"]
    lr = pembungkus.estimator[-1]
    pasangan = sorted(zip(pembungkus.kolom, lr.coef_[0]), key=lambda x: -abs(x[1]))
    return [{"fitur": f, "koefisien": round(float(c), 4)} for f, c in pasangan]


def gambar_reliability(h: HasilVarian, keluaran: Path, n_bin: int = 8) -> Path:
    y = h.uji["label"].to_numpy()
    fig, ax = plt.subplots(figsize=(5.5, 5))
    ax.plot([0, 1], [0, 1], linestyle="--", color="grey", label="kalibrasi sempurna")
    for nama, p in h.peluang.items():
        frac, mean = calibration_curve(y, p, n_bins=n_bin, strategy="quantile")
        ax.plot(mean, frac, marker="o", label=nama)
    ax.set_xlabel("Peluang prediksi")
    ax.set_ylabel("Proporsi sesi benar-benar dikerjakan")
    ax.set_title(f"Reliability plot — varian {h.varian} (data uji)")
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.legend(loc="upper left", fontsize=8)
    fig.tight_layout()
    path = keluaran / f"reliability_{h.varian}.png"
    fig.savefig(path, dpi=120)
    plt.close(fig)
    return path


def evaluasi(df: pd.DataFrame, minggu_uji: int = 1, n_bootstrap: int = N_BOOTSTRAP,
             seed: int = 0) -> tuple[dict[str, Any], dict[str, HasilVarian]]:
    hasil = latih_semua(df, minggu_uji, seed)
    laporan: dict[str, Any] = {
        "dataset": {
            "baris": int(len(df)),
            "berlabel": int(df["label"].notna().sum()),
            "tingkat_konfirmasi": round(float(df["label"].notna().mean()), 4) if len(df) else None,
            "user": int(df["user"].nunique()),
            "minggu": int(df["minggu"].nunique()),
        },
        "varian": {v: evaluasi_varian(h, n_bootstrap, seed) for v, h in hasil.items()},
        "koefisien_logistik": {v: koefisien_logistik(h) for v, h in hasil.items()},
    }
    # B − A di baris uji yang sama: apakah mood menambah daya prediksi?
    a, b = hasil["A"], hasil["B"]
    terbaik_b = laporan["varian"]["B"]["model_terbaik"]
    terbaik_a = laporan["varian"]["A"]["model_terbaik"]
    laporan["selisih_auc_b_vs_a"] = bootstrap(
        b.uji["label"].to_numpy(), _metrik_fn("roc_auc", 0.5), b.peluang[terbaik_b], a.peluang[terbaik_a],
        n=n_bootstrap, seed=seed)
    return laporan, hasil


def _ci(x: dict[str, Optional[float]]) -> str:
    if x["nilai"] is None:
        return "–"
    if x["bawah"] is None:
        return f"{x['nilai']:.3f}"
    return f"{x['nilai']:.3f} [{x['bawah']:.3f}; {x['atas']:.3f}]"


def ringkasan_md(laporan: dict[str, Any], tiruan: bool = False) -> str:
    ds = laporan["dataset"]
    baris = ["# Evaluasi Model Personalisasi", ""]
    if tiruan:
        baris += ["> ⚠️ **DATA TIRUAN** (ai_model/personalisasi/sintetis.py). Angka di bawah hanya menguji "
                  "pipeline, **bukan hasil penelitian**.", ""]
    baris += [
        f"Dataset: {ds['baris']} sesi dari {ds['user']} user selama {ds['minggu']} minggu; "
        f"{ds['berlabel']} dikonfirmasi (tingkat konfirmasi {ds['tingkat_konfirmasi']:.0%}). "
        "Hanya sesi terkonfirmasi yang dipakai. Angka dalam kurung = interval kepercayaan bootstrap 95%.",
        "",
    ]
    for v in VARIAN:
        r = laporan["varian"][v]
        judul = "A — penjadwal, tanpa mood" if v == "A" else "B — rekomendasi hari ini, dengan mood"
        baris += [
            f"## Varian {judul}", "",
            f"Latih {r['n_latih']} sesi, uji {r['n_uji']} sesi (minggu mulai {r['minggu_uji']}); "
            f"tingkat selesai di data uji {r['tingkat_selesai_uji']:.0%}.", "",
            "| Model | Jenis | ROC-AUC ↑ | F1 ↑ | Brier ↓ | Log loss ↓ |",
            "| --- | --- | --- | --- | --- | --- |",
        ]
        for nama in (*MODEL, *BASELINE):
            m = r["metrik"][nama]
            jenis = "baseline" if nama in BASELINE else "model"
            baris.append(f"| {nama} | {jenis} | {_ci(m['roc_auc'])} | {_ci(m['f1'])} | "
                         f"{_ci(m['brier'])} | {_ci(m['log_loss'])} |")
        baris += ["", "Selisih ROC-AUC model − baseline (menang bila seluruh interval > 0):", ""]
        for model in MODEL:
            for base, s in r["selisih_auc_vs_baseline"][model].items():
                status = "menang" if (s["bawah"] or 0) > 0 else "belum terbukti"
                baris.append(f"- {model} − {base}: {_ci(s)} → **{status}**")
        terbaik = r["model_terbaik"]
        keputusan = (f"**{terbaik} layak dipakai** (mengalahkan kedua baseline)." if r["layak_dipakai"] else
                     f"**Belum layak dipakai**: {terbaik} belum terbukti mengalahkan kedua baseline; "
                     "aplikasi tetap memakai heuristik.")
        baris += ["", f"Keputusan: {keputusan}", "", f"![Reliability plot varian {v}](reliability_{v}.png)", ""]

    s = laporan["selisih_auc_b_vs_a"]
    baris += [
        "## Apakah kuesioner mood membantu?", "",
        f"Selisih ROC-AUC model terbaik varian B − varian A: {_ci(s)}. " +
        ("Mood **menambah** daya prediksi." if (s["bawah"] or 0) > 0 else
         "Belum terbukti mood menambah daya prediksi (interval memuat 0)."),
        "",
        "## Pola umum (koefisien logistic regression, varian A)", "",
        "Fitur distandarkan; positif = menaikkan peluang sesi dikerjakan. Ini pola gabungan semua user, "
        "bukan pola per orang.", "",
        "| Fitur | Koefisien |", "| --- | --- |",
    ]
    baris += [f"| {k['fitur']} | {k['koefisien']:+.3f} |" for k in laporan["koefisien_logistik"]["A"][:10]]
    baris += [
        "", "## Keterbatasan", "",
        "- Test set kecil; bootstrap per baris mengabaikan korelasi antar sesi milik user yang sama, sehingga "
        "interval cenderung terlalu sempit.",
        "- Hanya sesi terkonfirmasi yang dipakai; user yang rajin konfirmasi cenderung user yang rajin "
        "(bias seleksi). Tingkat konfirmasi dilaporkan di atas.",
        "- Fitur riwayat menganggap label sesi lampau sudah diketahui saat penjadwalan, padahal konfirmasi "
        "bisa terlambat hingga 48 jam.",
        "",
    ]
    return "\n".join(baris)


def tulis_laporan(laporan: dict[str, Any], hasil: dict[str, HasilVarian], keluaran: Path,
                  tiruan: bool = False) -> None:
    keluaran.mkdir(parents=True, exist_ok=True)
    (keluaran / "hasil.json").write_text(json.dumps({**laporan, "data_tiruan": tiruan}, indent=2,
                                                    ensure_ascii=False), encoding="utf-8")
    for h in hasil.values():
        gambar_reliability(h, keluaran)
    (keluaran / "ringkasan.md").write_text(ringkasan_md(laporan, tiruan), encoding="utf-8")


def simpan_model_final(df: pd.DataFrame, laporan: dict[str, Any], folder: Path, tiruan: bool = False,
                       paksa: bool = False) -> dict[str, tuple[Optional[Path], str]]:
    """Latih ulang logistic regression di SELURUH data berlabel (latih + uji) lalu simpan artefaknya,
    hanya untuk varian yang logistiknya terbukti mengalahkan kedua baseline (kecuali `paksa`)."""
    d = siapkan(df)
    hasil: dict[str, tuple[Optional[Path], str]] = {}
    for v in VARIAN:
        layak = laporan["varian"][v]["mengalahkan_kedua_baseline"]["logistik"]
        if not layak and not paksa:
            hasil[v] = (None, "logistik belum terbukti mengalahkan kedua baseline")
            continue
        model = buat_model("logistik", v).fit(d, d["label"])
        artefak = dari_pipeline(
            model, v, n_latih=len(d), dilatih_pada=datetime.now().isoformat(timespec="seconds"),
            data_tiruan=tiruan,
            catatan="" if layak else "DIPAKSA: belum terbukti mengalahkan baseline — hanya untuk uji coba",
        )
        hasil[v] = (simpan(artefak, folder), "layak" if layak else "dipaksa")
    return hasil


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data", type=Path, required=True, help="CSV hasil ekspor atau sintetis")
    parser.add_argument("--keluaran", type=Path, default=Path("laporan_model"))
    parser.add_argument("--minggu-uji", type=int, default=1)
    parser.add_argument("--bootstrap", type=int, default=N_BOOTSTRAP)
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--tiruan", action="store_true", help="tandai laporan sebagai hasil data tiruan")
    parser.add_argument("--simpan-model", type=Path, default=None,
                        help="folder model_A.json/model_B.json untuk aplikasi (hanya varian yang layak)")
    parser.add_argument("--paksa", action="store_true", help="simpan model walaupun belum layak (uji coba)")
    args = parser.parse_args()

    df = muat_csv(args.data)
    laporan, hasil = evaluasi(df, args.minggu_uji, args.bootstrap, args.seed)
    tulis_laporan(laporan, hasil, args.keluaran, args.tiruan)
    if args.simpan_model is not None:
        for v, (path, alasan) in simpan_model_final(df, laporan, args.simpan_model, args.tiruan, args.paksa).items():
            print(f"Model varian {v}: {path.resolve() if path else 'TIDAK disimpan'} ({alasan})")
    for v in VARIAN:
        r = laporan["varian"][v]
        print(f"Varian {v}: model terbaik {r['model_terbaik']} "
              f"(ROC-AUC {_ci(r['metrik'][r['model_terbaik']]['roc_auc'])}) → "
              f"{'LAYAK dipakai' if r['layak_dipakai'] else 'belum layak dipakai'}")
    print(f"Selisih AUC B − A (mood): {_ci(laporan['selisih_auc_b_vs_a'])}")
    print(f"Laporan → {(args.keluaran / 'ringkasan.md').resolve()}")


if __name__ == "__main__":
    main()
