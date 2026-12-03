"use client";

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

import BrandLogo from "../../components/BrandLogo";
import DashboardLayout from "../../components/DashboardLayout";
import PageHeader from "../../components/PageHeader";
import {
  Button,
  Card,
  Badge,
} from "../../components/dasar";
import { useAuth } from "../../context/AuthContext";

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
      <div className="mx-auto min-w-0 max-w-5xl">

        {/* PAGE HEADER */}
        <PageHeader
          judul="Pengaturan"
          meta="Profil, preferensi, dan privasi akun"
        />

        <div className="mt-6 space-y-5">

          {/* PROFIL SAYA */}
          <Card className="min-w-0 p-5 sm:p-7">
            <div className="flex items-center gap-3">
              <UserRound
                size={21}
                className="shrink-0 text-primary"
              />

              <h2 className="text-lg font-semibold text-ink">
                Profil Saya
              </h2>
            </div>

            <p className="mt-2 text-sm text-muted">
              Informasi pribadi yang terhubung dengan akunmu.
            </p>

            <div className="mt-6 flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary-soft text-lg font-semibold text-primary sm:h-16 sm:w-16 sm:text-xl">
                {initials}
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="break-words text-base font-semibold text-ink sm:text-lg">
                  {nama}
                </h3>

                <p className="mt-1 break-all text-sm text-muted">
                  {email}
                </p>

                {user && (
                  <Badge
                    tone="success"
                    className="mt-2"
                  >
                    <CheckCircle2 size={13} />
                    Akun Aktif
                  </Badge>
                )}
              </div>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div className="min-w-0">
                <label
                  htmlFor="nama"
                  className="mb-2 block text-sm font-medium text-ink"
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
                  className="mb-2 block text-sm font-medium text-ink"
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
          </Card>

          {/* PREFERENSI PRODUKTIVITAS */}
          <Card className="min-w-0 p-5 sm:p-7">
            <div className="flex items-center gap-3">
              <Clock3
                size={21}
                className="shrink-0 text-primary"
              />

              <h2 className="text-lg font-semibold text-ink">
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
                className="flex items-center gap-3 rounded-lg border border-line bg-surface p-4 transition hover:bg-sunken"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <CalendarDays size={19} />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-ink">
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
                className="flex items-center gap-3 rounded-lg border border-line bg-surface p-4 transition hover:bg-sunken"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Smile size={19} />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-ink">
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
          </Card>

          {/* PRIVASI DAN DATA */}
          <Card className="min-w-0 p-5 sm:p-7">
            <div className="flex items-center gap-3">
              <ShieldCheck
                size={21}
                className="shrink-0 text-primary"
              />

              <h2 className="text-lg font-semibold text-ink">
                Privasi &amp; Data
              </h2>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-muted">
              Informasi mengenai persetujuan penggunaan
              data untuk penelitian GradaTim.
            </p>

            <div className="mt-5 rounded-xl border border-line bg-sunken p-4">

              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-ink">
                  Persetujuan Riset
                </h3>

                <Badge
                  tone={sudahSetuju ? "success" : "danger"}
                >
                  {sudahSetuju && (
                    <CheckCircle2 size={14} />
                  )}

                  {sudahSetuju
                    ? "Sudah Disetujui"
                    : "Belum Disetujui"}
                </Badge>
              </div>

              <div className="mt-4 border-t border-line pt-4">
                <p className="text-xs text-muted">
                  Tanggal Persetujuan
                </p>

                <p className="mt-1 text-sm font-medium text-ink">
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
          </Card>

          {/* TENTANG APLIKASI */}
          <Card className="min-w-0 p-5 sm:p-7">
            <div className="flex items-center gap-3">
              <Info
                size={21}
                className="shrink-0 text-primary"
              />

              <h2 className="text-lg font-semibold text-ink">
                Tentang GradaTim
              </h2>
            </div>

            <div className="mt-5 rounded-xl bg-sunken p-5">
              <div className="text-xl font-bold text-primary">
                <BrandLogo className="text-xl" />
              </div>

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
          </Card>

          {/* KELUAR AKUN */}
          <Card className="min-w-0 border-danger/30 p-5 sm:p-7">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

              <div className="flex items-start gap-3">
                <LogOut
                  size={21}
                  className="mt-0.5 shrink-0 text-danger"
                />

                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-danger">
                    Keluar dari Akun
                  </h2>

                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    Akhiri sesi penggunaan GradaTim
                    pada perangkat ini.
                  </p>
                </div>
              </div>

              <Button
                type="button"
                onClick={handleLogout}
                className="w-full shrink-0 sm:w-auto"
              >
                <LogOut size={16} />
                Keluar
              </Button>

            </div>
          </Card>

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