"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

import type { SesiRead } from "../../lib/api/types";
import { izinNotifikasi, kirimNotifikasi } from "../../lib/notifikasi";
import { formatRentangJam, keWibNaive, parseWib, tanggalWib } from "../../lib/waktu";

/** Jam (WIB) pengingat akhir hari bila masih ada sesi yang belum dikonfirmasi (docs/AI.md §2). */
export const JAM_PENGINGAT_MALAM = 20;

const KUNCI_SESI = "gradatim-notif-sesi"; // id sesi yang sudah pernah dinotifikasi
const KUNCI_MALAM = "gradatim-notif-malam"; // tanggal WIB pengingat malam terakhir
const MAKS_ID_DISIMPAN = 200;

function baca(kunci: string): string | null {
  try {
    return localStorage.getItem(kunci);
  } catch {
    return null;
  }
}

function simpan(kunci: string, nilai: string) {
  try {
    localStorage.setItem(kunci, nilai);
  } catch {
    // mode privat / storage diblokir: paling buruk notifikasi bisa terulang
  }
}

function idSudahDinotifikasi(): Set<number> {
  try {
    return new Set(JSON.parse(baca(KUNCI_SESI) ?? "[]") as number[]);
  } catch {
    return new Set();
  }
}

/**
 * Pengingat konfirmasi sesi, dipasang sekali di DashboardLayout:
 * - judul tab diberi jumlah sesi yang perlu dikonfirmasi, mis. "(3) GradaTim";
 * - notifikasi browser sekali per sesi begitu sesi berakhir (beberapa sekaligus → satu notifikasi);
 * - pengingat akhir hari (≥ 20.00 WIB, sekali per hari) bila masih ada yang belum dikonfirmasi.
 * Notifikasi tidak ditampilkan saat user sedang melihat GradaTim (badge sudah cukup), tapi sesinya
 * tetap ditandai agar tidak muncul belakangan.
 */
export function usePengingatKonfirmasi(sesi: SesiRead[], sekarang: Date) {
  const router = useRouter();
  const pathname = usePathname();
  const jumlah = sesi.length;

  useEffect(() => {
    // Hormati judul halaman yang ada; cukup ganti/lepas awalan "(n) ".
    const lepasAwalan = () => document.title.replace(/^\(\d+\) /, "");
    document.title = jumlah > 0 ? `(${jumlah}) ${lepasAwalan()}` : lepasAwalan();
    // keluar dari dashboard (mis. logout): jangan tinggalkan angka di judul tab halaman login
    return () => {
      document.title = lepasAwalan();
    };
  }, [jumlah, pathname]);

  useEffect(() => {
    if (izinNotifikasi() !== "granted") return;
    const sedangDilihat = document.visibilityState === "visible" && document.hasFocus();
    const keKalender = () => router.push("/calendar#perlu-konfirmasi");

    const sudah = idSudahDinotifikasi();
    const baru = sesi.filter(
      (s) => parseWib(s.waktu_selesai).getTime() <= sekarang.getTime() && !sudah.has(s.id_jadwal)
    );
    if (baru.length > 0) {
      simpan(KUNCI_SESI, JSON.stringify([...sudah, ...baru.map((s) => s.id_jadwal)].slice(-MAKS_ID_DISIMPAN)));
      if (!sedangDilihat) {
        kirimNotifikasi(
          baru.length === 1
            ? {
                judul: "Sesi selesai — sudah dikerjakan?",
                isi: `${baru[0].nama_task} (${formatRentangJam(baru[0].waktu_mulai, baru[0].waktu_selesai)}). Tandai Selesai atau Tidak dikerjakan.`,
                tag: `sesi-${baru[0].id_jadwal}`,
                onKlik: keKalender,
              }
            : {
                judul: `${baru.length} sesi menunggu konfirmasi`,
                isi: "Tandai Selesai atau Tidak dikerjakan agar datanya bisa dipakai.",
                tag: "sesi-banyak",
                onKlik: keKalender,
              }
        );
      }
      return; // pengingat malam tidak perlu menumpuk dengan notifikasi barusan
    }

    const hari = tanggalWib(sekarang);
    const jamWib = Number(keWibNaive(sekarang).slice(11, 13));
    if (jumlah > 0 && jamWib >= JAM_PENGINGAT_MALAM && baca(KUNCI_MALAM) !== hari) {
      simpan(KUNCI_MALAM, hari);
      if (!sedangDilihat) {
        kirimNotifikasi({
          judul: "Pengingat akhir hari",
          isi: `${jumlah} sesi belum dikonfirmasi. Konfirmasi sebelum batas 48 jam habis.`,
          tag: "pengingat-malam",
          onKlik: keKalender,
        });
      }
    }
  }, [sesi, sekarang, jumlah, router]);
}
