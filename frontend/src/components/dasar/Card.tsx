import type { ComponentProps } from "react";

import { cn } from "./cn";

export type CardTone = "default" | "sunken" | "highlight";

const toneClass: Record<CardTone, string> = {
  // Kartu biasa
  default: "border border-line bg-surface",
  // Bobot visual paling rendah (ringkasan, info sekunder)
  sunken: "bg-sunken",
  // Satu fokus utama per layar (sesi sekarang, goal aktif)
  highlight: "bg-primary text-white",
};

type CardProps = ComponentProps<"section"> & { tone?: CardTone };

export function Card({ tone = "default", className, ...props }: CardProps) {
  return <section className={cn("rounded-xl p-5 sm:p-6", toneClass[tone], className)} {...props} />;
}
