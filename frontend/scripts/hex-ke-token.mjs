// Ganti kelas warna hex hardcoded (bg-[#E7DBCC], text-[#8B857B], ...) dengan token
// design system di src/app/globals.css.
//
// Pakai:  node scripts/hex-ke-token.mjs src/app/tasks/page.tsx src/app/page.tsx
//         node scripts/hex-ke-token.mjs --cek src/app/tasks/page.tsx   (hanya lapor, tidak menulis)
//
// Hex yang belum ada di peta dibiarkan dan dilaporkan; tambahkan ke PETA kalau perlu.
import { readFileSync, writeFileSync } from "node:fs";

// Nilai: satu token untuk semua jenis kelas, atau { bg, lain } kalau
// warna yang sama dipakai sebagai latar dan sebagai garis/teks.
const PETA = {
  // Teks utama
  "#30312B": "ink", "#30412F": "ink", "#45382E": "ink", "#45453D": "ink",
  // Teks sekunder
  "#57564F": "muted", "#64675E": "muted", "#7A776E": "muted", "#817769": "muted",
  "#827D73": "muted", "#8A7A69": "muted", "#8B857B": "muted",
  // Teks tersier / placeholder
  "#9A8F81": "subtle", "#A49A8C": "subtle", "#B5AC9F": "subtle", "#C9BFB2": "subtle",
  // Primer (dulu sage + cokelat, sekarang satu warna aksi)
  "#506851": "primary", "#55724E": "primary", "#64765C": "primary", "#71816B": "primary",
  "#826049": "primary",
  "#3E5340": "primary-hover", "#6D4D38": "primary-hover",
  "#82947B": "primary/60", "#8D9B80": "primary/60",
  "#B9C7B1": "primary/30", "#D5DFCE": "primary/30",
  "#D9DECD": "primary-soft", "#DCE7D5": "primary-soft", "#E2EBDD": "primary-soft",
  "#E5E8DC": "primary-soft", "#E6E9D9": "primary-soft", "#E8EFE4": "primary-soft",
  "#E8EFE5": "primary-soft", "#EFF2EB": "primary-soft", "#F1F5EE": "primary-soft",
  "#F7FAF4": "primary-soft",
  // Aksen (progres, badge)
  "#C9822B": "accent", "#C9A36D": "accent", "#D9A441": "accent",
  "#D7A27E": "accent/60", "#D7B99B": "accent/50", "#F0C4A4": "accent/30", "#F8E4D3": "accent/15",
  // Semantik
  "#6B4E12": "warning", "#7A5A1E": "warning",
  "#FBF0DC": "warning/10", "#FFF3DA": "warning/10", "#FFF8EA": "warning/10",
  "#75423C": "danger", "#8A3B2E": "danger", "#946B65": "danger", "#A24A3A": "danger",
  "#A64C43": "danger", "#C98076": "danger/70", "#D8AAA0": "danger/30", "#E5C9C1": "danger/30",
  "#F5DDDA": "danger/10", "#F8E1DA": "danger/10", "#F8E7E3": "danger/10",
  // Netral: latar & permukaan
  "#E9E6DF": "canvas",
  "#FFFAF3": "surface", "#FFFCF7": "surface",
  "#E2DDD3": "sunken", "#E5DFD3": "sunken", "#EAE3D9": "sunken", "#EAE7DD": "sunken",
  "#ECE9E1": "sunken", "#EEE8DE": "sunken", "#F0E6D8": "sunken", "#F1EADF": "sunken",
  "#F1ECE4": "sunken", "#F3EADD": "sunken", "#F4F0E7": "sunken", "#F5EEE1": "sunken",
  "#F7EEE3": "sunken", "#FBF1E6": "sunken", "#FBF6EE": "sunken", "#FBF7EF": "sunken",
  "#FCF8F2": "sunken", "#FFF9F0": "sunken",
  // Netral: garis
  "#C9BBA9": { bg: "line", lain: "line" }, "#D8CBB9": "line", "#D8CBBE": "line",
  "#D8CFC3": "line", "#DDD2C3": "line", "#E4E0D6": "line", "#E5D9C9": "line",
  "#E5DCD0": "line", "#E7DBCC": "line", "#E9DED0": "line", "#E9E0D4": "line",
  "#EBE2D6": "line", "#EEE6DA": "line", "#EFE7DC": "line",
  "#F0E9DF": { bg: "sunken", lain: "line" },
};

const args = process.argv.slice(2);
const cekSaja = args.includes("--cek");
const files = args.filter((a) => a !== "--cek");
const POLA = /((?:[\w-]+:)*[a-z]+(?:-[a-z]+)*)-\[(#[0-9a-fA-F]{6})\]/g;

let totalGanti = 0;
for (const file of files) {
  const asli = readFileSync(file, "utf8");
  const sisa = new Set();
  let ganti = 0;
  const baru = asli.replace(POLA, (cocok, prefix, hex) => {
    const nilai = PETA[hex.toUpperCase()];
    if (!nilai) {
      sisa.add(hex.toUpperCase());
      return cocok;
    }
    const jenis = prefix.split(":").pop();
    const token = typeof nilai === "string" ? nilai : jenis.startsWith("bg") ? nilai.bg : nilai.lain;
    ganti++;
    return `${prefix}-${token}`;
  });
  totalGanti += ganti;
  if (!cekSaja && baru !== asli) writeFileSync(file, baru);
  console.log(`${file}: ${ganti} diganti${sisa.size ? `, belum dipetakan: ${[...sisa].join(" ")}` : ""}`);
}
console.log(`Total: ${totalGanti}${cekSaja ? " (mode cek, tidak ditulis)" : ""}`);
