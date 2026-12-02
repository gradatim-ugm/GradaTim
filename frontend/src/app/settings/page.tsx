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
  "rounded-xl border border-[#E7DBCC] bg-[#FFFCF7] p-5 sm:p-7";

const fieldClass =
  "w-full rounded-lg border border-[#E5D9C9] bg-[#F4F0E7] px-4 py-3 text-sm text-[#64675E]";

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
        <header className="flex items-center justify-between border-b border-[#E9E0D4] pb-5">
          <p className="text-xs text-[#8B857B]">
            Pengaturan Akun
          </p>

          <div className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-[#D7B99B] text-sm font-medium text-white">
            {initials}
          </div>
        </header>

        {/* PAGE TITLE */}
        <section className="mt-7">
          <p className="text-xs font-bold tracking-[0.12em] text-[#506851]">
            PENGATURAN
          </p>

          <h1 className="mt-3 text-3xl font-medium tracking-tight text-[#30312B] md:text-4xl">
            Pengaturan Akun
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-[#8B857B]">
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
                className="shrink-0 text-[#506851]"
              />

              <h2 className="text-lg font-semibold">
                Profil Saya
              </h2>
            </div>

            <p className="mt-2 text-sm text-[#8B857B]">
              Informasi pribadi yang terhubung dengan akunmu.
            </p>

            <div className="mt-6 flex items-center gap-4">

              {/* AVATAR */}
              <div
                className="flex shrink-0 items-center justify-center rounded-full bg-[#D7B99B] text-xl font-semibold text-white"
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

                <p className="mt-1 break-all text-sm text-[#8B857B]">
                  {email}
                </p>

                {user && (
                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#E2EBDD] px-3 py-1 text-xs font-medium text-[#506851]">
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

            <p className="mt-4 text-xs leading-relaxed text-[#8B857B]">
              Informasi profil diambil dari akun yang
              terdaftar. Perubahan profil belum tersedia.
            </p>
          </section>

          {/* PREFERENSI PRODUKTIVITAS */}
          <section className={cardClass}>
            <div className="flex items-center gap-3">
              <Clock3
                size={21}
                className="shrink-0 text-[#506851]"
              />

              <h2 className="text-lg font-semibold">
                Preferensi Produktivitas
              </h2>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-[#8B857B]">
              Kelola aktivitas dan sesuaikan rutinitas
              dengan kebutuhanmu.
            </p>

            <div className="mt-5 space-y-3">

              {/* KALENDER */}
              <Link
                href="/calendar"
                className="flex items-center gap-3 rounded-xl border border-[#E7DBCC] bg-[#F7EEE3] p-4 transition hover:bg-[#F0E6D8]"
              >
                <div className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-lg bg-[#E5E8DC] text-[#506851]">
                  <CalendarDays size={19} />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold">
                    Jadwal &amp; Rutinitas
                  </h3>

                  <p className="mt-1 text-xs leading-relaxed text-[#8B857B]">
                    Lihat sesi, agenda, dan aktivitas
                    pada kalender.
                  </p>
                </div>

                <ChevronRight
                  size={18}
                  className="shrink-0 text-[#8B857B]"
                />
              </Link>

              {/* MOOD */}
              <Link
                href="/mood"
                className="flex items-center gap-3 rounded-xl border border-[#E7DBCC] bg-[#F7EEE3] p-4 transition hover:bg-[#F0E6D8]"
              >
                <div className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-lg bg-[#E5E8DC] text-[#506851]">
                  <Smile size={19} />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold">
                    Mood &amp; Kondisi Harian
                  </h3>

                  <p className="mt-1 text-xs leading-relaxed text-[#8B857B]">
                    Sesuaikan rekomendasi tugas dengan
                    kondisi dan kapasitas harianmu.
                  </p>
                </div>

                <ChevronRight
                  size={18}
                  className="shrink-0 text-[#8B857B]"
                />
              </Link>

            </div>
          </section>

          {/* PRIVASI DAN DATA */}
          <section className={cardClass}>
            <div className="flex items-center gap-3">
              <ShieldCheck
                size={21}
                className="shrink-0 text-[#506851]"
              />

              <h2 className="text-lg font-semibold">
                Privasi &amp; Data
              </h2>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-[#8B857B]">
              Informasi mengenai persetujuan penggunaan
              data untuk penelitian GradaTim.
            </p>

            <div className="mt-5 rounded-xl border border-[#E7DBCC] bg-[#F7EEE3] p-4">

              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">
                  Persetujuan Riset
                </h3>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${
                    sudahSetuju
                      ? "bg-[#E2EBDD] text-[#506851]"
                      : "bg-[#F8E1DA] text-[#8A3B2E]"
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

              <div className="mt-4 border-t border-[#E7DBCC] pt-4">
                <p className="text-xs text-[#8B857B]">
                  Tanggal Persetujuan
                </p>

                <p className="mt-1 text-sm font-medium">
                  {formatTanggal(
                    user?.persetujuan_riset_pada
                  )}
                </p>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-[#8B857B]">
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
                className="shrink-0 text-[#506851]"
              />

              <h2 className="text-lg font-semibold">
                Tentang GradaTim
              </h2>
            </div>

            <div className="mt-5 rounded-xl bg-[#F3EADD] p-5">
              <p className="text-xl font-bold text-[#506851]">
                <BrandLogo className="text-xl" />
              </p>

              <p className="mt-3 text-sm leading-relaxed text-[#64675E]">
                GradaTim membantu kamu memecah tujuan
                besar menjadi langkah-langkah kecil
                melalui perencanaan, penjadwalan,
                dan pemantauan produktivitas.
              </p>

              <p className="mt-3 text-xs text-[#8B857B]">
                Dikembangkan oleh Tim GradaTim.
              </p>
            </div>
          </section>

          {/* KELUAR AKUN */}
          <section className="rounded-xl border border-[#E5C9C1] bg-[#FFFCF7] p-5 sm:p-7">

            <div className="flex flex-wrap items-center justify-between gap-4">

              <div className="flex items-start gap-3">
                <LogOut
                  size={21}
                  className="mt-0.5 shrink-0 text-[#A64C43]"
                />

                <div>
                  <h2 className="text-lg font-semibold text-[#A64C43]">
                    Keluar dari Akun
                  </h2>

                  <p className="mt-2 text-sm leading-relaxed text-[#8B857B]">
                    Akhiri sesi penggunaan GradaTim
                    pada perangkat ini.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#D8AAA0] px-5 py-3 text-sm font-medium text-[#A64C43] transition hover:bg-[#F8E1DA] sm:w-auto"
              >
                <LogOut size={16} />
                Keluar
              </button>

            </div>
          </section>

        </div>

        {/* FOOTER */}
        <footer className="mt-8 pb-4 text-center">
          <p className="text-xs text-[#9A8F81]">
            GradaTim · Satu langkah kecil setiap hari.
          </p>
        </footer>

      </div>
    </DashboardLayout>
  );
}
