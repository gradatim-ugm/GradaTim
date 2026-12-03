import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Gabungkan kelas Tailwind; kelas belakangan menang kalau bentrok. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
