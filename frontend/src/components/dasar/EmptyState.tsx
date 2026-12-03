import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "./cn";

type EmptyStateProps = {
  icon: LucideIcon;
  /** Satu kalimat, spesifik. */
  title: string;
  /** Satu tombol (Button / ButtonLink). */
  action?: ReactNode;
  className?: string;
};

/** Pengganti statistik 0 / daftar kosong: ikon, satu kalimat, satu aksi. */
export function EmptyState({ icon: Icon, title, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center gap-3 rounded-xl border border-dashed border-line px-6 py-8 text-center", className)}>
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Icon size={20} />
      </span>
      <p className="max-w-xs text-sm font-medium text-ink">{title}</p>
      {action}
    </div>
  );
}
