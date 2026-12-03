// Kelas Tailwind bersama. Semua warna memakai token di src/app/globals.css.
// Radius: kartu rounded-xl · kontrol rounded-lg · chip rounded-full.

export const inputClass =
  "w-full rounded-lg border border-line bg-surface px-4 py-3 text-sm text-ink outline-none placeholder:text-subtle focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:bg-sunken";

export const labelClass = "mb-2 block text-sm font-semibold text-ink";

export const cardClass = "rounded-xl border border-line bg-surface p-5 sm:p-7";

export const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60";

export const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-surface px-5 py-3 text-sm font-medium text-ink transition hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-60";

export const ghostButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-primary transition hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-60";

export const errorBoxClass = "rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger";

export const infoBoxClass = "rounded-lg bg-primary-soft px-4 py-3 text-sm text-primary";

export const warningBoxClass = "rounded-lg bg-warning/10 px-4 py-3 text-sm text-warning";

export const fieldErrorClass = "mt-1 text-sm text-danger";

export type BadgeTone = "neutral" | "primary" | "accent" | "success" | "warning" | "danger" | "info";

const badgeTone: Record<BadgeTone, string> = {
  neutral: "bg-sunken text-muted",
  primary: "bg-primary-soft text-primary",
  accent: "bg-accent/15 text-warning",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-danger/10 text-danger",
  info: "bg-info/10 text-info",
};

export function badgeClass(tone: BadgeTone = "neutral") {
  return `inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeTone[tone]}`;
}
