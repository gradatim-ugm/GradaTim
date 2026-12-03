"use client";

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { usePathname, useRouter } from "next/navigation";
import { Menu } from "lucide-react";

import Sidebar from "./Sidebar";
import BrandLogo from "./BrandLogo";
import HeaderAkun from "./HeaderAkun";
import { useAuth } from "../context/AuthContext";
import { buttonClass } from "./dasar";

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

  // Di desktop yang di-scroll area konten, bukan window: kembali ke atas saat pindah halaman.
  const areaKontenRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    areaKontenRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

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
      <div className="flex min-h-screen items-center justify-center bg-canvas p-4 text-ink">
        {status === "error" ? (
          <div className="w-full max-w-sm rounded-xl bg-surface p-6 text-center shadow-sm">
            <p className="font-medium">
              Tidak bisa memuat akunmu
            </p>

            <p className="mt-2 text-sm text-muted">
              {errorMessage}
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={retry}
                className={buttonClass("primary")}
              >
                Coba lagi
              </button>

              <button
                type="button"
                onClick={logout}
                className={buttonClass("secondary")}
              >
                Keluar
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">
            Memuat...
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-canvas text-ink lg:h-dvh lg:overflow-hidden lg:p-3">

      {/* MAIN APPLICATION CONTAINER — di desktop setinggi layar; hanya area konten yang di-scroll */}
      <div className="relative mx-auto flex min-h-dvh w-full max-w-[1440px] bg-surface lg:h-full lg:min-h-0 lg:overflow-hidden lg:rounded-xl lg:border lg:border-line lg:shadow-sm">

        {/* RESPONSIVE SIDEBAR */}
        <Sidebar
          jumlahPerluKonfirmasi={
            perluKonfirmasi.length
          }
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        {/* MAIN CONTENT AREA */}
        <div ref={areaKontenRef} className="relative min-w-0 flex-1 lg:h-full lg:overflow-y-auto">

          {/* MOBILE AND TABLET HEADER */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 lg:hidden">

            <div className="flex min-w-0 items-center gap-3">

              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Buka menu navigasi"
                aria-expanded={sidebarOpen}
                aria-controls="dashboard-sidebar"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink transition hover:bg-sunken"
              >
                <Menu size={23} />
              </button>

              <BrandLogo className="text-lg" />

            </div>

            {/* USER AVATAR */}
            <HeaderAkun />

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