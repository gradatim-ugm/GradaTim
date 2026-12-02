// Teks halaman persetujuan peserta riset (/persetujuan).
// DRAF sementara — teks final dari Ola; cukup ganti isi objek ini, tampilan tidak perlu diubah.
// Poin "slot acak" wajib ada (keputusan tim, docs/AI.md §2): diberi tahu secara umum, tanpa
// menyebut sesi mana yang diacak.

export type PoinPersetujuan = {
  ikon: "riset" | "samaran" | "acak" | "konfirmasi";
  judul: string;
  isi: string;
};

export const TEKS_PERSETUJUAN = {
  judul: "Sebelum mulai",
  pengantar:
    "GradaTim sedang dipakai dalam penelitian kami. Baca sebentar bagaimana datamu digunakan, ya.",
  poin: [
    {
      ikon: "riset",
      judul: "Datamu dipakai untuk riset",
      isi: "Jadwal, status sesi (selesai atau tidak dikerjakan), dan jawaban kuesioner mood dipakai untuk melatih model yang memperkirakan kapan sebuah sesi paling mungkin kamu kerjakan.",
    },
    {
      ikon: "samaran",
      judul: "Identitasmu disamarkan",
      isi: "Nama, email, serta judul goal dan task tidak ikut dalam data riset. Setiap peserta hanya muncul sebagai kode, misalnya u01.",
    },
    {
      ikon: "acak",
      judul: "Sebagian sesi dijadwalkan di slot acak",
      isi: "Agar model belajar dari berbagai jam, sebagian kecil sesi ditempatkan di jam acak yang masih muat di jadwalmu, bukan di slot paling awal. Kamu tidak diberi tahu sesi yang mana, dan tetap bisa memindahkannya.",
    },
    {
      ikon: "konfirmasi",
      judul: "Bantu kami: konfirmasi sesimu",
      isi: "Setelah sesi berakhir, tandai Selesai atau Tidak dikerjakan paling lambat 48 jam. Sesi yang tidak dikonfirmasi tidak bisa dipakai untuk riset.",
    },
  ] satisfies PoinPersetujuan[],
  penutup:
    "Kamu boleh berhenti kapan saja. Untuk pertanyaan atau penghapusan data, hubungi tim GradaTim.",
  labelCentang: "Saya sudah membaca dan setuju data saya dipakai untuk riset ini.",
  tombolSetuju: "Setuju & lanjut",
};
