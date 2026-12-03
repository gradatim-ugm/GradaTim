"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";

import DashboardLayout from "../../components/DashboardLayout";
import PageHeader from "../../components/PageHeader";

import {
  ButtonLink,
  Card,
  Badge,
  Tabs,
  Select,
} from "../../components/dasar";

import { errorBoxClass } from "../../components/ui";
import { toApiError, type ApiError } from "../../lib/api/client";
import {
  invalidateJadwal,
  useGoals,
  useTasks,
} from "../../lib/api/queries";
import { updateTaskStatus } from "../../lib/api/tasks";
import type {
  TaskRead,
  TaskStatus,
} from "../../lib/api/types";
import {
  LABEL_STATUS_TASK,
  labelLevel,
} from "../../lib/label";
import {
  formatDurasi,
  formatTanggal,
} from "../../lib/waktu";

type Tab = "Tasks" | "Goals" | "Notes";

const BELUM_DIDUKUNG =
  "Belum didukung backend: task dibuat dari rencana AI";

const TAB_ITEMS: { value: Tab; label: string }[] = [
  { value: "Tasks", label: "Tugas" },
  { value: "Goals", label: "Goal" },
  { value: "Notes", label: "Catatan" },
];

const STATUS_OPTIONS = (
  Object.keys(LABEL_STATUS_TASK) as TaskStatus[]
).map((status) => ({
  value: status,
  label: LABEL_STATUS_TASK[status],
}));

function BarisTask({ task }: { task: TaskRead }) {
  const queryClient = useQueryClient();

  const ubah = useMutation<TaskRead, ApiError, TaskStatus>({
    mutationFn: async (status) => {
      try {
        return await updateTaskStatus(task.id_task, status);
      } catch (err) {
        throw toApiError(err);
      }
    },
    onSettled: () => invalidateJadwal(queryClient),
  });

  const status = (
    ubah.isPending ? ubah.variables : task.status
  ) as TaskStatus;

  const statusTone =
    status === "done"
      ? "success"
      : status === "in_progress"
        ? "warning"
        : "neutral";

  return (
    <div className="grid min-w-0 gap-4 border-b border-line px-4 py-5 last:border-b-0 lg:grid-cols-[minmax(0,2fr)_0.8fr_0.7fr_0.7fr_minmax(130px,1fr)_auto] lg:items-start">
      {/* INFORMASI TUGAS */}
      <div className="min-w-0">
        <p
          className={`break-words font-medium ${
            task.status === "done"
              ? "text-subtle line-through"
              : "text-ink"
          }`}
        >
          {task.nama_task}
        </p>

        {task.deskripsi && (
          <p className="mt-1 break-words text-xs text-muted">
            {task.deskripsi}
          </p>
        )}

        <p className="mt-2 text-xs text-subtle">
          {task.deadline
            ? `Deadline ${formatTanggal(task.deadline, {
                day: "numeric",
                month: "short",
              })}`
            : "Tanpa deadline"}
        </p>

        {ubah.isError && (
          <p role="alert" className="mt-2 text-xs text-danger">
            {ubah.error.message}
          </p>
        )}
      </div>

      {/* ESTIMASI WAKTU */}
      <div>
        <p className="mb-1 text-xs text-subtle lg:hidden">
          Estimasi Waktu
        </p>
        <p className="text-sm text-muted">
          {formatDurasi(task.durasi_estimasi)}
        </p>
      </div>

      {/* EFFORT */}
      <div>
        <p className="mb-1 text-xs text-subtle lg:hidden">
          Effort
        </p>
        <p className="text-sm text-muted">
          {labelLevel(task.tingkat_effort)}
        </p>
      </div>

      {/* IMPACT */}
      <div>
        <p className="mb-1 text-xs text-subtle lg:hidden">
          Impact
        </p>
        <p className="text-sm text-muted">
          {labelLevel(task.tingkat_impact)}
        </p>
      </div>

      {/* STATUS */}
      <div className="min-w-0">
        <p className="mb-2 text-xs text-subtle lg:hidden">
          Status Tugas
        </p>

        <Badge tone={statusTone}>
          {LABEL_STATUS_TASK[status]}
        </Badge>

        {ubah.isPending ? (
          <p
            role="status"
            className="mt-2 text-xs text-muted"
          >
            Menyimpan...
          </p>
        ) : (
          <Select<TaskStatus>
            options={STATUS_OPTIONS}
            value={status}
            onChange={(value) => ubah.mutate(value)}
            label={`Status ${task.nama_task}`}
            className="mt-2 w-full"
          />
        )}
      </div>

      {/* AKSI */}
      <div className="flex items-center justify-end gap-1">
        <button
          type="button"
          disabled
          title={BELUM_DIDUKUNG}
          aria-label={`Edit ${task.nama_task} (belum didukung)`}
          className="cursor-not-allowed rounded-lg p-2 text-subtle"
        >
          <Pencil size={17} />
        </button>

        <button
          type="button"
          disabled
          title={BELUM_DIDUKUNG}
          aria-label={`Hapus ${task.nama_task} (belum didukung)`}
          className="cursor-not-allowed rounded-lg p-2 text-subtle"
        >
          <Trash2 size={17} />
        </button>
      </div>
    </div>
  );
}

function TabTasks() {
  const goals = useGoals();

  const [idGoal, setIdGoal] = useState<number | "">("");
  const [status, setStatus] = useState<TaskStatus | "">("");

  const filter = useMemo(
    () => ({
      ...(idGoal !== "" ? { id_goal: idGoal } : {}),
      ...(status !== "" ? { status } : {}),
    }),
    [idGoal, status]
  );

  const tasks = useTasks(filter);

  const goalOptions = [
    { value: "", label: "Semua goal" },
    ...(goals.data ?? []).map((goal) => ({
      value: String(goal.id_goal),
      label: goal.judul_goal,
    })),
  ];

  const statusOptions: {
    value: TaskStatus | "";
    label: string;
  }[] = [
    { value: "", label: "Semua status" },
    ...STATUS_OPTIONS,
  ];

  const filterAktif = idGoal !== "" || status !== "";

  return (
    <>
      {/* FILTER */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Select<string>
          options={goalOptions}
          value={String(idGoal)}
          onChange={(value) =>
            setIdGoal(value === "" ? "" : Number(value))
          }
          label="Filter goal"
          className="w-full sm:w-56"
        />

        <Select<TaskStatus | "">
          options={statusOptions}
          value={status}
          onChange={setStatus}
          label="Filter status"
          className="w-full sm:w-44"
        />

        {tasks.data && (
          <span className="text-sm text-muted">
            {tasks.data.length} tugas
          </span>
        )}

        {filterAktif && (
          <button
            type="button"
            onClick={() => {
              setIdGoal("");
              setStatus("");
            }}
            className="rounded-lg px-3 py-2 text-sm font-medium text-primary hover:bg-primary-soft"
          >
            Reset filter
          </button>
        )}
      </div>

      {/* ERROR */}
      {tasks.isError && (
        <p role="alert" className={`mt-4 ${errorBoxClass}`}>
          {tasks.error.message}
        </p>
      )}

      {/* DAFTAR TUGAS */}
      {tasks.isPending ? (
        <Card className="mt-5">
          <p className="py-8 text-center text-sm text-muted">
            Memuat tugas...
          </p>
        </Card>
      ) : !tasks.isError &&
        (tasks.data ?? []).length === 0 ? (
        <Card className="mt-5">
          <div className="py-8 text-center">
            <h2 className="text-base font-semibold text-ink">
              {filterAktif
                ? "Tidak ada tugas yang cocok"
                : "Belum ada tugas"}
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              {filterAktif
                ? "Coba ubah filter untuk menemukan tugas lainnya."
                : "Buat rencana baru agar AI dapat membagi goal-mu menjadi tugas-tugas kecil."}
            </p>

            {!filterAktif && (
              <div className="mt-5">
                <ButtonLink href="/planning/step-1">
                  <Plus size={16} />
                  Buat Rencana Baru
                </ButtonLink>
              </div>
            )}
          </div>
        </Card>
      ) : (tasks.data ?? []).length > 0 ? (
        <div className="mt-5 rounded-xl border border-line bg-surface">
          {/* HEADER DAFTAR DESKTOP */}
          <div className="hidden grid-cols-[minmax(0,2fr)_0.8fr_0.7fr_0.7fr_minmax(130px,1fr)_auto] gap-4 rounded-t-xl border-b border-line bg-sunken px-4 py-4 text-sm font-semibold text-ink lg:grid">
            <span>Tugas</span>
            <span>Estimasi</span>
            <span>Effort</span>
            <span>Impact</span>
            <span>Status</span>
            <span className="min-w-16 text-right">Aksi</span>
          </div>

          {(tasks.data ?? []).map((task) => (
            <BarisTask key={task.id_task} task={task} />
          ))}
        </div>
      ) : null}

      <p className="mt-4 text-xs leading-relaxed text-muted">
        Status juga diperbarui otomatis saat sesi task
        dikonfirmasi di kalender; perubahan manual di sini
        akan dihitung ulang begitu ada sesi task itu yang
        dikonfirmasi.
      </p>
    </>
  );
}

function TabGoals() {
  const goals = useGoals();

  if (goals.isPending) {
    return (
      <Card className="mt-6">
        <p className="py-6 text-center text-sm text-muted">
          Memuat goal...
        </p>
      </Card>
    );
  }

  if (goals.isError) {
    return (
      <p role="alert" className={`mt-6 ${errorBoxClass}`}>
        {goals.error.message}
      </p>
    );
  }

  if (goals.data.length === 0) {
    return (
      <Card className="mt-6">
        <div className="py-8 text-center">
          <h2 className="font-semibold text-ink">
            Belum ada goal
          </h2>

          <p className="mt-2 text-sm text-muted">
            Mulai perjalananmu dengan membuat goal pertama.
          </p>

          <div className="mt-5">
            <ButtonLink href="/planning/step-1">
              <Plus size={16} />
              Buat Rencana Baru
            </ButtonLink>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <ul className="mt-6 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
      {goals.data.map((goal) => (
        <li key={goal.id_goal}>
          <Link
            href={`/goals/${goal.id_goal}`}
            className="flex flex-col gap-2 px-5 py-4 transition hover:bg-sunken sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="min-w-0 break-words font-medium text-ink">
              {goal.judul_goal}
            </span>

            <span className="text-xs text-muted sm:shrink-0">
              {goal.deadline
                ? `Deadline ${formatTanggal(goal.deadline, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}`
                : "Tanpa deadline"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function TabNotes() {
  return (
    <Card className="mt-6">
      <div className="py-8 text-center">
        <h2 className="font-semibold text-ink">
          Catatan belum tersedia
        </h2>

        <p className="mt-2 text-sm text-muted">
          Fitur catatan akan diimplementasikan pada tahap
          berikutnya.
        </p>
      </div>
    </Card>
  );
}

export default function TasksPage() {
  const [activeTab, setActiveTab] = useState<Tab>("Tasks");

  const goals = useGoals();
  const tasks = useTasks({});

  const meta =
    goals.data && tasks.data
      ? `${goals.data.length} goal · ${tasks.data.length} tugas`
      : undefined;

  return (
    <DashboardLayout>
      <div className="mx-auto min-w-0 max-w-6xl">
        {/* HEADER */}
        <PageHeader
          judul="Tugas"
          meta={meta}
          aksi={
            <ButtonLink href="/planning/step-1">
              <Plus size={17} />
              Buat Rencana Baru
            </ButtonLink>
          }
        />

        {/* TABS */}
        <section className="mt-6">
          <Tabs<Tab>
            items={TAB_ITEMS}
            value={activeTab}
            onChange={setActiveTab}
            label="Kategori tugas"
            className="max-w-full"
          />
        </section>

        {/* CONTENT */}
        {activeTab === "Tasks" && <TabTasks />}
        {activeTab === "Goals" && <TabGoals />}
        {activeTab === "Notes" && <TabNotes />}
      </div>
    </DashboardLayout>
  );
}