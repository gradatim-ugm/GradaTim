// Notifikasi browser (Notification API) untuk pengingat konfirmasi sesi.
// Hanya bekerja selama tab GradaTim terbuka (boleh di latar belakang). Notifikasi saat tab
// ditutup butuh Web Push (service worker + backend) — sengaja belum dibuat.

export type IzinNotifikasi = NotificationPermission | "tidak_didukung";

const pendengar = new Set<() => void>();

export function izinNotifikasi(): IzinNotifikasi {
  if (typeof window === "undefined" || !("Notification" in window)) return "tidak_didukung";
  return Notification.permission;
}

/** Untuk useSyncExternalStore: dipanggil ulang setelah user menjawab permintaan izin. */
export function langganiIzinNotifikasi(dengar: () => void): () => void {
  pendengar.add(dengar);
  return () => pendengar.delete(dengar);
}

/** Minta izin. Panggil HANYA dari klik user — browser memblokir permintaan otomatis. */
export async function mintaIzinNotifikasi(): Promise<void> {
  if (izinNotifikasi() === "tidak_didukung") return;
  await Notification.requestPermission();
  pendengar.forEach((dengar) => dengar());
}

/** Tampilkan notifikasi bila diizinkan. `tag` yang sama menggantikan notifikasi sebelumnya. */
export function kirimNotifikasi(opsi: { judul: string; isi: string; tag: string; onKlik?: () => void }): void {
  if (izinNotifikasi() !== "granted") return;
  try {
    const n = new Notification(opsi.judul, { body: opsi.isi, tag: opsi.tag });
    n.onclick = () => {
      window.focus();
      opsi.onKlik?.();
      n.close();
    };
  } catch {
    // Chrome Android hanya mengizinkan notifikasi lewat service worker → abaikan; badge tetap ada.
  }
}
