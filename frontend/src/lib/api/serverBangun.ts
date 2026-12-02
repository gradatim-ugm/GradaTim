// Render free menidurkan backend setelah ~15 menit tanpa request; request pertama sesudahnya
// menunggu ±30–60 detik selama server bangun. Modul ini mencatat request yang lambat agar UI bisa
// menampilkan "server sedang bangun..." (BannerServerBangun), alih-alih tampak macet.

/** Request non-AI yang belum selesai setelah selama ini dianggap menunggu server bangun. */
const AMBANG_LAMBAT_MS = 4_000;

const lambat = new Map<number, number>(); // id request → waktu mulai (ms)
let idBerikut = 0;
let snapshot: number | null = null;
const pendengar = new Set<() => void>();

function perbarui() {
  const baru = lambat.size === 0 ? null : Math.min(...lambat.values());
  if (baru === snapshot) return;
  snapshot = baru;
  pendengar.forEach((dengar) => dengar());
}

/** Mulai memantau satu request; panggil fungsi yang dikembalikan saat request selesai/gagal. */
export function pantauRequest(): () => void {
  const id = idBerikut++;
  const mulai = Date.now();
  const timer = setTimeout(() => {
    lambat.set(id, mulai);
    perbarui();
  }, AMBANG_LAMBAT_MS);
  return () => {
    clearTimeout(timer);
    if (lambat.delete(id)) perbarui();
  };
}

/** Untuk useSyncExternalStore. */
export function langganiServerBangun(dengar: () => void): () => void {
  pendengar.add(dengar);
  return () => pendengar.delete(dengar);
}

/** Waktu mulai (ms) request lambat paling awal yang masih berjalan; null bila tidak ada. */
export function serverBangunSejak(): number | null {
  return snapshot;
}

let sudahDibangunkan = false;

/**
 * Ping /health sekali per tab saat aplikasi dibuka, supaya server mulai bangun sebelum user
 * login / membuka data. Ping ini ikut dipantau, jadi banner muncul juga bila servernya tidur.
 */
export function bangunkanServer(urlHealth: string | null) {
  if (!urlHealth || sudahDibangunkan) return;
  sudahDibangunkan = true;
  const selesai = pantauRequest();
  fetch(urlHealth, { cache: "no-store" })
    .catch(() => {}) // gagal ping tidak penting: request API biasa tetap punya penanganan error sendiri
    .finally(selesai);
}
