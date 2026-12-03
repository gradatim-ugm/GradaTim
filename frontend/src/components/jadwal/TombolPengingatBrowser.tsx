"use client";

import { useSyncExternalStore } from "react";
import { BellRing } from "lucide-react";

import { izinNotifikasi, langganiIzinNotifikasi, mintaIzinNotifikasi } from "../../lib/notifikasi";

/** Ajakan mengaktifkan notifikasi browser untuk pengingat konfirmasi; hilang bila sudah diizinkan. */
export default function TombolPengingatBrowser() {
  const izin = useSyncExternalStore(langganiIzinNotifikasi, izinNotifikasi, () => "tidak_didukung" as const);

  if (izin === "tidak_didukung" || izin === "granted") return null;
  if (izin === "denied") {
    return (
      <p className="text-xs text-warning">
        Notifikasi diblokir browser. Izinkan lewat ikon gembok di address bar bila ingin diingatkan.
      </p>
    );
  }
  return (
    <button
      type="button"
      onClick={() => void mintaIzinNotifikasi()}
      className="inline-flex items-center gap-1.5 rounded-lg border border-accent bg-white px-3 py-1.5 text-xs font-medium text-warning hover:bg-warning/10"
    >
      <BellRing size={13} /> Ingatkan saya lewat notifikasi browser
    </button>
  );
}
