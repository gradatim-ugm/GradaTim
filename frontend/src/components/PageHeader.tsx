import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import HeaderAkun from "./HeaderAkun";
import { cn } from "./dasar/cn";

type PageHeaderProps = {
  judul: ReactNode;
  /** Satu baris info yang spesifik dan berguna (bukan tagline). */
  meta?: ReactNode;
  /** Tombol aksi halaman (mis. "Tambah acara"). */
  aksi?: ReactNode;
  /** Hanya untuk halaman yang memang punya kedalaman (mis. detail goal). */
  kembali?: { href: string; label: string };
  className?: string;
};

/**
 * Header halaman standar: judul + meta + aksi. Tanpa eyebrow, tanpa label/breadcrumb
 * yang mengulang nama halaman. Lonceng + menu avatar hanya di desktop (mobile ada di header layout).
 */
export default function PageHeader({ judul, meta, aksi, kembali, className }: PageHeaderProps) {
  return (
    <header className={cn("flex flex-wrap items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        {kembali && (
          <Link
            href={kembali.href}
            className="mb-2 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink"
          >
            <ChevronLeft size={16} />
            {kembali.label}
          </Link>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-ink md:text-3xl">{judul}</h1>
        {meta && <p className="mt-1.5 text-sm text-muted">{meta}</p>}
      </div>
      <div className="flex items-center gap-3">
        {aksi}
        <span className="hidden lg:block">
          <HeaderAkun />
        </span>
      </div>
    </header>
  );
}
