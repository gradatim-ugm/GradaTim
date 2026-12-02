"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { toApiError, type ApiError } from "../../lib/api/client";
import { susunUlang, ubahSesi } from "../../lib/api/jadwal";
import { invalidateJadwal, useJadwalMinggu } from "../../lib/api/queries";
import type { HasilSusunUlangRead, SesiRead, SesiUpdate, SusunUlangRequest } from "../../lib/api/types";
import { sesiPerluKonfirmasi } from "../../lib/sesi";
import { awalMinggu, hariDalamMinggu, tambahHari, tanggalWib } from "../../lib/waktu";

/** Waktu sekarang, diperbarui tiap `intervalMs` — tombol konfirmasi muncul sendiri saat sesi mulai. */
export function useSekarang(intervalMs = 30_000): Date {
  const [sekarang, setSekarang] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setSekarang(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return sekarang;
}

/**
 * Sesi yang perlu dikonfirmasi user saat ini, urut waktu mulai — satu sumber untuk badge sidebar,
 * judul tab, notifikasi, dan kotak konfirmasi di Beranda/Kalender. Jendela konfirmasi 48 jam bisa
 * melewati batas minggu, jadi Senin/Selasa ikut memuat minggu lalu.
 */
export function useSesiPerluKonfirmasi(sekarang: Date): { sesi: SesiRead[]; isPending: boolean } {
  const hariIni = tanggalWib(sekarang);
  const senin = awalMinggu(hariIni);
  const butuhMingguLalu = hariDalamMinggu(hariIni) <= 1;
  const ini = useJadwalMinggu(senin);
  const lalu = useJadwalMinggu(tambahHari(senin, -7), butuhMingguLalu);

  const sesi = useMemo(
    () =>
      sesiPerluKonfirmasi(
        [...(butuhMingguLalu ? lalu.data?.sesi ?? [] : []), ...(ini.data?.sesi ?? [])],
        sekarang
      ),
    [butuhMingguLalu, lalu.data, ini.data, sekarang]
  );
  return { sesi, isPending: ini.isPending };
}

/** PATCH /jadwal/sesi/{id}: konfirmasi status dan/atau pindah waktu. */
export function useUbahSesi() {
  const queryClient = useQueryClient();
  return useMutation<SesiRead, ApiError, { idJadwal: number; perubahan: SesiUpdate }>({
    mutationFn: async ({ idJadwal, perubahan }) => {
      try {
        return await ubahSesi(idJadwal, perubahan);
      } catch (err) {
        throw toApiError(err);
      }
    },
    // status task ikut dihitung ulang backend; rekomendasi mood dihitung dari jadwal
    onSettled: () => invalidateJadwal(queryClient),
  });
}

/** POST /jadwal/susun-ulang. */
export function useSusunUlang() {
  const queryClient = useQueryClient();
  return useMutation<HasilSusunUlangRead, ApiError, SusunUlangRequest | void>({
    mutationFn: async (payload) => {
      try {
        return await susunUlang(payload ?? {});
      } catch (err) {
        throw toApiError(err);
      }
    },
    onSuccess: () => invalidateJadwal(queryClient),
  });
}
