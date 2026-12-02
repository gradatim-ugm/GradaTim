
"use client";

import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { usePathname, useRouter } from "next/navigation";
import { Menu } from "lucide-react";

import Sidebar from "./Sidebar";
import { useAuth } from "../context/AuthContext";
import {
  useSekarang,
  useSesiPerluKonfirmasi,
} from "./jadwal/hooks";

import { usePengingatKonfirmasi } from "./jadwal/usePengingatKonfirmasi";
import { useSusunUlangOtomatis } from "./jadwal/useSusunUlangOtomatis";

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const {
    status,
    user,
    errorMessage,
    keluarManual,
    retry,
    logout,
  } = useAuth();

  const router = useRouter();
  const pathname = usePathname();

  const [sidebarOpen, setSidebarOpen] = useState(false);

  // PENJADWALAN OTOMATIS
  useSusunUlangOtomatis();

  // PENGINGAT KONFIRMASI SESI
  const sekarang = useSekarang();

  const perluKonfirmasi =
    useSesiPerluKonfirmasi(sekarang).sesi;

  usePengingatKonfirmasi(
    perluKonfirmasi,
    sekarang
  );

  // PERSETUJUAN RISET
  const perluPersetujuan =
    status === "authenticated" &&
    !user?.persetujuan_riset_pada;

  // AUTHENTICATION GUARD
  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(
        keluarManual
          ? "/login"
          : `/login?next=${encodeURIComponent(pathname)}`
      );
    } else if (perluPersetujuan) {
      router.replace(
        `/persetujuan?next=${encodeURIComponent(pathname)}`
      );
    }
  }, [
    status,
    keluarManual,
    perluPersetujuan,
    router,
    pathname,
  ]);

  // MOBILE SIDEBAR BEHAVIOR
  useEffect(() => {
    if (!sidebarOpen) return;

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    }

    const desktopQuery = window.matchMedia(
      "(min-width: 1024px)"
    );

    function handleResize(event: MediaQueryListEvent) {
      if (event.matches) {
        setSidebarOpen(false);
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    desktopQuery.addEventListener(
      "change",
      handleResize
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;

      window.removeEventListener(
        "keydown",
        handleKeyDown
      );

      desktopQuery.removeEventListener(
        "change",
        handleResize
      );
    };
  }, [sidebarOpen]);

  // LOADING AND AUTH ERROR
  if (
    status !== "authenticated" ||
    perluPersetujuan
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#E9E6DF] p-4 text-[#30312B]">
        {status === "error" ? (
          <div className="w-full max-w-sm rounded-2xl bg-[#FFFAF3] p-6 text-center shadow-sm">
            <p className="font-medium">
              Tidak bisa memuat akunmu
            </p>

            <p className="mt-2 text-sm text-[#8B857B]">
              {errorMessage}
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={retry}
                className="rounded-lg bg-[#826049] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#6D4D38]"
              >
                Coba lagi
              </button>

              <button
                type="button"
                onClick={logout}
                className="rounded-lg border border-[#DDD2C3] bg-[#ECE9E1] px-5 py-2.5 text-sm font-medium"
              >
                Keluar
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-[#8B857B]">
            Memuat...
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#E9E6DF] text-[#30312B] lg:p-3">

      {/* MAIN APPLICATION CONTAINER */}
      <div className="mx-auto flex min-h-dvh w-full max-w-[1440px] bg-[#FFFAF3] lg:min-h-[calc(100dvh-24px)] lg:rounded-2xl lg:shadow-sm">

        {/* RESPONSIVE SIDEBAR */}
        <Sidebar
          jumlahPerluKonfirmasi={
            perluKonfirmasi.length
          }
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        {/* MAIN CONTENT AREA */}
        <div className="min-w-0 flex-1">

          {/* MOBILE AND TABLET HEADER */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#E9E0D4] bg-[#FFFAF3] px-4 py-3 lg:hidden">

            <div className="flex min-w-0 items-center gap-3">

              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Buka menu navigasi"
                aria-expanded={sidebarOpen}
                aria-controls="dashboard-sidebar"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E5D9C9] bg-[#F4F0E7] text-[#506851] transition hover:bg-[#E5E8DC]"
              >
                <Menu size={23} />
              </button>

              <span className="flex items-center gap-1 text-lg font-bold tracking-tight text-[#506851]">
                <span className="text-xl">✦</span>
                GradaTim
              </span>

            </div>

            {/* USER AVATAR */}
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D7B99B] text-sm font-semibold text-white">
              {user?.nama
                ?.trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((word) =>
                  word.charAt(0).toUpperCase()
                )
                .join("") || "U"}
            </div>

          </header>

          {/* PAGE CONTENT */}
          <main className="min-w-0 w-full px-4 py-5 sm:px-6 sm:py-7 lg:px-9 xl:px-12">
            {children}
          </main>

        </div>

      </div>
    </div>
  );
}
