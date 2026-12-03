"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, MoveRight, Undo2, X } from "lucide-react";

import type { SesiRead } from "../../lib/api/types";
import { LABEL_STATUS_SESI } from "../../lib/label";
import { SISA_JAM_PERINGATAN, aksiSesi, sisaJamKonfirmasi } from "../../lib/sesi";
import { formatRentangJam, formatTanggal } from "../../lib/waktu";
import { useUbahSesi } from "./hooks";
import PindahSesiModal from "./PindahSesiModal";
import ModalKonfirmasi from "../ModalKonfirmasi";

/** Warna kartu/blok per keadaan sesi (dipakai juga oleh grid kalender). */
export function gayaSesi(sesi: SesiRead, sekarang: Date): string {
  const aksi = aksiSesi(sesi, sekarang);
  if (sesi.status === "selesai") return "border-primary/60 bg-primary-soft text-primary-hover";
  // dilewati, atau terlewat tanpa konfirmasi sampai batas 48 jam habis → redup
  if (sesi.status === "dilewati" || aksi.lewatBatas) {
    return "border-line bg-sunken text-muted";
  }
  if (aksi.perluKonfirmasi && !aksi.berlangsung) return "border-accent bg-warning/10 text-warning";
  if (aksi.berlangsung) return "border-primary bg-primary-soft text-ink ring-1 ring-primary";
  return "border-primary/30 bg-primary-soft text-ink";
}

function labelKeadaan(sesi: SesiRead, sekarang: Date): string {
  const aksi = aksiSesi(sesi, sekarang);
  if (aksi.berlangsung && sesi.status === "terjadwal") return "Sedang berlangsung";
  if (sesi.status === "terjadwal" && aksi.perluKonfirmasi) return "Perlu konfirmasi";
  if (aksi.lewatBatas && (sesi.status === "terjadwal" || sesi.status === "tidak_diketahui")) {
    return "Tidak dikonfirmasi";
  }
  return LABEL_STATUS_SESI[sesi.status];
}

/**
 * Satu sesi beserta tombol konfirmasinya. Konfirmasi Selesai / Tidak dikerjakan adalah label data
 * model personalisasi (docs/AI.md §2), jadi tombolnya dibuat menonjol.
 */
export default function SesiCard({
  sesi,
  sekarang,
  tampilTanggal = false,
}: {
  sesi: SesiRead;
  sekarang: Date;
  tampilTanggal?: boolean;
}) {
  const ubah = useUbahSesi();
  const [pindah, setPindah] = useState(false);
  const [tanyaDilewati, setTanyaDilewati] = useState(false);
  const aksi = aksiSesi(sesi, sekarang);
  const sisaJam = sisaJamKonfirmasi(sesi, sekarang);

  function konfirmasi(status: "selesai" | "dilewati" | "terjadwal") {
    if (status === "dilewati" && !tanyaDilewati) {
      setTanyaDilewati(true);
      return;
    }
    setTanyaDilewati(false);
    ubah.mutate({ idJadwal: sesi.id_jadwal, perubahan: { status } });
  }

  return (
    <div className={`rounded-lg border p-4 ${gayaSesi(sesi, sekarang)}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className={`text-sm font-medium ${sesi.status === "selesai" ? "line-through decoration-1" : ""}`}>
            {sesi.nama_task}
          </p>
          <p className="mt-0.5 text-xs opacity-80">
            {tampilTanggal && `${formatTanggal(sesi.waktu_mulai, { weekday: "short", day: "numeric", month: "short" })} · `}
            {formatRentangJam(sesi.waktu_mulai, sesi.waktu_selesai)}
            {sesi.dipindah && " · dipindah"}
          </p>
          {sisaJam !== null && sisaJam <= SISA_JAM_PERINGATAN && (
            <p className="mt-0.5 text-xs font-semibold text-danger">
              Batas konfirmasi {sisaJam} jam lagi
            </p>
          )}
        </div>
        <span className="shrink-0 rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-medium">
          {labelKeadaan(sesi, sekarang)}
        </span>
      </div>

      {(aksi.bisaKonfirmasi || aksi.bisaBatalSelesai || aksi.bisaPindah) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {aksi.bisaKonfirmasi && (
            <>
              <button
                type="button"
                disabled={ubah.isPending}
                onClick={() => konfirmasi("selesai")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-white hover:bg-primary-hover disabled:opacity-60"
              >
                <Check size={14} /> Selesai
              </button>
              <button
                type="button"
                disabled={ubah.isPending}
                onClick={() => konfirmasi("dilewati")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3.5 py-2 text-xs font-medium hover:bg-sunken disabled:opacity-60"
              >
                <X size={14} /> Tidak dikerjakan
              </button>
            </>
          )}
          {aksi.bisaBatalSelesai && (
            <button
              type="button"
              disabled={ubah.isPending}
              onClick={() => konfirmasi("terjadwal")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-white/70 px-3 py-1.5 text-xs hover:bg-white disabled:opacity-60"
            >
              <Undo2 size={13} /> Batalkan selesai
            </button>
          )}
          {aksi.bisaPindah && (
            <button
              type="button"
              disabled={ubah.isPending}
              onClick={() => setPindah(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-white/70 px-3 py-1.5 text-xs hover:bg-white disabled:opacity-60"
            >
              <MoveRight size={13} /> Pindah
            </button>
          )}
        </div>
      )}

      {ubah.isError && !pindah && (
        <p role="alert" className="mt-2 text-xs text-danger">
          {ubah.error.message}
        </p>
      )}

      <Link href={`/goals/${sesi.id_goal}`} className="mt-2 inline-block text-xs underline opacity-70 hover:opacity-100">
        Lihat goal
      </Link>

      {pindah && <PindahSesiModal sesi={sesi} onTutup={() => setPindah(false)} />}
      {tanyaDilewati && (
        <ModalKonfirmasi
          judul="Tandai tidak dikerjakan?"
          pesan={<>Sesi <span className="font-medium text-ink">{sesi.nama_task}</span> akan ditandai tidak dikerjakan. Status ini tidak bisa diubah lagi.</>}
          labelKonfirmasi="Tandai tidak dikerjakan"
          bahaya
          onKonfirmasi={() => konfirmasi("dilewati")}
          onBatal={() => setTanyaDilewati(false)}
        />
      )}
    </div>
  );
}
