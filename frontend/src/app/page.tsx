"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";

import DashboardLayout from "../components/DashboardLayout";
import PageHeader from "../components/PageHeader";
import PrioritasUtama from "../components/PrioritasUtama";
import { Card } from "../components/dasar";
import KotakPerluKonfirmasi from "../components/jadwal/KotakPerluKonfirmasi";
import SesiCard from "../components/jadwal/SesiCard";
import {
  useSekarang,
  useSesiPerluKonfirmasi,
} from "../components/jadwal/hooks";
import BannerMood from "../components/mood/BannerMood";
import { errorBoxClass } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import {
  useGoals,
  useJadwalMinggu,
  useMoodHariIni,
  useTasks,
} from "../lib/api/queries";
import type { GoalRead } from "../lib/api/types";
import {
  ringkasanPerHari,
  sesiBerikutnyaHariIni,
  sesiPadaTanggal,
} from "../lib/sesi";
import {
  NAMA_HARI,
  awalMinggu,
  formatTanggal,
  hariIniWib,
  hariSeminggu,
  tanggalDari,
} from "../lib/waktu";
import { selisihHari } from "../lib/kalender";

function persen(bagian: number, total: number): number {
  return total > 0 ? Math.round((bagian / total) * 100) : 0;
}

function KartuGoal({
  goal,
  hariIni,
}: {
  goal: GoalRead;
  hariIni: string;
}) {
  const sisaHari = goal.deadline
    ? selisihHari(hariIni, tanggalDari(goal.deadline))
    : null;

  return (
    <Link
      href={`/goals/${goal.id_goal}`}
      className="block rounded-xl border border-line bg-surface p-5 transition hover:border-primary/60 hover:shadow-sm"
    >
      <p className="font-medium text-ink">
        {goal.judul_goal}
      </p>

      {goal.deadline && (
        <p className="mt-2 text-xs text-muted">
          Deadline{" "}
          {formatTanggal(goal.deadline, {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
          {sisaHari !== null &&
            (sisaHari > 0
              ? ` · ${sisaHari} hari lagi`
              : sisaHari === 0
                ? " · hari ini"
                : " · sudah lewat")}
        </p>
      )}

      <p className="mt-3 text-xs font-medium text-primary">
        Lihat rencana →
      </p>
    </Link>
  );
}

export default function Home() {
  const { user } = useAuth();
  const sekarang = useSekarang();
  const hariIni = hariIniWib();
  const senin = awalMinggu(hariIni);
  const [cari, setCari] = useState("");

  const jadwal = useJadwalMinggu(senin);
  const perluKonfirmasi =
    useSesiPerluKonfirmasi(sekarang).sesi;

  const tasks = useTasks();
  const goals = useGoals();
  const mood = useMoodHariIni();

  const sesiMingguIni = jadwal.data?.sesi ?? [];
  const semuaSesiHariIni = sesiPadaTanggal(
    sesiMingguIni,
    hariIni
  );

  const kataKunci = cari.trim().toLowerCase();

  const cocok = (teks: string) =>
    !kataKunci || teks.toLowerCase().includes(kataKunci);

  const sesiHariIni = semuaSesiHariIni.filter((s) =>
    cocok(s.nama_task)
  );

  const daftarGoal = (goals.data ?? []).filter((g) =>
    cocok(g.judul_goal)
  );

  const sesiSelesai = sesiMingguIni.filter(
    (s) => s.status === "selesai"
  ).length;

  const taskSelesai = (tasks.data ?? []).filter(
    (t) => t.status === "done"
  ).length;

  const totalTask = tasks.data?.length ?? 0;

  const progresSesi = persen(
    sesiSelesai,
    sesiMingguIni.length
  );

  const ringkasan = ringkasanPerHari(
    sesiMingguIni,
    hariSeminggu(hariIni)
  );

  const namaDepan = user?.nama.trim().split(/\s+/)[0];

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl space-y-6">

        {/* PAGE HEADER */}
        <PageHeader
          judul={
            namaDepan
              ? `Halo, ${namaDepan}!`
              : "Selamat datang kembali!"
          }
          meta={
            jadwal.isPending
              ? `${formatTanggal(hariIni)} · Memuat jadwal`
              : jadwal.isError
                ? `${formatTanggal(hariIni)} · Jadwal belum tersedia`
                : `${formatTanggal(hariIni)} · ${semuaSesiHariIni.length} sesi hari ini`
          }
          aksi={
            <Link
              href="/planning/step-1"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-primary-hover"
            >
              <Plus size={17} />
              Buat Rencana Baru
            </Link>
          }
        />

        {/* SEARCH */}
        <div className="flex w-full items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 sm:max-w-md">
          <Search
            size={17}
            className="shrink-0 text-muted"
          />

          <input
            value={cari}
            onChange={(event) =>
              setCari(event.target.value)
            }
            placeholder="Cari goal atau tugas hari ini..."
            aria-label="Cari goal atau tugas hari ini"
            className="w-full min-w-0 bg-transparent text-sm text-ink outline-none placeholder:text-subtle"
          />
        </div>

        {/* KONFIRMASI SESI DAN MOOD */}
        <div className="space-y-4">
          <KotakPerluKonfirmasi
            id="perlu-konfirmasi"
            sesi={perluKonfirmasi}
            sekarang={sekarang}
          />

          <BannerMood
            mood={mood.data}
            memuat={mood.isPending}
            sesiBerikutnya={sesiBerikutnyaHariIni(
              sesiMingguIni,
              hariIni,
              sekarang
            )}
          />

          {jadwal.isError && (
            <p role="alert" className={errorBoxClass}>
              Gagal memuat jadwal: {jadwal.error.message}
            </p>
          )}
        </div>

        {/* PRIORITAS UTAMA */}
        <PrioritasUtama />

        {/* STATISTIK */}
        <section className="grid gap-4 sm:grid-cols-2">
          <Card className="p-5">
            <p className="text-sm text-muted">
              Sesi Minggu Ini
            </p>

            <p className="mt-3 text-3xl font-bold text-primary">
              {jadwal.isPending || jadwal.isError
                ? "—"
                : `${progresSesi}%`}
            </p>

            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-sunken">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${progresSesi}%` }}
              />
            </div>

            <p className="mt-3 text-xs text-muted">
              {jadwal.isPending
                ? "Memuat data sesi..."
                : jadwal.isError
                  ? "Data sesi belum tersedia"
                  : `${sesiSelesai} dari ${sesiMingguIni.length} sesi selesai`}
            </p>
          </Card>

          <Card className="p-5">
            <p className="text-sm text-muted">
              Tugas Selesai
            </p>

            <p className="mt-3 text-3xl font-bold text-primary">
              {tasks.isPending || tasks.isError
                ? "—"
                : `${taskSelesai} dari ${totalTask}`}
            </p>

            <p className="mt-3 text-xs text-muted">
              {tasks.isPending
                ? "Memuat data tugas..."
                : tasks.isError
                  ? "Data tugas belum tersedia"
                  : "Total tugas dari seluruh goal."}
            </p>
          </Card>
        </section>

        {/* SESI HARI INI DAN RINGKASAN MINGGUAN */}
        <section className="grid items-start gap-4 md:grid-cols-2">

          {/* SESI HARI INI */}
          <Card
            className="min-w-0 p-5"
          >
            <h2 className="text-lg font-semibold text-ink">
              Sesi Hari Ini
            </h2>

            <p className="mt-1 text-sm text-muted">
              Jadwal aktivitas yang perlu kamu kerjakan.
            </p>

            <div className="mt-5 space-y-3">
              {jadwal.isPending ? (
                <p className="text-sm text-muted">
                  Memuat jadwal...
                </p>
              ) : jadwal.isError ? (
                <p className="text-sm text-danger">
                  Jadwal belum dapat dimuat.
                </p>
              ) : sesiHariIni.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-surface p-5 text-center">
                  <p className="text-sm font-medium text-ink">
                    {kataKunci
                      ? "Tidak ada sesi yang cocok"
                      : "Belum ada sesi hari ini"}
                  </p>

                  {!kataKunci && (
                    <p className="mt-2 text-xs text-muted">
                      Lihat kalender atau buat rencana baru
                      untuk memulai aktivitasmu.
                    </p>
                  )}
                </div>
              ) : (
                sesiHariIni.map((s) => (
                  <SesiCard
                    key={s.id_jadwal}
                    sesi={s}
                    sekarang={sekarang}
                  />
                ))
              )}
            </div>

            <Link
              href="/planning/step-1"
              className="mt-5 inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium text-primary transition hover:border-primary"
            >
              <Plus size={16} />
              Buat Rencana Baru
            </Link>
          </Card>

          {/* RINGKASAN MINGGUAN */}
          <Card className="p-5">
            <h2 className="text-lg font-semibold text-ink">
              Ringkasan Mingguan
            </h2>

            <p className="mt-1 text-sm text-muted">
              Progres sesi setiap hari dalam minggu ini.
            </p>

            <div className="mt-5 space-y-2">
              {jadwal.isPending ? (
                <p className="text-sm text-muted">
                  Memuat ringkasan...
                </p>
              ) : jadwal.isError ? (
                <p className="text-sm text-danger">
                  Ringkasan belum dapat dimuat.
                </p>
              ) : (
                ringkasan.map((hari, indeks) => (
                  <div
                    key={hari.tanggal}
                    className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 ${
                      hari.tanggal === hariIni
                        ? "border-primary/60 bg-primary-soft"
                        : "border-line bg-sunken"
                    }`}
                  >
                    <span className="text-sm font-medium text-ink">
                      {NAMA_HARI[indeks]}
                    </span>

                    <span className="text-right text-sm text-muted">
                      {hari.total === 0
                        ? "Tidak ada sesi"
                        : `${hari.selesai}/${hari.total} sesi selesai`}
                    </span>
                  </div>
                ))
              )}
            </div>

            <Link
              href="/calendar"
              className="mt-5 inline-flex items-center justify-center rounded-lg bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-primary-hover"
            >
              Lihat Kalender →
            </Link>
          </Card>
        </section>

        {/* RENCANA SAYA */}
        <section>
          <div>
            <h2 className="text-lg font-semibold text-ink">
              Rencana Saya
            </h2>

            <p className="mt-1 text-sm text-muted">
              Goal yang sedang kamu kejar.
            </p>
          </div>

          <div className="mt-4">
            {goals.isPending ? (
              <p className="text-sm text-muted">
                Memuat rencana...
              </p>
            ) : goals.isError ? (
              <p role="alert" className={errorBoxClass}>
                {goals.error.message}
              </p>
            ) : daftarGoal.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line bg-surface p-8 text-center">
                <p className="font-medium text-ink">
                  {kataKunci
                    ? "Tidak ada goal yang cocok."
                    : "Belum ada rencana"}
                </p>

                {!kataKunci && (
                  <>
                    <p className="mt-2 text-sm text-muted">
                      Buat goal pertamamu dan susun rencana
                      dengan bantuan AI.
                    </p>

                    <Link
                      href="/planning/step-1"
                      className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-primary-hover"
                    >
                      <Plus size={16} />
                      Buat Rencana Baru
                    </Link>
                  </>
                )}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {daftarGoal.map((g) => (
                  <KartuGoal
                    key={g.id_goal}
                    goal={g}
                    hariIni={hariIni}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}