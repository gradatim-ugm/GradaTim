"use client";

import BrandLogo from "../../components/BrandLogo";

import Link from "next/link";
import {
  UserRound,
  ShieldCheck,
  CalendarDays,
  Smile,
  ChevronRight,
  CheckCircle2,
  LogOut,
  Info,
  Clock3,
} from "lucide-react";

import DashboardLayout from "../../components/DashboardLayout";
import { useAuth } from "../../context/AuthContext";

const cardClass =
  "rounded-xl border border-line bg-surface p-5 sm:p-7";

const fieldClass =
  "w-full rounded-lg border border-line bg-sunken px-4 py-3 text-sm text-muted";

function formatTanggal(value: string | null | undefined) {
  if (!value) return "Belum tersedia";

  const [year, month, day] = value.slice(0, 10).split("-");

  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day)
  );

  if (Number.isNaN(date.getTime())) {
    return "Belum tersedia";
  }

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function SettingsPage() {
  const { user, logout } = useAuth();

  const nama = user?.nama || "Pengguna";
  const email = user?.email || "";

  const initials =
    nama
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word.charAt(0).toUpperCase())
      .join("") || "U";

  const sudahSetuju = Boolean(
    user?.persetujuan_riset_pada
  );

  function handleLogout() {
    const confirmed = window.confirm(
      "Apakah kamu yakin ingin keluar dari akun GradaTim?"
    );

    if (confirmed) {
      logout();
    }
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl">

        {/* HEADER */}
        <header className="flex items-center justify-between border-b border-line pb-5">
          <p className="text-xs text-muted">
            Pengaturan Akun
          </p>

          <div className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-accent/50 text-sm font-medium text-white">
            {initials}
          </div>
        </header>

        {/* PAGE TITLE */}
        <section className="mt-7">
          <p className="text-xs font-bold tracking-[0.12em] text-primary">
            PENGATURAN
          </p>

          <h1 className="mt-3 text-3xl font-medium tracking-tight text-ink md:text-4xl">
            Pengaturan Akun
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-muted">
            Kelola akun, rutinitas, dan pengalaman
            produktivitasmu bersama GradaTim.
          </p>
        </section>

        <div className="mt-7 space-y-5">

          {/* PROFIL SAYA */}
          <section className={cardClass}>
            <div className="flex items-center gap-3">
              <UserRound
                size={21}
                className="shrink-0 text-primary"
              />

              <h2 className="text-lg font-semibold">
                Profil Saya
              </h2>
            </div>

            <p className="mt-2 text-sm text-muted">
              Informasi pribadi yang terhubung dengan akunmu.
            </p>

            <div className="mt-6 flex items-center gap-4">

              {/* AVATAR */}
              <div
                className="flex shrink-0 items-center justify-center rounded-full bg-accent/50 text-xl font-semibold text-white"
                style={{
                  width: 64,
                  height: 64,
                  minWidth: 64,
                  minHeight: 64,
                }}
              >
                {initials}
              </div>

              {/* USER INFORMATION */}
              <div className="min-w-0 flex-1">
                <h3 className="break-words text-base font-semibold sm:text-lg">
                  {nama}
                </h3>

                <p className="mt-1 break-all text-sm text-muted">
                  {email}
                </p>

                {user && (
                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary">
                    <CheckCircle2 size={13} />
                    Akun Aktif
                  </span>
                )}
              </div>
            </div>

            {/* PROFILE FIELDS */}
            <div className="mt-6 grid gap-5 md:grid-cols-2">

              <div className="min-w-0">
                <label
                  htmlFor="nama"
                  className="mb-2 block text-sm font-medium"
                >
                  Nama Lengkap
                </label>

                <input
                  id="nama"
                  value={nama}
                  readOnly
                  className={fieldClass}
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-medium"
                >
                  Alamat Email
                </label>

                <input
                  id="email"
                  type="email"
                  value={email}
                  readOnly
                  className={fieldClass}
                />
              </div>

            </div>

            <p className="mt-4 text-xs leading-relaxed text-muted">
              Informasi profil diambil dari akun yang
              terdaftar. Perubahan profil belum tersedia.
            </p>
          </section>

          {/* PREFERENSI PRODUKTIVITAS */}
          <section className={cardClass}>
            <div className="flex items-center gap-3">
              <Clock3
                size={21}
                className="shrink-0 text-primary"
              />

              <h2 className="text-lg font-semibold">
                Preferensi Produktivitas
              </h2>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-muted">
              Kelola aktivitas dan sesuaikan rutinitas
              dengan kebutuhanmu.
            </p>

            <div className="mt-5 space-y-3">

              {/* KALENDER */}
              <Link
                href="/calendar"
                className="flex items-center gap-3 rounded-xl border border-line bg-sunken p-4 transition hover:bg-sunken"
              >
                <div className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <CalendarDays size={19} />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold">
                    Jadwal &amp; Rutinitas
                  </h3>

                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Lihat sesi, agenda, dan aktivitas
                    pada kalender.
                  </p>
                </div>

                <ChevronRight
                  size={18}
                  className="shrink-0 text-muted"
                />
              </Link>

              {/* MOOD */}
              <Link
                href="/mood"
                className="flex items-center gap-3 rounded-xl border border-line bg-sunken p-4 transition hover:bg-sunken"
              >
                <div className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Smile size={19} />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold">
                    Mood &amp; Kondisi Harian
                  </h3>

                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Sesuaikan rekomendasi tugas dengan
                    kondisi dan kapasitas harianmu.
                  </p>
                </div>

                <ChevronRight
                  size={18}
                  className="shrink-0 text-muted"
                />
              </Link>

            </div>
          </section>

          {/* PRIVASI DAN DATA */}
          <section className={cardClass}>
            <div className="flex items-center gap-3">
              <ShieldCheck
                size={21}
                className="shrink-0 text-primary"
              />

              <h2 className="text-lg font-semibold">
                Privasi &amp; Data
              </h2>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-muted">
              Informasi mengenai persetujuan penggunaan
              data untuk penelitian GradaTim.
            </p>

            <div className="mt-5 rounded-xl border border-line bg-sunken p-4">

              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">
                  Persetujuan Riset
                </h3>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${
                    sudahSetuju
                      ? "bg-primary-soft text-primary"
                      : "bg-danger/10 text-danger"
                  }`}
                >
                  {sudahSetuju && (
                    <CheckCircle2 size={14} />
                  )}

                  {sudahSetuju
                    ? "Sudah Disetujui"
                    : "Belum Disetujui"}
                </span>
              </div>

              <div className="mt-4 border-t border-line pt-4">
                <p className="text-xs text-muted">
                  Tanggal Persetujuan
                </p>

                <p className="mt-1 text-sm font-medium">
                  {formatTanggal(
                    user?.persetujuan_riset_pada
                  )}
                </p>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-muted">
                Status ini ditampilkan berdasarkan
                persetujuan yang tercatat pada akunmu.
              </p>

            </div>
          </section>

          {/* TENTANG APLIKASI */}
          <section className={cardClass}>
            <div className="flex items-center gap-3">
              <Info
                size={21}
                className="shrink-0 text-primary"
              />

              <h2 className="text-lg font-semibold">
                Tentang GradaTim
              </h2>
            </div>

            <div className="mt-5 rounded-xl bg-sunken p-5">
              <p className="text-xl font-bold text-primary">
                <BrandLogo className="text-xl" />
              </p>

              <p className="mt-3 text-sm leading-relaxed text-muted">
                GradaTim membantu kamu memecah tujuan
                besar menjadi langkah-langkah kecil
                melalui perencanaan, penjadwalan,
                dan pemantauan produktivitas.
              </p>

              <p className="mt-3 text-xs text-muted">
                Dikembangkan oleh Tim GradaTim.
              </p>
            </div>
          </section>

          {/* KELUAR AKUN */}
          <section className="rounded-xl border border-danger/30 bg-surface p-5 sm:p-7">

            <div className="flex flex-wrap items-center justify-between gap-4">

              <div className="flex items-start gap-3">
                <LogOut
                  size={21}
                  className="mt-0.5 shrink-0 text-danger"
                />

                <div>
                  <h2 className="text-lg font-semibold text-danger">
                    Keluar dari Akun
                  </h2>

                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    Akhiri sesi penggunaan GradaTim
                    pada perangkat ini.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-danger/30 px-5 py-3 text-sm font-medium text-danger transition hover:bg-danger/10 sm:w-auto"
              >
                <LogOut size={16} />
                Keluar
              </button>

            </div>
          </section>

        </div>

        {/* FOOTER */}
        <footer className="mt-8 pb-4 text-center">
          <p className="text-xs text-subtle">
            GradaTim · Satu langkah kecil setiap hari.
          </p>
        </footer>

      </div>
    </DashboardLayout>
  );
}
