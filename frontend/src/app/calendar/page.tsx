"use client";

import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, ChevronLeft, ChevronRight, Plus, RefreshCw, Trash2 } from "lucide-react";

import DashboardLayout from "../../components/DashboardLayout";
import PageHeader from "../../components/PageHeader";
import { Button } from "../../components/dasar";
import AgendaModal from "../../components/jadwal/AgendaModal";
import ModalKonfirmasi from "../../components/ModalKonfirmasi";
import HasilSusunUlang from "../../components/jadwal/HasilSusunUlang";
import KotakPerluKonfirmasi from "../../components/jadwal/KotakPerluKonfirmasi";
import SesiCard, { gayaSesi } from "../../components/jadwal/SesiCard";
import { useSekarang, useSesiPerluKonfirmasi, useSusunUlang } from "../../components/jadwal/hooks";
import { cardClass, errorBoxClass } from "../../components/ui";
import { deleteAgenda } from "../../lib/api/agenda";
import { toApiError, type ApiError } from "../../lib/api/client";
import { invalidateJadwal, useAgenda, useJadwalMinggu } from "../../lib/api/queries";
import type { AgendaRead, BlokKalender, JadwalMingguan, SesiRead } from "../../lib/api/types";
import { segmenHarian, susunLajur } from "../../lib/kalender";
import {
  NAMA_HARI_PENDEK,
  awalMinggu,
  formatRentangJam,
  formatTanggal,
  hariIniWib,
  hariSeminggu,
  jamKeMenit,
  tambahHari,
  tanggalDari,
} from "../../lib/waktu";

const PX_PER_MENIT = 0.8;
const TINGGI_MIN_BLOK = 18;

type BlokGrid =
  | { jenis: "rutin"; data: BlokKalender }
  | { jenis: "agenda"; data: BlokKalender }
  | { jenis: "sesi"; data: SesiRead };

type BlokTampil = {
  key: string;
  blok: BlokGrid;
  hari: number;
  atas: number;
  tinggi: number;
  lajur: number;
  jumlahLajur: number;
};

/** Semua blok minggu itu → posisi per hari (rutin di belakang selebar kolom; agenda & sesi berlajur). */
function susunBlok(jadwal: JadwalMingguan, senin: string, tampilMulai: number, tampilSelesai: number) {
  const blok: BlokGrid[] = [
    ...jadwal.kegiatan_rutin.map((data) => ({ jenis: "rutin" as const, data })),
    ...jadwal.agenda.map((data) => ({ jenis: "agenda" as const, data })),
    ...jadwal.sesi.map((data) => ({ jenis: "sesi" as const, data })),
  ];

  const segmen = blok.flatMap((b, i) =>
    segmenHarian(b.data.waktu_mulai, b.data.waktu_selesai, senin, tampilMulai, tampilSelesai).map((s, j) => ({
      key: `${b.jenis}-${b.jenis === "sesi" ? b.data.id_jadwal : i}-${j}`,
      blok: b,
      ...s,
    }))
  );

  const hasil: BlokTampil[] = [];
  for (let hari = 0; hari < 7; hari++) {
    const rutin = segmen.filter((s) => s.hari === hari && s.blok.jenis === "rutin");
    hasil.push(...rutin.map((s) => ({ ...s, lajur: 0, jumlahLajur: 1 })));
    const atas = segmen.filter((s) => s.hari === hari && s.blok.jenis !== "rutin");
    const lajur = susunLajur(atas);
    hasil.push(...atas.map((s, i) => ({ ...s, ...lajur[i] })));
  }
  return hasil;
}

function GridMinggu({
  jadwal,
  senin,
  hariIni,
  hariDipilih,
  onPilihHari,
  sekarang,
}: {
  jadwal: JadwalMingguan;
  senin: string;
  hariIni: string;
  hariDipilih: string;
  onPilihHari: (tanggal: string) => void;
  sekarang: Date;
}) {
  const tampilMulai = jamKeMenit(jadwal.jam_aktif_mulai);
  const tampilSelesai = jamKeMenit(jadwal.jam_aktif_selesai);
  const tinggi = (tampilSelesai - tampilMulai) * PX_PER_MENIT;
  const hari = hariSeminggu(senin);
  const blok = useMemo(
    () => susunBlok(jadwal, senin, tampilMulai, tampilSelesai),
    [jadwal, senin, tampilMulai, tampilSelesai]
  );
  const jamLabel: number[] = [];
  for (let m = Math.ceil(tampilMulai / 60) * 60; m <= tampilSelesai; m += 60) jamLabel.push(m);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[560px] pb-3">
        {/* kepala hari */}
        <div className="grid grid-cols-[48px_repeat(7,1fr)] border-b border-line pb-2">
          <div />
          {hari.map((tanggal, i) => (
            <button
              key={tanggal}
              type="button"
              onClick={() => onPilihHari(tanggal)}
              className={`mx-0.5 rounded-lg py-1.5 text-center text-xs ${
                tanggal === hariDipilih
                  ? "bg-primary text-white"
                  : tanggal === hariIni
                    ? "bg-primary-soft font-semibold text-primary"
                    : "hover:bg-sunken"
              }`}
            >
              <span className="block">{NAMA_HARI_PENDEK[i]}</span>
              <span className="block text-sm font-medium">{Number(tanggal.slice(8))}</span>
            </button>
          ))}
        </div>

        {/* badan grid */}
        <div className="relative grid grid-cols-[48px_repeat(7,1fr)]" style={{ height: tinggi }}>
          <div className="relative">
            {jamLabel.map((m) => (
              <span
                key={m}
                className="absolute right-2 -translate-y-1/2 text-[10px] text-subtle"
                style={{ top: (m - tampilMulai) * PX_PER_MENIT }}
              >
                {String(m / 60).padStart(2, "0")}.00
              </span>
            ))}
          </div>

          {hari.map((tanggal, indeksHari) => (
            <div
              key={tanggal}
              className={`relative border-l border-line ${tanggal === hariIni ? "bg-primary-soft" : ""}`}
              onClick={() => onPilihHari(tanggal)}
            >
              {jamLabel.map((m) => (
                <div
                  key={m}
                  className="absolute inset-x-0 border-t border-dashed border-line"
                  style={{ top: (m - tampilMulai) * PX_PER_MENIT }}
                />
              ))}

              {blok
                .filter((b) => b.hari === indeksHari)
                .map((b) => {
                  const style = {
                    top: b.atas * PX_PER_MENIT,
                    height: Math.max(b.tinggi * PX_PER_MENIT, TINGGI_MIN_BLOK),
                    left: `calc(${(b.lajur / b.jumlahLajur) * 100}% + 2px)`,
                    width: `calc(${100 / b.jumlahLajur}% - 4px)`,
                  };
                  const rentang = formatRentangJam(b.blok.data.waktu_mulai, b.blok.data.waktu_selesai);
                  if (b.blok.jenis === "rutin") {
                    return (
                      <div
                        key={b.key}
                        title={`${b.blok.data.nama} (${rentang})`}
                        style={style}
                        className="absolute overflow-hidden rounded-lg bg-[repeating-linear-gradient(135deg,var(--color-sunken)_0_6px,var(--color-line)_6px_12px)] px-1.5 py-0.5 text-[10px] text-muted"
                      >
                        {b.blok.data.nama}
                      </div>
                    );
                  }
                  if (b.blok.jenis === "agenda") {
                    return (
                      <div
                        key={b.key}
                        title={`Acara: ${b.blok.data.nama} (${rentang})`}
                        style={style}
                        className="absolute z-10 overflow-hidden rounded-lg border-l-4 border-info bg-info/10 px-1.5 py-0.5 text-[10px] font-medium text-info"
                      >
                        {b.blok.data.nama}
                      </div>
                    );
                  }
                  const sesi = b.blok.data;
                  return (
                    <button
                      key={b.key}
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onPilihHari(tanggalDari(sesi.waktu_mulai));
                      }}
                      title={`${sesi.nama_task} (${rentang})`}
                      aria-label={`${sesi.nama_task}, ${rentang}`}
                      style={style}
                      className={`absolute z-20 overflow-hidden rounded-lg border px-1.5 py-0.5 text-left text-[10px] leading-tight ${gayaSesi(sesi, sekarang)}`}
                    >
                      <span className="block truncate font-medium">{sesi.nama_task}</span>
                      <span className="block truncate opacity-80">{rentang}</span>
                    </button>
                  );
                })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Legenda() {
  const item = [
    ["bg-primary-soft border-primary/30", "Sesi task"],
    ["bg-warning/10 border-accent", "Perlu konfirmasi"],
    ["bg-primary-soft border-primary/60", "Selesai"],
    ["bg-info/10 border-info border-l-4", "Acara"],
    ["bg-[repeating-linear-gradient(135deg,var(--color-sunken)_0_3px,var(--color-line)_3px_6px)] border-line", "Kegiatan rutin"],
  ];
  return (
    <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
      {item.map(([kelas, label]) => (
        <span key={label} className="inline-flex items-center gap-1.5">
          <span className={`inline-block h-3 w-3 rounded-full border ${kelas}`} />
          {label}
        </span>
      ))}
    </div>
  );
}

function DetailHari({
  tanggal,
  jadwal,
  agenda,
  sekarang,
  onTambahAcara,
}: {
  tanggal: string;
  jadwal: JadwalMingguan;
  agenda: AgendaRead[];
  sekarang: Date;
  onTambahAcara: () => void;
}) {
  const queryClient = useQueryClient();
  const [acaraDihapus, setAcaraDihapus] = useState<AgendaRead | null>(null);
  const hapus = useMutation<void, ApiError, number>({
    mutationFn: async (idAgenda) => {
      try {
        await deleteAgenda(idAgenda);
      } catch (err) {
        throw toApiError(err);
      }
    },
    onSuccess: () => {
      setAcaraDihapus(null);
      return invalidateJadwal(queryClient);
    },
  });

  const sesi = jadwal.sesi
    .filter((s) => tanggalDari(s.waktu_mulai) === tanggal)
    .sort((a, b) => a.waktu_mulai.localeCompare(b.waktu_mulai));
  const agendaHari = agenda
    .filter((a) => tanggalDari(a.waktu_mulai) === tanggal)
    .sort((a, b) => a.waktu_mulai.localeCompare(b.waktu_mulai));
  // rutin yang beririsan dengan tanggal ini (termasuk yang mulai kemarin malam)
  const rutin = jadwal.kegiatan_rutin.filter(
    (r) => tanggalDari(r.waktu_mulai) === tanggal || tanggalDari(r.waktu_selesai) === tanggal
  );

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold text-ink">{formatTanggal(tanggal)}</h2>

      <div>
        <p className="text-sm font-semibold text-ink">Sesi task</p>
        {sesi.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Tidak ada sesi.</p>
        ) : (
          <div className="mt-2 space-y-3">
            {sesi.map((s) => (
              <SesiCard key={s.id_jadwal} sesi={s} sekarang={sekarang} />
            ))}
          </div>
        )}
      </div>

      <div>
        <p className="text-sm font-semibold text-ink">Acara</p>
        {agendaHari.length > 0 && (
          <ul className="mt-2 divide-y divide-line rounded-lg border border-line border-l-4 border-l-info bg-surface">
            {agendaHari.map((a) => (
              <li key={a.id_agenda} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span>
                  <span className="font-medium text-ink">{a.nama}</span>{" "}
                  <span className="text-muted">{formatRentangJam(a.waktu_mulai, a.waktu_selesai)}</span>
                </span>
                <button
                  type="button"
                  disabled={hapus.isPending}
                  onClick={() => setAcaraDihapus(a)}
                  aria-label={`Hapus acara ${a.nama}`}
                  title="Hapus"
                  className="rounded-lg p-1.5 text-danger hover:bg-danger/10 disabled:opacity-50"
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <Button variant="ghost" size="sm" className="mt-2 -ml-3" onClick={onTambahAcara}>
          <Plus size={16} /> Tambah acara {agendaHari.length === 0 ? "di hari ini" : ""}
        </Button>
        {hapus.isError && <p className="mt-2 text-sm text-danger">{hapus.error.message}</p>}
        {acaraDihapus && (
          <ModalKonfirmasi
            judul="Hapus acara?"
            pesan={<>Acara <span className="font-medium text-ink">{acaraDihapus.nama}</span> akan dihapus dari kalender.</>}
            labelKonfirmasi="Hapus acara"
            bahaya
            memproses={hapus.isPending}
            onKonfirmasi={() => hapus.mutate(acaraDihapus.id_agenda)}
            onBatal={() => setAcaraDihapus(null)}
          />
        )}
      </div>

      {rutin.length > 0 && (
        <div>
          <p className="text-sm font-semibold text-ink">Kegiatan rutin</p>
          <ul className="mt-2 space-y-1 text-sm text-muted">
            {rutin.map((r, i) => (
              <li key={i}>
                {r.nama} <span className="text-muted">{formatRentangJam(r.waktu_mulai, r.waktu_selesai)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function CalendarPage() {
  const hariIni = hariIniWib();
  const sekarang = useSekarang();
  const [senin, setSenin] = useState(() => awalMinggu(hariIni));
  const [hariDipilih, setHariDipilih] = useState(hariIni);
  const [tambahAgenda, setTambahAgenda] = useState(false);

  const minggu = tambahHari(senin, 6);
  const jadwal = useJadwalMinggu(senin);
  const agenda = useAgenda(senin, minggu);
  const susunUlang = useSusunUlang();
  const mingguIni = senin === awalMinggu(hariIni);

  function gantiMinggu(seninBaru: string) {
    setSenin(seninBaru);
    setHariDipilih(awalMinggu(hariIni) === seninBaru ? hariIni : seninBaru);
    susunUlang.reset(); // hasil susun ulang hanya berlaku untuk minggu ini
  }

  // selalu relatif ke hari ini (termasuk akhir minggu lalu), bukan minggu yang sedang ditampilkan
  const perluKonfirmasi = useSesiPerluKonfirmasi(sekarang).sesi;
  const konfirmasiDiLuarPanel = perluKonfirmasi.filter((s) => tanggalDari(s.waktu_mulai) !== hariDipilih);
  const sesiTerkini = useMemo(
    () => new Map((jadwal.data?.sesi ?? []).map((s) => [s.id_jadwal, s])),
    [jadwal.data]
  );

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl">
        <PageHeader
          judul="Kalender"
          meta={
            <>
              {formatTanggal(senin, { day: "numeric", month: "short" })} –{" "}
              {formatTanggal(minggu, { day: "numeric", month: "short", year: "numeric" })}
              {jadwal.data && ` · ${jadwal.data.sesi.length} sesi`}
            </>
          }
          aksi={
            <Button onClick={() => setTambahAgenda(true)}>
              <CalendarPlus size={16} /> Tambah acara
            </Button>
          }
        />

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-sunken p-1">
            <button
              type="button"
              onClick={() => gantiMinggu(tambahHari(senin, -7))}
              aria-label="Minggu sebelumnya"
              className="rounded-lg p-2 text-muted hover:bg-surface hover:text-ink"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              disabled={mingguIni}
              onClick={() => gantiMinggu(awalMinggu(hariIni))}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink hover:bg-surface disabled:bg-surface disabled:text-primary"
            >
              Minggu ini
            </button>
            <button
              type="button"
              onClick={() => gantiMinggu(tambahHari(senin, 7))}
              aria-label="Minggu berikutnya"
              className="rounded-lg p-2 text-muted hover:bg-surface hover:text-ink"
            >
              <ChevronRight size={18} />
            </button>
          </div>
          {mingguIni && (
            <Button
              variant="secondary"
              size="sm"
              disabled={susunUlang.isPending}
              onClick={() => susunUlang.mutate()}
              title="Pindahkan sesi yang terlewat ke slot kosong minggu ini"
            >
              <RefreshCw size={16} className={susunUlang.isPending ? "animate-spin" : ""} /> Atur ulang jadwal
              minggu ini
            </Button>
          )}
        </div>

        {susunUlang.isError && (
          <p role="alert" className={`mt-5 ${errorBoxClass}`}>
            {susunUlang.error.message}
          </p>
        )}
        {susunUlang.isSuccess && mingguIni && (
          <section className={`mt-5 ${cardClass}`}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-ink">Hasil atur ulang</h2>
              <Button variant="ghost" size="sm" onClick={() => susunUlang.reset()}>
                Tutup
              </Button>
            </div>
            <HasilSusunUlang hasil={susunUlang.data} sekarang={sekarang} sesiTerkini={sesiTerkini} />
          </section>
        )}

        {/* Satu sesi tampil satu kali per layar (#20): sesi di hari yang dipilih sudah ada di panel kanan. */}
        {konfirmasiDiLuarPanel.length > 0 && (
          <div className="mt-5">
            <KotakPerluKonfirmasi id="perlu-konfirmasi" sesi={konfirmasiDiLuarPanel} sekarang={sekarang} />
          </div>
        )}

        {jadwal.isPending ? (
          <p className="mt-7 text-sm text-muted">Memuat kalender...</p>
        ) : jadwal.isError ? (
          <p role="alert" className={`mt-7 ${errorBoxClass}`}>
            {jadwal.error.message}
          </p>
        ) : (
          <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_320px]">
            {/* min-w-0: item grid boleh menyempit sehingga grid jam bisa digeser di dalam kartu */}
            <section className={`min-w-0 ${cardClass}`}>
              <GridMinggu
                jadwal={jadwal.data}
                senin={senin}
                hariIni={hariIni}
                hariDipilih={hariDipilih}
                onPilihHari={setHariDipilih}
                sekarang={sekarang}
              />
              <Legenda />
            </section>

            <section className={`min-w-0 ${cardClass}`}>
              <DetailHari
                tanggal={hariDipilih}
                jadwal={jadwal.data}
                agenda={agenda.data ?? []}
                sekarang={sekarang}
                onTambahAcara={() => setTambahAgenda(true)}
              />
            </section>
          </div>
        )}

        {tambahAgenda && <AgendaModal tanggalAwal={hariDipilih} onTutup={() => setTambahAgenda(false)} />}
      </div>
    </DashboardLayout>
  );
}
