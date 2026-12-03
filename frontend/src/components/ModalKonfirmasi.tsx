"use client";

import type { ReactNode } from "react";

import Modal from "./Modal";
import { Button } from "./dasar";

/** Pengganti window.confirm yang mengikuti design system. */
export default function ModalKonfirmasi({
  judul,
  pesan,
  labelKonfirmasi,
  labelBatal = "Batal",
  bahaya = false,
  memproses = false,
  onKonfirmasi,
  onBatal,
}: {
  judul: string;
  pesan: ReactNode;
  labelKonfirmasi: string;
  labelBatal?: string;
  bahaya?: boolean;
  memproses?: boolean;
  onKonfirmasi: () => void;
  onBatal: () => void;
}) {
  return (
    <Modal judul={judul} onTutup={onBatal} kunci={memproses}>
      <div className="text-sm leading-relaxed text-muted">{pesan}</div>
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onBatal} disabled={memproses}>
          {labelBatal}
        </Button>
        <Button
          variant={bahaya ? "danger" : "primary"}
          onClick={onKonfirmasi}
          disabled={memproses}
          className={bahaya ? "border-danger bg-danger text-white hover:bg-danger/90" : undefined}
        >
          {memproses ? "Memproses..." : labelKonfirmasi}
        </Button>
      </div>
    </Modal>
  );
}
