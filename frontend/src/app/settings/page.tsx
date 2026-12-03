"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Trash2 } from "lucide-react";

import DashboardLayout from "../../components/DashboardLayout";
import Modal from "../../components/Modal";
import ModalKonfirmasi from "../../components/ModalKonfirmasi";
import PageHeader from "../../components/PageHeader";
import { Button, ButtonLink, Card } from "../../components/dasar";
import { useAuth } from "../../context/AuthContext";
import { toApiError } from "../../lib/api/client";
import { invalidateJadwal, queryKeys, useTimeConstraints } from "../../lib/api/queries";
import { deleteTimeConstraint } from "../../lib/api/timeConstraints";
import { TEKS_PERSETUJUAN } from "../../lib/teksPersetujuan";
import type { TimeConstraintRead } from "../../lib/api/types";
import { NAMA_HARI_PENDEK, formatJam, formatTanggal } from "../../lib/waktu";

/** Satu kegiatan bisa tersimpan sebagai beberapa baris (satu per hari): gabungkan per nama + jam. */
function kelompokkanRutin(daftar: TimeConstraintRead[]) {
  const grup = new Map<string, { nama: string; jam: string; hari: number[]; baris: TimeConstraintRead[] }>();
  for (const r of daftar) {
    const jam = `${formatJam(r.waktu_mulai)}–${formatJam(r.waktu_selesai)}`;
    const kunci = `${r.nama}|${jam}`;
    const g = grup.get(kunci) ?? { nama: r.nama, jam, hari: [], baris: [] };
    g.hari.push(r.hari_dalam_minggu);
    g.baris.push(r);
    grup.set(kunci, g);
  }
  return [...grup.values()].map((g) => ({ ...g, hari: g.hari.sort((a, b) => a - b) }));
}

function BagianJudul({ judul, keterangan }: { judul: string; keterangan?: string }) {
  return (
    <div>
      <h2 className="text-base font-semibold text-ink">{judul}</h2>
      {keterangan && <p className="mt-1 text-sm text-muted">{keterangan}</p>}
    </div>
  );
}

function KegiatanRutin() {
  const queryClient = useQueryClient();
  const rutin = useTimeConstraints();
  const [dihapus, setDihapus] = useState<ReturnType<typeof kelompokkanRutin>[number] | null>(null);
  const [menghapus, setMenghapus] = useState(false);
  const [error, setError] = useState("");

  async function hapus() {
    if (!dihapus) return;
    setError("");
    setMenghapus(true);
    try {
      for (const baris of dihapus.baris) await deleteTimeConstraint(baris.id_constraint);
      await queryClient.invalidateQueries({ queryKey: queryKeys.timeConstraints });
      await invalidateJadwal(queryClient);
      setDihapus(null);
    } catch (err) {
      setError(toApiError(err).message);
    } finally {
      setMenghapus(false);
    }
  }

  const grup = kelompokkanRutin(rutin.data ?? []);

  return (
    <Card>
      <BagianJudul judul="Kegiatan rutin" keterangan="Task tidak dijadwalkan di jam-jam ini. Berlaku untuk semua goal." />

      {rutin.isPending ? (
        <p className="mt-4 text-sm text-muted">Memuat...</p>
      ) : grup.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Belum ada kegiatan rutin.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
          {grup.map((g) => (
            <li key={`${g.nama}|${g.jam}`} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{g.nama}</p>
                <p className="text-sm text-muted">
                  {g.hari.map((h) => NAMA_HARI_PENDEK[h]).join(", ")} · {g.jam}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDihapus(g)}
                aria-label={`Hapus kegiatan ${g.nama}`}
                className="rounded-lg p-2 text-danger hover:bg-danger/10"
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}

      <ButtonLink href="/planning/step-1" variant="secondary" size="sm" className="mt-4">
        Atur lewat Buat Rencana Baru
      </ButtonLink>

      {dihapus && (
        <ModalKonfirmasi
          judul="Hapus kegiatan rutin?"
          pesan={
            <>
              <span className="font-medium text-ink">{dihapus.nama}</span> ({dihapus.jam}) akan dihapus. Jam itu
              bisa dipakai lagi untuk menjadwalkan task.
            </>
          }
          labelKonfirmasi="Hapus"
          bahaya
          memproses={menghapus}
          onKonfirmasi={hapus}
          onBatal={() => setDihapus(null)}
        />
      )}
    </Card>
  );
}

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const [tanyaKeluar, setTanyaKeluar] = useState(false);
  const [detailRiset, setDetailRiset] = useState(false);

  const nama = user?.nama || "Pengguna";
  const email = user?.email || "";
  const inisial =
    nama
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((kata) => kata.charAt(0).toUpperCase())
      .join("") || "U";
  const tanggalSetuju = user?.persetujuan_riset_pada;

  return (
    <DashboardLayout>
      <div className="mx-auto min-w-0 max-w-3xl">
        <PageHeader judul="Pengaturan" />

        <div className="mt-6 space-y-5">
          {/* Profil: teks biasa, karena ubah profil belum didukung */}
          <Card className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-semibold text-white">
              {inisial}
            </div>
            <div className="min-w-0">
              <p className="break-words text-lg font-semibold text-ink">{nama}</p>
              <p className="break-all text-sm text-muted">{email}</p>
            </div>
          </Card>

          <KegiatanRutin />

          <Card className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-ink">Persetujuan riset</h2>
              <p className="mt-1 text-sm text-muted">
                {tanggalSetuju ? `Disetujui ${formatTanggal(tanggalSetuju.slice(0, 10), { day: "numeric", month: "long", year: "numeric" })}` : "Belum disetujui"}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setDetailRiset(true)}>
              Lihat detail
            </Button>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <p className="text-sm text-subtle">GradaTim · Senior Project UGM 2026</p>
            <Button variant="danger" size="sm" onClick={() => setTanyaKeluar(true)}>
              <LogOut size={16} />
              Keluar
            </Button>
          </div>
        </div>
      </div>

      {detailRiset && (
        <Modal judul="Persetujuan riset" onTutup={() => setDetailRiset(false)}>
          <ul className="space-y-4">
            {TEKS_PERSETUJUAN.poin.map((poin) => (
              <li key={poin.judul}>
                <p className="text-sm font-semibold text-ink">{poin.judul}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{poin.isi}</p>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm text-muted">{TEKS_PERSETUJUAN.penutup}</p>
        </Modal>
      )}

      {tanyaKeluar && (
        <ModalKonfirmasi
          judul="Keluar dari akun?"
          pesan="Kamu perlu masuk lagi untuk melihat jadwal dan goal-mu."
          labelKonfirmasi="Keluar"
          bahaya
          onKonfirmasi={logout}
          onBatal={() => setTanyaKeluar(false)}
        />
      )}
    </DashboardLayout>
  );
}
