"use client";

import { useMemo } from "react";
import { ListTodo } from "lucide-react";

import DashboardLayout from "../../components/DashboardLayout";
import PageHeader from "../../components/PageHeader";
import { ButtonLink, Card, EmptyState } from "../../components/dasar";
import { errorBoxClass } from "../../components/ui";
import { LEVEL, statistikTask, type Level } from "../../lib/analitik";
import { useTasks } from "../../lib/api/queries";
import { labelLevel } from "../../lib/label";
import { hariIniWib } from "../../lib/waktu";

// Intensitas satu warna: makin tinggi level, makin pekat.
const warnaLevel: Record<Level, string> = {
  high: "bg-primary",
  medium: "bg-primary/60",
  low: "bg-primary/30",
};

function DistribusiLevel({
  judul,
  data,
  total,
}: {
  judul: string;
  data: Record<Level, number> & { lainnya: number };
  total: number;
}) {
  return (
    <Card>
      <h2 className="text-lg font-semibold text-ink">{judul}</h2>
      <div className="mt-6 space-y-5">
        {LEVEL.map((level) => {
          const nilai = data[level];
          const persen = total ? (nilai / total) * 100 : 0;
          return (
            <div key={level}>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-medium text-ink">{labelLevel(level)}</span>
                <span className="tabular-nums text-muted">{nilai} task</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-sunken">
                <div
                  className={`h-full rounded-full transition-all ${warnaLevel[level]}`}
                  style={{ width: `${persen}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
      {data.lainnya > 0 && <p className="mt-5 text-sm text-muted">{data.lainnya} task belum dinilai.</p>}
    </Card>
  );
}

export default function AnalyticsPage() {
  const tasks = useTasks();
  const hariIni = hariIniWib();
  const stats = useMemo(() => statistikTask(tasks.data ?? [], hariIni), [tasks.data, hariIni]);
  const adaData = tasks.isSuccess && stats.total > 0;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl">
        <PageHeader
          judul="Analitik"
          meta={adaData ? `${stats.total} task dari semua goal · ${stats.persenSelesai}% selesai` : undefined}
        />

        {tasks.isError && (
          <p role="alert" className={`mt-6 ${errorBoxClass}`}>
            {tasks.error.message}
          </p>
        )}
        {tasks.isPending && <p className="mt-6 text-sm text-muted">Memuat data...</p>}

        {tasks.isSuccess && stats.total === 0 && (
          <EmptyState
            className="mt-8"
            icon={ListTodo}
            title="Belum ada task. Task dibuat AI dari goal-mu."
            action={<ButtonLink href="/planning/step-1">Buat rencana</ButtonLink>}
          />
        )}

        {adaData && (
          <>
            {/* RINGKASAN: satu fokus (persentase selesai), sisanya angka kecil */}
            <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
              <Card tone="highlight" className="flex items-center gap-6">
                <div
                  role="img"
                  aria-label={`${stats.persenSelesai}% task selesai`}
                  className="relative flex h-32 w-32 shrink-0 items-center justify-center rounded-full"
                  style={{
                    background: `conic-gradient(var(--color-accent) 0% ${stats.persenSelesai}%, rgb(255 255 255 / 0.18) ${stats.persenSelesai}% 100%)`,
                  }}
                >
                  <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary">
                    <span className="text-3xl font-bold tabular-nums">{stats.persenSelesai}%</span>
                  </div>
                </div>
                <div>
                  <p className="text-lg font-semibold">Task selesai</p>
                  <p className="mt-1 text-sm text-white/80">
                    {stats.selesai} dari {stats.total} task
                  </p>
                </div>
              </Card>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
                <Angka label="Sedang dikerjakan" nilai={stats.sedang} />
                <Angka label="Belum mulai" nilai={stats.belum} />
                <Angka label="Terlambat" nilai={stats.terlambat} nada={stats.terlambat > 0 ? "danger" : undefined} />
                <Angka label="Deadline 7 hari" nilai={stats.tujuhHari} />
              </div>
            </section>

            <section className="mt-6 grid gap-6 lg:grid-cols-2">
              <DistribusiLevel judul="Dampak terhadap goal" data={stats.impact} total={stats.total} />
              <DistribusiLevel judul="Usaha yang dibutuhkan" data={stats.effort} total={stats.total} />
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}

function Angka({ label, nilai, nada }: { label: string; nilai: number; nada?: "danger" }) {
  return (
    <div className={`rounded-xl p-4 ${nada === "danger" ? "bg-danger/10" : "bg-sunken"}`}>
      <p className={`text-2xl font-bold tabular-nums ${nada === "danger" ? "text-danger" : "text-ink"}`}>{nilai}</p>
      <p className={`mt-1 text-sm ${nada === "danger" ? "text-danger" : "text-muted"}`}>{label}</p>
    </div>
  );
}
