"use client";

import { useMemo } from "react";

import { Badge, Card } from "./dasar";
import { cn } from "./dasar/cn";
import { statistikTask } from "../lib/analitik";
import { useTasks } from "../lib/api/queries";
import { labelLevel } from "../lib/label";
import { formatTanggal, hariIniWib } from "../lib/waktu";

function formatDeadline(value: string | null) {
  if (!value) return "Tanpa deadline";
  return formatTanggal(value, { day: "numeric", month: "short" });
}

/**
 * Maks. 5 task berdampak tinggi yang belum selesai, deadline terdekat dulu.
 * Dipindah dari Analitik (#26) untuk dipasang di Beranda: cukup `<PrioritasUtama />`.
 * Tidak tampil apa-apa kalau tidak ada task prioritas.
 */
export default function PrioritasUtama({ className }: { className?: string }) {
  const tasks = useTasks();
  const hariIni = hariIniWib();
  const prioritas = useMemo(
    () => statistikTask(tasks.data ?? [], hariIni).prioritasUtama,
    [tasks.data, hariIni]
  );

  if (!tasks.isSuccess || prioritas.length === 0) return null;

  return (
    <Card className={cn("space-y-4", className)}>
      <h2 className="text-lg font-semibold text-ink">Prioritas utama</h2>
      <ul className="divide-y divide-line">
        {prioritas.map((task) => (
          <li key={task.id_task} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="break-words text-sm font-medium text-ink">{task.nama_task}</p>
              <p className="mt-1 text-xs text-muted">
                {formatDeadline(task.deadline)} · Effort {labelLevel(task.tingkat_effort)}
              </p>
            </div>
            <Badge tone="primary" className="shrink-0">
              Impact {labelLevel(task.tingkat_impact)}
            </Badge>
          </li>
        ))}
      </ul>
    </Card>
  );
}
