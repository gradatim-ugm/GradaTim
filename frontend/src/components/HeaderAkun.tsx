"use client";

import Link from "next/link";
import { Bell, CalendarDays, CheckCircle2, LogOut, Settings } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { useAuth } from "../context/AuthContext";
import UserAvatar from "./UserAvatar";
import { cn } from "./dasar/cn";
import SesiCard from "./jadwal/SesiCard";
import TombolPengingatBrowser from "./jadwal/TombolPengingatBrowser";
import { useSekarang, useSesiPerluKonfirmasi } from "./jadwal/hooks";

/** Tombol + panel yang menutup sendiri saat klik di luar atau tekan Escape. */
function Popover({
  tombol,
  label,
  lebar,
  children,
}: {
  tombol: (props: { buka: boolean; toggle: () => void; panelId: string }) => ReactNode;
  label: string;
  lebar: string;
  children: (tutup: () => void) => ReactNode;
}) {
  const [buka, setBuka] = useState(false);
  const akar = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!buka) return;
    function klikLuar(e: MouseEvent) {
      // Modal (mis. pindah sesi) dirender di dalam panel, jadi klik di dalamnya tidak menutup panel.
      if (!akar.current?.contains(e.target as Node)) setBuka(false);
    }
    function tombolKey(e: KeyboardEvent) {
      // Escape milik modal yang terbuka dari dalam panel; panel tetap terbuka.
      if (e.key === "Escape" && !document.querySelector('[aria-modal="true"]')) setBuka(false);
    }
    document.addEventListener("mousedown", klikLuar);
    document.addEventListener("keydown", tombolKey);
    return () => {
      document.removeEventListener("mousedown", klikLuar);
      document.removeEventListener("keydown", tombolKey);
    };
  }, [buka]);

  return (
    <div ref={akar} className="relative">
      {tombol({ buka, toggle: () => setBuka((b) => !b), panelId })}
      {buka && (
        <div
          id={panelId}
          role="dialog"
          aria-label={label}
          className={cn(
            "absolute right-0 top-full z-50 mt-2 max-w-[calc(100vw-32px)] rounded-xl border border-line bg-surface shadow-xl",
            lebar
          )}
        >
          {children(() => setBuka(false))}
        </div>
      )}
    </div>
  );
}

function PanelNotifikasi() {
  const sekarang = useSekarang();
  const { sesi } = useSesiPerluKonfirmasi(sekarang);
  const jumlah = sesi.length;

  return (
    <Popover
      label="Notifikasi"
      lebar="w-[380px]"
      tombol={({ buka, toggle, panelId }) => (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={buka}
          aria-controls={panelId}
          aria-label={jumlah > 0 ? `Notifikasi: ${jumlah} sesi perlu dikonfirmasi` : "Notifikasi"}
          className={cn(
            "relative flex h-9 w-9 items-center justify-center rounded-full text-muted transition hover:bg-sunken hover:text-ink",
            buka && "bg-sunken text-ink"
          )}
        >
          <Bell size={18} />
          {jumlah > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-ink">
              {jumlah}
            </span>
          )}
        </button>
      )}
    >
      {(tutup) => (
        <>
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="text-sm font-semibold text-ink">
              {jumlah > 0 ? `${jumlah} sesi perlu dikonfirmasi` : "Notifikasi"}
            </p>
            <Link
              href="/calendar"
              onClick={tutup}
              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              <CalendarDays size={15} /> Kalender
            </Link>
          </div>
          {jumlah === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
              <CheckCircle2 size={22} className="text-primary" />
              <p className="text-sm text-muted">Semua sesi sudah dikonfirmasi.</p>
            </div>
          ) : (
            <>
              <div className="max-h-[60vh] space-y-3 overflow-y-auto p-3">
                {sesi.map((s) => (
                  <SesiCard key={s.id_jadwal} sesi={s} sekarang={sekarang} tampilTanggal />
                ))}
              </div>
              <div className="border-t border-line px-4 py-3">
                <TombolPengingatBrowser />
              </div>
            </>
          )}
        </>
      )}
    </Popover>
  );
}

function MenuAkun() {
  const { user, logout } = useAuth();

  return (
    <Popover
      label="Menu akun"
      lebar="w-64"
      tombol={({ buka, toggle, panelId }) => (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={buka}
          aria-controls={panelId}
          aria-label="Menu akun"
          className="rounded-full transition hover:ring-2 hover:ring-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <UserAvatar />
        </button>
      )}
    >
      {(tutup) => (
        <div className="p-1.5">
          {user && (
            <div className="px-3 py-2.5">
              <p className="truncate text-sm font-semibold text-ink">{user.nama}</p>
              <p className="truncate text-sm text-muted">{user.email}</p>
            </div>
          )}
          <div className="my-1 border-t border-line" />
          <Link
            href="/settings"
            onClick={tutup}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink hover:bg-sunken"
          >
            <Settings size={16} className="text-muted" /> Profil & pengaturan
          </Link>
          <button
            type="button"
            onClick={() => {
              tutup();
              logout();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-danger hover:bg-danger/10"
          >
            <LogOut size={16} /> Keluar
          </button>
        </div>
      )}
    </Popover>
  );
}

/** Lonceng notifikasi + menu avatar. Dipakai di PageHeader (desktop) dan header mobile. */
export default function HeaderAkun() {
  return (
    <div className="flex items-center gap-2">
      <PanelNotifikasi />
      <MenuAkun />
    </div>
  );
}
