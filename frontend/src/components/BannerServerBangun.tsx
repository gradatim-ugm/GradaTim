"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { LoaderCircle } from "lucide-react";

import { URL_HEALTH } from "../lib/api/client";
import { bangunkanServer, langganiServerBangun, serverBangunSejak } from "../lib/api/serverBangun";

/** Setelah selama ini masih menunggu, kemungkinan bukan sekadar bangun tidur → sarankan muat ulang. */
const BATAS_WAJAR_DETIK = 75;

/**
 * Pemberitahuan global saat request lambat karena backend (Render free) baru bangun dari tidur.
 * Sekaligus memicu ping /health sekali saat aplikasi dibuka.
 */
export default function BannerServerBangun() {
  const sejak = useSyncExternalStore(langganiServerBangun, serverBangunSejak, () => null);
  const [sekarang, setSekarang] = useState(() => Date.now());

  useEffect(() => {
    bangunkanServer(URL_HEALTH);
  }, []);

  useEffect(() => {
    if (sejak === null) return;
    const timer = setInterval(() => setSekarang(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [sejak]);

  if (sejak === null) return null;
  const detik = Math.max(0, Math.floor((sekarang - sejak) / 1000));

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-3 z-50 mx-auto flex w-[calc(100%-32px)] max-w-md items-start gap-3 rounded-xl border border-[#D9A441] bg-[#FFF8EA] px-4 py-3 text-sm text-[#6B4E12] shadow-md"
    >
      <LoaderCircle size={18} className="mt-0.5 shrink-0 animate-spin" aria-hidden />
      <div>
        <p className="font-medium">Server sedang bangun... ({detik} dtk)</p>
        <p className="mt-0.5 text-xs text-[#7A5A1E]">
          {detik < BATAS_WAJAR_DETIK
            ? "Setelah lama tidak dipakai, server butuh sekitar 30–60 detik untuk menyala. Tunggu sebentar, tidak perlu muat ulang."
            : "Masih menunggu server. Bila tidak ada perubahan, coba muat ulang halaman."}
        </p>
      </div>
    </div>
  );
}
