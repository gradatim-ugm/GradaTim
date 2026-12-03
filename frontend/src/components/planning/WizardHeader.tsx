import PageHeader from "../PageHeader";

export const TOTAL_LANGKAH = 5;

const NAMA_LANGKAH = ["Goal", "Kegiatan Rutin", "Rencana AI", "Tinjau Rencana", "Jadwalkan"];

/** Header halaman wizard: stepper bernama + judul. */
export default function WizardHeader({
  langkah,
  judul,
  subjudul,
}: {
  langkah: number;
  judul: string;
  subjudul: string;
}) {
  return (
    <>
      <ol className="grid grid-cols-5 gap-2" aria-label="Langkah perencanaan">
        {NAMA_LANGKAH.map((nama, index) => {
          const nomor = index + 1;
          const aktif = nomor === langkah;
          return (
            <li key={nama} aria-current={aktif ? "step" : undefined} className="min-w-0">
              <span className={`block h-1.5 rounded-full ${nomor <= langkah ? "bg-primary" : "bg-line"}`} />
              <span
                className={`mt-2 hidden truncate text-xs sm:block ${
                  aktif ? "font-semibold text-ink" : nomor < langkah ? "text-primary" : "text-subtle"
                }`}
              >
                {nomor}. {nama}
              </span>
            </li>
          );
        })}
      </ol>

      <PageHeader className="mt-6" judul={judul} meta={subjudul} />
    </>
  );
}
