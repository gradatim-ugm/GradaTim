# Saran Revisi UI/UX GradaTim

**Dari:** Aga · **Per:** Kamis, 3 Desember 2026, 15.45 WIB
**Untuk:** tim frontend (UI/UX)
**Cakupan:** semua halaman yang sudah ada di `frontend/` (login, beranda, tugas, kalender, mood, analitik, pengaturan, wizard perencanaan langkah 1–5)

---

## 0. Baca ini dulu

Alur utamanya sudah jalan: dari goal sampai jadwal, semuanya tersambung ke backend. Itu bagian yang paling susah, dan sudah selesai. Dokumen ini membahas langkah berikutnya: membuat aplikasinya **jelas dipakai** dan **terasa punya identitas**. Sekarang tampilannya masih terasa seperti template generik.

Dokumen ini dibagi tiga:

| Bagian | Isi | Untuk siapa |
|---|---|---|
| §1–§3 | Diagnosis besar, daftar temuan per halaman, dan apa yang butuh keputusan tim | Kamu |
| §4–§5 | Aturan supaya hasilnya tidak terlihat "AI slop", dan cara memakai AI untuk desain | Kamu |
| §6 | **Instruksi siap tempel untuk AI coding assistant-mu** | AI-mu |

> Kalau waktumu sedikit: baca §1 dan tabel prioritas di §2, lalu tempel **seluruh file ini** ke AI-mu bersama §6 sebagai instruksi. AI-nya butuh konteks §2 untuk tahu apa yang harus diubah.

Nomor `#1`–`#26` merujuk ke catatan asli Aga, supaya gampang dicocokkan dengan screenshot yang dikirim.

### ⏰ Rencana hari ini (presentasi besok 07.30)

Revisi dikerjakan **sekarang**, sebelum presentasi. Supaya demo tetap aman, urutkan berdasarkan dampak dibanding risiko, dan berhenti di batas waktu.

**Aturan main:**
- Kerjakan di **branch terpisah**. `main` harus tetap bisa di-deploy kapan saja.
- **Code freeze saat magrib (±17.45 WIB).** Revisi UI harus sudah selesai dan di-merge ke `main` paling lambat saat itu. Sesudahnya tidak ada perubahan tampilan lagi, hanya perbaikan bug yang memblokir demo. Setelah merge, Aga deploy ulang ke VM, lalu tes alur lengkap sekali lagi (termasuk dari HP).
- Setelah setiap gelombang, jalankan `npm run lint` dan `npm run build`, lalu cek alur demo. Kalau ada yang rusak dan tidak bisa diperbaiki cepat, batalkan perubahan itu.
- Jangan ubah `src/lib/api/` atau backend.

| Gelombang | Isi | Risiko | Dampak |
|---|---|---|---|
| **1 — Wajib** | #1 Dockerfile (Aga) · font via `next/font` · token warna/radius di `globals.css` + `ui.ts` · hapus eyebrow, breadcrumb redundan, tagline, teks kecil tidak penting (#2, #3, #4, #6, #9) · sembunyikan semua tombol/ikon mati, ubah input profil jadi teks biasa, hapus "Akun Aktif" (#13, #21) | Rendah | Sangat besar: kesan "AI slop" langsung hilang |
| **2 — Sangat disarankan** | Beranda: susun ulang hierarki, goal naik ke atas, hapus duplikasi kartu konfirmasi, sembunyikan statistik 0 (#4, #20, #22) · tautan teks jadi tombol / empty state (#8) · tab & dropdown Tugas seragam (#5) · "Prioritas Utama" pindah ke Beranda (#26) · Pengaturan diringkas (#10, #11, #12) · label "Agenda" → "Tambah acara" (#24) | Sedang | Besar |
| **3 — Kalau masih ada waktu** | Lonceng → panel notifikasi, avatar → menu (#23) · wizard: form kegiatan rutin mulai kosong, waktu per hari jadi input utama, gabung langkah 4+5 (#15–#18) · mood jadi check-in di Beranda (#25, #7) · status Tugas sinkron dengan sesi (#19) | Tinggi (menyentuh alur demo) | Besar, tapi jangan dipaksakan |

Gelombang 3 menyentuh alur yang akan didemokan. Dengan waktu sekitar dua jam, **targetnya Gelombang 1 selesai penuh dan Gelombang 2 sebanyak yang sempat.** Gelombang 3 hanya dikerjakan kalau Gelombang 1–2 sudah beres, dan kalau belum selesai saat magrib, **tunda dan jangan di-merge**.

---

## 1. Diagnosis besar: akar masalahnya cuma lima

Dari 26 catatan, hampir semuanya berasal dari lima akar masalah berikut. Kalau kelimanya beres, sebagian besar catatan per halaman ikut beres.

### A. Belum ada design system. Setiap halaman memakai warna dan ukurannya sendiri
Hasil cek ke kode (`frontend/src`):
- **95 kode warna hex berbeda** ditulis langsung di class (`bg-[#E7DBCC]`, `text-[#8B857B]`, …). Tidak ada token.
- **6 varian sudut** dipakai bercampur: `rounded-sm`, `-md`, `-lg`, `-xl`, `-2xl`, `-full`. Inilah sebab ada sudut yang lancip dan ada yang lengkung (#4).
- **Tidak ada font yang dimuat.** `app/layout.tsx` tidak memakai `next/font`, jadi browser memakai font bawaan sistem (Segoe UI di Windows). Ini sebab font terasa "biasa aja" (#2). Halaman Analitik tiba-tiba memakai `font-serif` sendiri, jadi tidak konsisten dengan halaman lain.
- **92 pemakaian `text-xs`** plus 6 `text-[10px]`. Ini sumber "tulisan kecil-kecil di mana-mana" (#9).

### B. Hierarki tidak jelas
Semua kartu punya bobot visual yang sama (warna krem yang sama, border yang sama, ukuran yang mirip). Mata tidak tahu harus melihat ke mana dulu (#4, #22). Hal paling penting (sesi hari ini, goal) justru tampil sama atau lebih kecil daripada hal sekunder (statistik 0%, weekly view berisi tanda "—").

### C. Banyak UI "pajangan"
Elemen yang terlihat bisa diklik tetapi tidak berfungsi: avatar profil, kolom form di Pengaturan yang bisa difokus tapi tidak bisa diubah, tombol "Tambah Tugas" abu-abu, ikon edit/hapus yang mati dengan tooltip "Belum didukung backend". Bagi pengguna, aplikasinya jadi terasa rusak, bukan belum selesai (#4, #13, #21).

### D. Teks terlalu banyak dan terlalu generik
Label kecil di atas judul ("DASHBOARD", "TUGAS", "MOOD HARIAN"), breadcrumb yang mengulang nama halaman ("Task Management", "Pengaturan Akun"), tagline motivasi ("Wujudkan targetmu, satu langkah kecil setiap waktu", "Satu langkah kecil setiap hari", "Plan, Focus, Achieve"), dan paragraf penjelas di bawah hampir setiap elemen. Inilah yang membuat tampilannya terasa ditulis AI (#3, #6, #9, #12).

### E. Informasi yang sama muncul di banyak tempat
Kartu "1 sesi perlu dikonfirmasi" yang sama muncul tiga kali di Beranda (kotak konfirmasi, Today Action List) dan dua kali di Kalender (#20). Kapasitas mood muncul di Beranda dan di halaman Mood. Pengaturan berisi tautan ke Kalender dan Mood (#10). Ringkasan rencana muncul di wizard langkah 3, 4, dan 5 (#16–#18).

---

## 2. Temuan per area

Format setiap butir: **Masalah → Usulan.** Prioritas:
- **P0**: rusak atau menyesatkan; kerjakan dulu.
- **P1**: alur dan struktur.
- **P2**: polesan visual.

### Tabel prioritas ringkas

| Prio | No. | Inti |
|---|---|---|
| P0 | #1 | Gambar login tidak muncul (masalah Dockerfile, sudah ketemu penyebabnya) |
| P0 | #4, #13, #21 | Hapus atau aktifkan semua UI yang tidak berfungsi (avatar, notifikasi, form profil, tombol disabled) |
| P0 | #19 | Status sesi di Beranda/Kalender dan status task di halaman Tugas tidak sinkron |
| P0 | #23 | Lonceng notifikasi harus membuka daftar notifikasi, bukan melompat ke Beranda |
| P1 | A–B (§1) | Bangun design system: token warna, font, radius, skala teks |
| P1 | #4, #22 | Susun ulang Beranda: goal dan sesi hari ini jadi pusat perhatian |
| P1 | #20 | Satu tempat untuk konfirmasi sesi, bukan tiga |
| P1 | #15–#18 | Rampingkan wizard perencanaan dari 5 langkah menjadi 3–4 |
| P1 | #25, #7, #26 | Mood jadi check-in harian di Beranda; "Prioritas Utama" pindah ke Beranda |
| P1 | #10, #11, #12, #13 | Rapikan Pengaturan |
| P2 | #2, #3, #5, #8, #9, #14 | Font, palet, komponen dropdown/tab, tombol, kerapian teks |

---

### 2.1 Global: berlaku di semua halaman

**#2 Font tidak berkarakter.**
Belum ada font yang dimuat, jadi yang tampil adalah font bawaan sistem.
→ Pilih **satu** pasangan font, muat lewat `next/font` di `app/layout.tsx`, dan pakai di semua halaman (hapus `font-serif` lokal di Analitik). Contoh arah:
- *Plus Jakarta Sans* untuk semua teks. Font ini buatan desainer Indonesia, cocok untuk teks berbahasa Indonesia, dan punya karakter tanpa terlalu ramai.
- Atau satu font *display* yang berkarakter khusus untuk judul halaman dan angka besar, dipasangkan dengan sans yang bersih untuk teks biasa.
Hindari Inter, Roboto, Arial, atau font bawaan. Tampilan seperti itulah yang terasa generik.

**#3 Palet muted dan lesu.**
Hijau sage `#506851`, cokelat `#826049`, krem, beige, dan peach semuanya punya saturasi rendah dan kecerahan menengah. Akibatnya tidak ada yang menonjol, dan kesannya lelah. Ditambah lagi, warna tombol utama (cokelat) berbeda dari warna navigasi aktif (hijau), jadi pengguna tidak tahu warna mana yang berarti "aksi".
→ Susun palet dengan peran yang jelas, lalu definisikan sebagai token di `globals.css` (Tailwind v4: blok `@theme`):
- **Netral** (latar, permukaan, border, teks primer/sekunder): boleh tetap hangat, tapi kontrasnya dinaikkan.
- **Satu warna primer** yang lebih berani (saturasi lebih tinggi) untuk semua aksi utama dan state aktif. Satu warna saja, dipakai konsisten.
- **Satu aksen** untuk momen positif: progres, selesai, streak.
- **Warna semantik** terpisah: sukses, peringatan, bahaya, info.
Setelah token ada, **semua hex yang ditulis langsung di class diganti token**. Targetnya maksimal sekitar 15 token warna, bukan 95.

**#4 Sudut lancip dan lengkung bercampur.**
→ Tetapkan skala radius: misalnya kartu `rounded-xl`, kontrol (input/tombol) `rounded-lg`, chip/badge `rounded-full`. Pakai hanya itu.

**#9 Terlalu banyak tulisan kecil.**
→ Aturan: kalau sebuah teks penjelas tidak mengubah keputusan pengguna, hapus. Kalau penting, naikkan jadi teks normal. Kalau sesekali dibutuhkan, pindahkan ke tooltip atau ikon (i). Contoh yang bisa dihapus: "Status juga diperbarui otomatis saat sesi task dikonfirmasi…", "Informasi profil diambil dari akun yang terdaftar…", "Status ini ditampilkan berdasarkan persetujuan yang tercatat…", "Semakin jelas deskripsinya, semakin tepat rencana dari AI" (bisa jadi placeholder saja).

**#6 Label kecil di pojok kiri atas** ("Task Management", "Kalender", "Mood", "Personal Productivity Planner", "Pengaturan Akun") dan **eyebrow** di atas judul ("DASHBOARD", "TUGAS", "MOOD HARIAN", "PENGATURAN").
Keduanya mengulang informasi yang sudah ada di sidebar dan judul halaman.
→ Hapus keduanya. Breadcrumb hanya dipakai kalau memang ada kedalaman, misalnya `Rencana / Menguasai Dasar Cyber Security`.

**#3 (copy) Kalimat yang terasa AI.**
→ Hapus tagline motivasi generik ("Wujudkan targetmu, satu langkah kecil setiap waktu", "Satu langkah kecil setiap hari", "Plan, Focus, Achieve", "Lanjutkan perjalanan produktif bersama GradaTim"). Ganti dengan informasi yang **spesifik dan berguna**. Contoh di Beranda: "Kamis, 3 Des · 2 sesi hari ini · goal terdekat 87 hari lagi".

**#8 Tautan teks di dalam kalimat** ("— buat rencana baru.", "Buat rencana pertama", "Lihat semua sesi di kalender.").
→ Ganti dengan tombol atau empty state yang layak: ilustrasi atau ikon kecil, satu kalimat, dan satu tombol jelas.

**#5 Dropdown dan tab tidak menyatu.**
Halaman Tugas memakai `<select>` bawaan browser, yang tampilannya beda sendiri. Tab Tasks/Goals/Notes berwarna berbeda-beda (peach dan abu-abu) sehingga terkesan acak.
→ Buat komponen sendiri yang konsisten: `Select`, `Tabs` (pakai satu gaya, misalnya segmented control atau underline, dengan warna state aktif dari token primer), `Button`, `Badge`, `Card`, `EmptyState`. Boleh memakai primitive siap pakai (Radix/shadcn) supaya aksesibilitasnya juga beres.

---

### 2.2 Login / Register

**#1 Gambar ilustrasi tidak muncul.** *(Bukan karena belum dimasukkan. File-nya sudah ada di repo.)*
`public/images/gradatim-illustration.png` dan `gradatim-logo.png` sudah di-commit Ola sejak 1 Des. Penyebabnya ada di `frontend/Dockerfile`: build *standalone* Next.js **tidak** menyalin folder `public/` secara otomatis, dan tahap `run` di Dockerfile kita hanya menyalin `.next/standalone` dan `.next/static`. Jadi di build Docker (port 8088) semua gambar 404. Di `npm run dev` gambarnya muncul.
→ Perbaikan satu baris di tahap `run`: `COPY --from=build --chown=node:node /app/public ./public`. *(Ini urusan deploy; boleh dikerjakan Aga.)*

Tambahan visual:
- Logo di header kiri dan di Pengaturan terlihat bergeser karena ada ruang kosong di kiri tulisan "GradaTim". `BrandLogo` memaksa gambar 144px ke dalam kotak 36px, dan PNG-nya berukuran 1536×1024 dengan banyak ruang kosong. Sebaiknya ekspor ulang logo sebagai SVG, atau PNG persegi yang sudah dipotong rapat.
- Tombol "Masuk" berwarna cokelat pudar terlihat seperti disabled padahal aktif. Gunakan warna primer yang tegas.

---

### 2.3 Beranda (Dashboard)

**#4 Hierarki membingungkan.**
→ Usulan urutan, dari yang paling penting:
1. **Sesi berikutnya / sedang berlangsung** sebagai kartu paling besar dan menonjol, berisi tombol Selesai / Tidak dikerjakan.
2. **Hari ini**: daftar sesi hari ini, sudah diurutkan sesuai rekomendasi mood (lihat #7).
3. **Goal aktif** (#22) dengan progres yang terlihat. Ini sumber motivasi, jadi jangan ditaruh paling bawah.
4. Ringkasan minggu: weekly view dan statistik, dengan bobot visual paling kecil.

**#22 Goal "dikucilkan" di bawah.**
Melihat goal adalah salah satu sumber motivasi utama, tapi sekarang goal tampil sebagai kartu kecil paling bawah.
→ Naikkan ke atas. Tampilkan progres (misalnya "Bulan 1 dari 3 · minggu 1 · 0/4 task"), sisa hari, dan tombol menuju rencana. Pertimbangkan juga **menu "Goal" sendiri di sidebar** sebagai daftar goal yang mengarah ke halaman rencana. Saat ini goal hanya ada sebagai tab di halaman Tugas.

**#20 Kartu konfirmasi berulang.**
Sesi yang sama tampil di kotak "perlu dikonfirmasi" dan di Today Action List, ditambah lagi di Kalender (kotak atas dan panel kanan).
→ Satu sesi tampil **satu kali per layar**. Usulan: kotak "perlu dikonfirmasi" hanya untuk sesi yang **sudah berakhir** dan belum dikonfirmasi. Sesi yang sedang berlangsung cukup tampil di kartu "sekarang". Di Kalender, cukup tampilkan di grid dan panel detail, tanpa kotak terpisah di atas.
*Batasan:* konfirmasi Selesai / Tidak dikerjakan **wajib tetap ada dan mudah dijangkau**, karena itulah data utama untuk riset dan model personalisasi (jendelanya 48 jam). Jadi yang dikurangi adalah duplikasinya, bukan fiturnya.

**Statistik "0%" dan "0 dari 0"** saat belum ada data hanya memakan tempat besar tanpa memberi informasi apa pun.
→ Kalau datanya kosong, sembunyikan atau kecilkan, lalu ganti dengan ajakan membuat rencana pertama.

**Weekly View** berisi daftar "Senin —, Selasa —, …".
→ Ganti dengan strip mini 7 hari (titik atau bar per hari) yang bisa diklik menuju Kalender, atau hapus saja karena Kalender sudah ada.

**Pencarian "Cari goal atau task hari ini…"** hanya memfilter sesi hari ini di Beranda. Ini membingungkan karena tampilannya seperti pencarian global.
→ Hapus, atau jadikan pencarian global yang sungguhan.

---

### 2.4 Header: profil dan notifikasi

**#4 / #23 Avatar dan lonceng.**
Avatar tidak bisa diklik. Lonceng (badge "1") hanya mengarah ke Beranda.
→ Avatar membuka menu kecil: Profil, Pengaturan, Keluar. Lonceng membuka **panel/dropdown daftar notifikasi**. Untuk saat ini isinya sesi yang perlu dikonfirmasi; nanti bisa ditambah pengingat dan rencana minggu baru. Setiap item bisa diklik untuk langsung konfirmasi atau membuka sesinya. Tidak perlu backend baru untuk versi pertama, karena datanya sudah ada (`useSesiPerluKonfirmasi`).

---

### 2.5 Tugas

**#5** Lihat §2.1 (dropdown, tab, warna tab).

**#21 Tombol yang tidak bisa dipakai.**
"Tambah Tugas", "+ Tambah tugas" di Beranda, serta ikon edit dan hapus di setiap baris semuanya mati dengan tooltip "Belum didukung backend".
→ Aturan umum: **jangan tampilkan tombol untuk fitur yang belum ada.** Sembunyikan dulu. Kalau mau, ganti dengan satu baris keterangan bahwa task dibuat dari rencana AI, ditambah tombol "Buat rencana". *(Perlu keputusan tim apakah task manual akan didukung; lihat §3.)*

**#19 Status tidak sinkron.**
Di Beranda/Kalender sesi tertulis "Sedang berlangsung", sedangkan di Tugas semua masih "Belum mulai". Secara teknis ini terjadi karena status task baru berubah setelah sesi dikonfirmasi. Tetapi pengguna melihatnya sebagai bug.
→ Di halaman Tugas, tampilkan status turunan dari sesinya: "Terjadwal · Kam 15.23" atau "Sedang berlangsung". Status ini menggantikan dropdown status manual. Dropdown itu bisa dihapus, karena statusnya toh dihitung ulang otomatis.

**Kolom Effort/Impact** tampil sebagai teks polos.
→ Jadikan badge kecil berwarna dengan skala konsisten (Rendah/Sedang/Tinggi), atau gabungkan menjadi satu indikator prioritas.

---

### 2.6 Kalender

**#24 "Agenda" itu apa?**
Agenda **sudah berfungsi**: tombol "Agenda" di header Kalender membuka modal untuk menambah acara sekali jadi (rapat, ujian, janji). Scheduler juga tidak akan menaruh task di jam agenda. Jadi agenda **jangan dihapus**, yang perlu diperbaiki adalah kejelasannya:
→ Ganti label tombol menjadi "+ Acara" atau "Tambah acara". Di panel kanan, empty state "Tidak ada agenda." bisa diganti tombol kecil "+ Tambah acara hari ini". Beri juga warna dan gaya yang jelas berbeda untuk tiga jenis blok di grid: **kegiatan rutin** (latar bergaris, sudah benar), **acara**, dan **sesi task**.

**Tombol "Susun ulang"** belum jelas fungsinya bagi pengguna baru.
→ Tambahkan tooltip singkat atau ganti label, misalnya "Atur ulang jadwal minggu ini".

---

### 2.7 Mood

**#25 Kenapa mood punya halaman sendiri? Apa fungsi "Isi ulang"?**
Cara kerja mood saat ini: mood diisi sekali sehari (5 pertanyaan), lalu dipakai untuk (a) menentukan kapasitas hari ini, (b) mengurutkan dan memfilter task yang direkomendasikan hari ini, serta menyarankan task yang sebaiknya ditunda, dan (c) menjadi fitur untuk model personalisasi. Untuk (c), mood hanya berlaku pada sesi yang **mulai setelah** mood diisi. "Isi ulang" dipakai kalau kondisi berubah di tengah hari.
→ Usulan:
- Jadikan mood **check-in harian di Beranda**. Saat pertama kali membuka aplikasi hari itu, munculkan kartu atau modal 5 pertanyaan. Setelah diisi, kartu itu menyusut menjadi baris kecil "Kapasitas: Sedang · ubah".
- Ganti "Isi ulang" menjadi "Kondisiku berubah", dan letakkan di baris kecil itu.
- Halaman Mood terpisah bisa dihapus dari sidebar, atau disimpan sebagai riwayat mood kalau nanti dibutuhkan.

**#7 Tautan "Lihat semua sesi di kalender" dan hubungan dengan Today Action List.**
Tautan itu redundan, jadi hapus saja. Untuk pertanyaan apakah isinya sama: **tidak sama.** Today Action List di Beranda menampilkan *semua* sesi hari ini. "Dikerjakan hari ini" di Mood adalah *rekomendasi* yang sudah difilter dan diurutkan sesuai kapasitas, ditambah daftar "sebaiknya ditunda". Dua daftar yang mirip tapi beda isi di dua halaman justru membingungkan.
→ Gabungkan menjadi **satu daftar "Hari ini" di Beranda** yang sudah diurutkan sesuai rekomendasi mood. Task yang disarankan ditunda ditandai di daftar yang sama, dengan aksi "Tunda".

---

### 2.8 Analitik

**#26 "Prioritas Utama" tidak cocok di Analitik.**
Isinya daftar task yang harus dikerjakan, jadi ini sebenarnya to-do, bukan analitik.
→ Pindahkan ke Beranda (bagian "Hari ini" atau "Minggu ini"). Analitik cukup berisi tren dan penyelesaian. Samakan juga font judulnya dengan halaman lain (hapus `font-serif`).

---

### 2.9 Pengaturan

**#13 Form profil bisa difokus tapi tidak bisa diubah. Tidak ada edit profil. "Akun Aktif" maksudnya apa?**
→ Kalau edit profil belum didukung, tampilkan nama dan email sebagai **teks biasa**, bukan input. Hapus badge "Akun Aktif": pengguna yang sedang login pasti aktif, jadi badge itu tidak memberi informasi. Kalau edit profil memang mau diadakan, perlu endpoint backend (lihat §3).

**#10 "Preferensi Produktivitas" yang isinya cuma tautan ke Kalender dan Mood.**
→ Hapus tautannya. Isi bagian ini dengan pengaturan yang **sungguhan**, terutama **kelola kegiatan rutin**. Saat ini kegiatan rutin hanya bisa diatur dari wizard perencanaan (lihat #15). Bisa juga ditambah jam aktif harian kalau nanti didukung.

**#11 Persetujuan Riset.**
Catatan Aga sendiri: bagian ini sebenarnya **perlu dipertahankan**. GradaTim mengumpulkan data untuk riset, jadi pengguna harus bisa melihat status persetujuannya. Idealnya pengguna juga bisa menarik persetujuan. Yang perlu diubah adalah bentuknya: ringkas menjadi satu baris "Persetujuan riset · disetujui 3 Des 2026 · Lihat detail", tanpa kartu besar dan tanpa kalimat penjelas tambahan.

**#12 "Tentang GradaTim"** terasa template.
→ Ringkas menjadi satu baris di bagian bawah, misalnya "GradaTim v0.x · Senior Project UGM 2026 · Tim GradaTim". Hapus kartu besarnya dan tagline "Satu langkah kecil setiap hari".

**Keluar** sudah ada di sidebar. Kartu "Keluar dari Akun" di Pengaturan boleh tetap ada, tapi buat lebih kecil.

---

### 2.10 Wizard perencanaan (langkah 1–5)

**#14 Tampilannya basic, polos, dan kuno.**
→ Ini akan banyak terbantu oleh design system (§1A). Ditambah: stepper dengan nama langkah (bukan hanya "LANGKAH 1 DARI 5"), layout yang lebih lega, dan input tanggal custom. Tombol "Kembali" dan "Lanjut" juga perlu jelas berbeda bobotnya.

**#15 Kegiatan rutin membingungkan.**
- Form sudah terisi ("Gym, Sen/Sel/Kam/Jum") padahal belum tersimpan. Pengguna mengira datanya sudah masuk, dan tombol "+ Tambah kegiatan" terbaca sebagai "tambah kegiatan lain".
  → Mulai dari **daftar kosong + tombol "Tambah kegiatan"**. Form baru muncul setelah tombol diklik, dengan tombol "Simpan" dan "Batal" yang jelas.
- **Apakah kegiatan rutin harus diisi ulang setiap kali membuat goal baru? Tidak.** Kegiatan rutin disimpan per pengguna (endpoint `/time-constraints`) dan berlaku untuk semua goal. Jadi kalau sudah pernah diisi, langkah ini harus **menampilkan daftar yang sudah tersimpan**. Lebih baik lagi: kalau daftarnya sudah ada, langkah ini dilewati atau diringkas menjadi "Kegiatan rutinmu: Gym (4×/minggu) · Ubah". Sediakan juga tempat mengelolanya di Pengaturan (#10).
- **"Perkiraan waktu luang 12 jam" dari mana?** Angka itu adalah rata-rata seminggu dari jam aktif 06.00–22.00 (16 jam) dikurangi kegiatan rutin. Penjelasan itu cukup ditaruh di tooltip (i), dan angkanya ditampilkan apa adanya ("±12 jam/hari").
- **Kurang fleksibel**: saat ini satu kegiatan harus punya jam yang sama di semua hari yang dipilih.
  → Izinkan jam berbeda per hari (misalnya kuliah Senin 07–09, Rabu 13–15), atau minimal permudah menambah baris kedua untuk kegiatan yang sama.

**#16 Langkah 3 terasa seperti halaman kesimpulan, padahal baru langkah 3 dari 5. "Waktu per hari" ada di checkbox tersembunyi.**
→ Waktu per hari untuk goal ini seharusnya **input utama yang selalu terlihat**, bukan checkbox opsional. Letakkan di langkah 1 (bersama judul dan deadline) dalam bentuk pilihan cepat: chip "30 mnt · 1 jam · 2 jam · Atur sendiri", disertai info "waktu luangmu ±12 jam/hari". Input "720 menit" juga sulit dibaca, jadi tampilkan dalam jam dan menit. Dengan begitu, langkah 3 tidak perlu ada sebagai halaman terpisah. Tombol "Susun rencana dengan AI" cukup menjadi aksi di akhir langkah sebelumnya.

**#17 Tinjau rencana (langkah 4).**
- Baris "Menguasai Dasar Cyber Security · 4 task dirinci · 4 task minggu ini" terlihat seperti tombol atau tab, padahal hanya info.
  → Jadikan header ringkasan yang jelas, misalnya judul goal besar di atas, lalu chip statistik di bawahnya dengan gaya yang tidak bisa disangka tombol.
- Struktur Bulan → Minggu → Task sudah benar secara konsep, tapi visualnya masih kotak di dalam kotak di dalam kotak.
  → Coba bentuk timeline atau roadmap vertikal: bulan sebagai penanda besar, minggu sebagai node, dan task minggu ini terbuka. Ini kesempatan bagus untuk membuat GradaTim terasa punya identitas, karena rencana yang dipecah AI adalah fitur unggulan kita.

**#18 Langkah 5 isinya hanya satu tombol.**
Pengguna juga tidak bisa melihat jadwalnya sebelum menekan tombol. Setelah kembali (back) lalu maju lagi, tombol harus ditekan ulang dan muncul pesan "Semua task minggu ini sudah terjadwal".
→ Gabungkan langkah 4 dan 5: "Tinjau rencana" di atas, lalu **pratinjau jadwal minggu ini** (mini kalender atau daftar per hari) di bawahnya, dengan satu tombol "Simpan & jadwalkan". Kalau sesi untuk goal ini sudah terjadwal, langsung tampilkan jadwal yang ada, tanpa tombol dan tanpa pesan "tidak ada sesi baru". Kalimat di poin-poin penjelasan dipindah:
- "Tandai Selesai / Tidak dikerjakan (maks. 48 jam)" → jadi onboarding singkat atau tooltip di kartu sesi pertama.
- "Sebagian sesi ditempatkan acak untuk riset" → **tetap harus diinformasikan** (bagian dari transparansi riset), tetapi cukup sebagai satu baris kecil dengan ikon (i), atau sudah tercakup di halaman persetujuan.

**Alur usulan wizard (dari 5 menjadi 3 langkah):**
1. **Goal**: judul, deskripsi, deadline, waktu per hari.
2. **Kegiatan rutin**: dilewati otomatis kalau sudah pernah diisi; bisa diubah.
3. **Tinjau & jadwalkan**: rencana AI + pratinjau jadwal + satu tombol simpan.

---

## 3. Butuh keputusan tim atau pekerjaan non-frontend

| Topik | Kenapa | Siapa |
|---|---|---|
| Gambar tidak muncul di build Docker | `Dockerfile` tidak menyalin `public/` | Aga (deploy) |
| Task manual (tambah/edit/hapus) | Backend belum mendukung; perlu diputuskan apakah fitur ini memang diadakan. Kalau tidak, sembunyikan semua tombolnya. | Tim (Akio/Annora) |
| Edit profil (nama) | Perlu endpoint `PATCH` profil | Akio |
| Menarik persetujuan riset | Etika riset; perlu endpoint dan alur | Tim |
| Sesi dijadwalkan di menit ganjil (mis. 15.23) dan langsung "sedang berlangsung" | Scheduler menaruh sesi mulai *sekarang*. Lebih baik dibulatkan ke 15/30 menit berikutnya dan diberi jeda. | Aga (scheduler) |
| Kegiatan rutin dengan jam berbeda per hari | Cek apakah model data `time-constraints` sudah mendukung | Akio + frontend |

---

## 4. Panduan supaya hasilnya tidak "AI slop"

"AI slop" adalah tampilan yang langsung terasa dibuat AI tanpa arahan: rapi, tapi generik, ramai teks, dan tanpa keputusan desain yang jelas. Ciri-ciri yang **harus dihindari**:

1. **Eyebrow label kapital kecil di atas setiap judul** ("DASHBOARD", "MOOD HARIAN"). Pola ini paling khas AI.
2. **Tagline motivasi generik** di header, footer, dan empty state.
3. **Kalimat penjelas di bawah setiap elemen.** Kalau UI-nya perlu dijelaskan panjang, perbaiki UI-nya, jangan tambah teks.
4. **Semua hal dibungkus kartu** dengan border dan latar krem yang sama, sehingga tidak ada hierarki.
5. **Palet "aman" yang muted** (sage, beige, terracotta pucat) tanpa satu warna pun yang berani.
6. **Font bawaan / Inter** tanpa pertimbangan.
7. **Ikon di setiap judul kartu** (ikon user, ikon jam, ikon tameng…) hanya sebagai dekorasi.
8. **Statistik besar yang nilainya 0** dan bagian "Weekly View" yang tidak berisi apa-apa.
9. **Elemen pajangan**: tombol disabled, avatar dan lonceng yang tidak bisa diklik, input yang tidak bisa diubah.
10. **Gradien lembut dan bayangan halus di mana-mana** sebagai pengganti keputusan desain.

Yang **harus dilakukan** sebagai gantinya:
- **Satu fokus per layar.** Tanyakan: "Apa satu hal yang pengguna datang untuk lakukan di halaman ini?" Buat hal itu paling besar, lalu kecilkan sisanya.
- **Teks seperlunya, ditulis spesifik.** "2 sesi hari ini, berikutnya 19.00" lebih baik daripada "Wujudkan targetmu".
- **Identitas lewat 2–3 keputusan berani yang konsisten**, misalnya satu font display yang khas, satu warna primer yang tegas, dan satu elemen signature (contoh: visual "anak tangga" dari logo GradaTim dipakai untuk progres goal). Itu lebih kuat daripada banyak dekorasi kecil.
- **Kepadatan yang disengaja.** Aplikasi produktivitas yang bagus (Linear, Things 3, Sunsama, Todoist, Notion Calendar) cukup padat informasi tapi tetap tenang, karena hierarkinya jelas.
- **Empty state yang mengajak bertindak**: satu ilustrasi atau ikon, satu kalimat, satu tombol.

---

## 5. Tips memakai AI untuk desain UI

Kalau kamu memakai AI (Claude Code, Cursor, v0, dan sejenisnya), hasilnya sangat bergantung pada cara memberi arahan. Yang paling berpengaruh:

1. **Pasang skill desain frontend.** Untuk Claude Code ada skill/plugin resmi Anthropic bernama **`frontend-design`**, yang dibuat khusus untuk menghindari estetika AI generik. Pasang lewat `/plugin` di Claude Code, lalu cari `frontend-design` di marketplace resmi (`claude-plugins-official`), atau dari repo `anthropics/skills`. Setelah terpasang, minta AI memakainya: *"Pakai skill frontend-design."* Kalau memakai tool lain, tempelkan §4 dokumen ini sebagai aturan.
2. **Beri referensi visual, bukan kata sifat.** "Buat lebih modern" hampir tidak berguna. Lebih baik: *"Hierarki seperti Sunsama daily planner, kepadatan seperti Linear, warna primer setegas Things 3."* Lampirkan screenshot. Cari referensi di **Mobbin** (mobbin.com) atau Dribbble dengan kata kunci "daily planner", "task scheduler", "habit dashboard".
3. **Design system dulu, halaman kemudian.** Minta AI membuat token (warna, font, radius, spacing, skala teks) dan komponen dasar terlebih dahulu. Tinjau dan setujui itu sebelum menyentuh halaman. Kalau langsung meminta "perbaiki semua halaman", AI akan menambal per halaman dan masalah inkonsistensinya terulang.
4. **Satu halaman per putaran.** Kerjakan Beranda dulu sampai bagus, lalu terapkan polanya ke halaman lain.
5. **Biarkan AI melihat hasilnya.** Minta AI menjalankan app dan mengambil screenshot (Claude Code bisa lewat Playwright atau ekstensi Claude in Chrome), lalu mengkritik hasilnya sendiri terhadap §4 sebelum menyerahkan ke kamu.
6. **Jangan terima versi pertama.** Minta 2–3 alternatif arah visual untuk Beranda, pilih satu, baru detailkan.
7. **Catatan khusus repo ini:** Next.js yang dipakai versi 16 dan ada perubahan API (lihat `frontend/AGENTS.md`). AI harus membaca dokumentasi di `node_modules/next/dist/docs/` sebelum menulis kode Next.js.

---

## 6. Instruksi untuk AI assistant (tempel apa adanya)

> Salin blok di bawah ini ke AI coding assistant-mu, **bersama seluruh isi file ini** sebagai konteks.

```text
Kamu membantu merevisi UI/UX frontend GradaTim (Next.js 16 + React 19 + Tailwind CSS v4,
folder `frontend/`). GradaTim adalah aplikasi perencana belajar: pengguna menulis goal, AI
memecahnya menjadi target bulanan/mingguan/task, lalu scheduler menempatkan sesi task di
kalender. Mood harian menentukan kapasitas dan urutan task hari ini.

Konteks lengkap ada di dokumen "Saran Revisi UI/UX GradaTim" (docs/SARAN_REVISI_UI_UX_2026-12-03.md).
Ikuti diagnosis di §1, temuan di §2, dan aturan anti-AI-slop di §4 dokumen itu.

KONDISI WAKTU (PENTING)
Presentasi dan demo aplikasi BESOK pagi 07.30. Waktu kerja hanya sekitar 2 jam, sampai code freeze
saat magrib (±17.45 WIB). Ikuti urutan "Gelombang 1 → 2 → 3" di bagian "Rencana hari ini" dokumen itu,
bukan urutan tahap di bawah. Gelombang 1 wajib selesai; Gelombang 3 hanya bila sempat. Tahap di bawah tetap dipakai sebagai acuan cara kerja dan
kualitas. Prioritaskan perubahan berisiko rendah dan berdampak besar. Jangan mulai
perubahan besar yang belum tentu selesai. Setiap gelombang harus meninggalkan aplikasi
dalam keadaan bisa di-build dan alur demo berjalan:
daftar → persetujuan → buat goal → rencana AI → jadwal → isi mood → konfirmasi sesi.
Kerjakan di branch terpisah, commit kecil per gelombang supaya mudah dibatalkan.

ATURAN KERJA
1. Sebelum menulis kode Next.js, baca panduan di `frontend/node_modules/next/dist/docs/`
   (Next 16 punya breaking changes; lihat frontend/AGENTS.md).
2. Kalau skill `frontend-design` tersedia, pakai.
3. Kerjakan bertahap, berhenti di akhir setiap tahap untuk direview manusia:
   Tahap 1 — Design system: token di `src/app/globals.css` (blok @theme Tailwind v4):
     warna (netral hangat dengan kontras cukup, SATU primer yang berani, satu aksen,
     semantik sukses/peringatan/bahaya/info; maksimal ~15 token), font via next/font di
     `src/app/layout.tsx` (bukan Inter/Roboto/Arial/font sistem), skala radius
     (kartu, kontrol, pill — tiga saja), skala teks (minimal teks isi 14px; text-xs hanya
     untuk meta yang benar-benar perlu). Perbarui `src/components/ui.ts` dan buat komponen
     dasar: Button, Card, Badge, Select (bukan <select> bawaan), Tabs, EmptyState.
     Tunjukkan 2 alternatif arah visual (palet + font) sebelum memilih.
   Tahap 2 — P0: hapus/sembunyikan semua UI yang tidak berfungsi (tombol disabled
     "Belum didukung backend", input profil read-only → teks biasa); avatar jadi menu
     (Profil/Pengaturan/Keluar); lonceng membuka panel daftar notifikasi (data dari
     useSesiPerluKonfirmasi); status task di halaman Tugas diturunkan dari sesinya.
   Tahap 3 — Beranda: urutan sesi sekarang/berikutnya → daftar "Hari ini" (sudah
     diurutkan rekomendasi mood, termasuk saran tunda) → goal aktif dengan progres →
     ringkasan minggu. Mood jadi check-in harian di Beranda. "Prioritas Utama" pindah dari
     Analitik ke Beranda. Satu sesi tampil satu kali per layar.
   Tahap 4 — Wizard perencanaan jadi 3 langkah: (1) goal + deadline + waktu per hari
     (chip 30 mnt/1 jam/2 jam/atur sendiri), (2) kegiatan rutin (mulai dari daftar kosong
     + tombol tambah; tampilkan yang sudah tersimpan; dilewati bila sudah ada),
     (3) tinjau rencana + pratinjau jadwal + satu tombol "Simpan & jadwalkan".
   Tahap 5 — Halaman lain (Tugas, Kalender, Analitik, Pengaturan) memakai komponen dan
     token baru; ganti semua hex hardcoded dengan token.
4. Setelah setiap tahap: jalankan `npm run lint` dan `npm run build`, jalankan app,
   ambil screenshot halaman yang diubah, lalu kritik sendiri terhadap daftar larangan di
   bawah sebelum melapor.

LARANGAN (anti AI slop)
- Tidak ada eyebrow label kapital di atas judul ("DASHBOARD", "TUGAS", dst.) dan tidak ada
  label/breadcrumb di pojok kiri atas yang mengulang nama halaman.
- Tidak ada tagline motivasi generik ("Wujudkan targetmu…", "Satu langkah kecil…",
  "Plan, Focus, Achieve").
- Tidak ada kalimat penjelas kecil di bawah elemen kecuali benar-benar mengubah keputusan
  pengguna; selebihnya pakai tooltip.
- Tidak ada tombol untuk fitur yang belum ada. Tidak ada input yang tidak bisa diubah.
- Tidak ada tautan teks di dalam kalimat sebagai aksi utama; pakai tombol.
- Tidak membungkus semua hal dengan kartu yang sama; bedakan bobot visual.
- Tidak memakai lebih dari satu warna untuk "aksi utama".
- Tidak ada statistik besar bernilai 0 saat belum ada data; ganti empty state yang
  mengajak bertindak.

BATASAN YANG TIDAK BOLEH DIHILANGKAN (kebutuhan riset & backend)
- Konfirmasi sesi "Selesai" / "Tidak dikerjakan" harus tetap mudah dijangkau (jendela 48 jam);
  kurangi duplikasi, jangan hilangkan.
- Informasi bahwa sebagian sesi ditempatkan acak untuk riset harus tetap ada (boleh ringkas).
- Status persetujuan riset tetap terlihat di Pengaturan (boleh satu baris).
- Mood hanya berlaku untuk sesi yang mulai setelah mood diisi; pertahankan opsi mengisi ulang
  ("Kondisiku berubah").
- Agenda/acara sekali jadi sudah berfungsi (AgendaModal); perjelas, jangan hapus.
- Jangan ubah kontrak API di `src/lib/api/`; ini pekerjaan tampilan. Kalau sebuah usulan
  butuh endpoint baru, catat dan tanyakan, jangan dibuat-buat.

Bahasa antarmuka: Bahasa Indonesia yang singkat dan natural, bukan terjemahan kaku.
```

---

## 7. Checklist selesai (untuk review berikutnya)

- [ ] Font dimuat lewat `next/font`, dipakai konsisten di semua halaman
- [ ] Warna memakai token; tidak ada hex hardcoded di komponen
- [ ] Hanya tiga varian radius
- [ ] Tidak ada eyebrow label, breadcrumb redundan, atau tagline generik
- [ ] Tidak ada tombol, input, atau ikon yang mati
- [ ] Avatar membuka menu; lonceng membuka daftar notifikasi
- [ ] Beranda punya satu fokus utama; goal terlihat jelas dengan progres
- [ ] Satu sesi tampil satu kali per layar
- [ ] Mood jadi check-in di Beranda; daftar "Hari ini" sudah diurutkan sesuai mood
- [ ] Wizard 3 langkah; waktu per hari jadi input utama; kegiatan rutin tidak diisi ulang
- [ ] Status di Tugas sinkron dengan sesi
- [ ] Pengaturan berisi pengaturan sungguhan (kegiatan rutin), bukan tautan
- [ ] Gambar login muncul di build Docker

Terima kasih! Kalau ada usulan di atas yang kurang pas atau ternyata sulit diimplementasi, diskusikan saja. Ini titik awal, bukan daftar yang tidak bisa diubah.
