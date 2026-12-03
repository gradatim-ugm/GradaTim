# GradaTim

**Asisten perencana yang memecah target besar menjadi langkah kecil, lalu menjadwalkannya ke kalendermu.**

[![Backend CI](https://github.com/gradatim-ugm/GradaTim/actions/workflows/backend.yml/badge.svg)](https://github.com/gradatim-ugm/GradaTim/actions/workflows/backend.yml)
[![Frontend CI](https://github.com/gradatim-ugm/GradaTim/actions/workflows/frontend.yml/badge.svg)](https://github.com/gradatim-ugm/GradaTim/actions/workflows/frontend.yml)

Senior Project TI · Departemen Teknologi Elektro dan Teknologi Informasi, Fakultas Teknik,
Universitas Gadjah Mada

**Kelompok Sukses IP nya 4 di semester 5**

| Nama | NIM | Peran |
|---|---|---|
| **Annora Farah Aprilla Setyawan** (ketua) | 24/538937/TK/59766 | Project manager, UI/UX designer, AI engineer |
| **Akio Afifian Ahsan** | 24/542230/TK/60198 | UI/UX designer, software engineer, cloud engineer |
| **Muhammad Affandi Argya Bagaskara** | 24/538984/TK/59778 | Cloud engineer, AI engineer, software engineer |

---

## Daftar isi

1. [Masalah yang kami selesaikan](#masalah-yang-kami-selesaikan)
2. [Cara kerja GradaTim](#cara-kerja-gradatim)
3. [Fitur](#fitur)
4. [Peran kecerdasan buatan](#peran-kecerdasan-buatan)
5. [Data pengguna dan etika riset](#data-pengguna-dan-etika-riset)
6. [Arsitektur dan teknologi](#arsitektur-dan-teknologi)
7. [Kualitas dan pengujian](#kualitas-dan-pengujian)
8. [Menjalankan di komputer sendiri](#menjalankan-di-komputer-sendiri)
9. [Struktur repositori](#struktur-repositori)
10. [Dokumentasi lanjutan](#dokumentasi-lanjutan)

---

## Masalah yang kami selesaikan

Banyak orang punya target jangka panjang, misalnya lulus sertifikasi, menyelesaikan skripsi, atau
belajar bahasa baru, tetapi tidak tahu harus mulai dari mana. Target yang terasa terlalu besar dan
kabur membuat kita menunda, dan setiap penundaan menambah rasa cemas. Steel (2007) menggambarkan
siklus ini: gagal bergerak menuju target menurunkan motivasi, lalu memicu frustrasi dan keraguan diri.
Murthy (2023) mencatat bahwa penundaan paling sering terjadi ketika tugas terasa terlalu besar dan
tidak punya titik awal yang jelas.

Aplikasi to-do list dan kalender biasa tidak membantu di titik ini. Keduanya baru berguna setelah
kita tahu langkah apa yang harus dikerjakan, padahal justru di situ masalahnya.

**GradaTim mengambil alih bagian yang paling berat:** memecah target besar menjadi rencana bulanan,
mingguan, dan task kecil, lalu menaruh task itu di jam kosong pengguna. Pengguna tinggal mengerjakan
apa yang ada di jadwal hari ini.

## Cara kerja GradaTim

### Menyusun rencana (sekali per goal)

Pengguna dipandu wizard lima langkah:

| Langkah | Yang dilakukan pengguna | Yang dilakukan GradaTim |
|---|---|---|
| 1. **Apa goal-mu?** | Menulis target, deskripsi, dan deadline | — |
| 2. **Kegiatan rutin** | Mengisi jadwal tetap: kuliah, kerja, olahraga | Menandai jam-jam itu sebagai tidak tersedia |
| 3. **Susun rencana dengan AI** | Menunggu sebentar | AI memecah goal menjadi target bulanan dan mingguan, lalu merinci task minggu ini |
| 4. **Tinjau rencana** | Memeriksa hasilnya | Menampilkan pohon rencana beserta tingkat effort dan impact tiap task |
| 5. **Jadwalkan minggu ini** | Menekan satu tombol | Menempatkan task di slot kosong kalender, tanpa bentrok dengan kegiatan rutin dan agenda |

### Menjalankan rencana (setiap hari)

```mermaid
flowchart LR
    A["Isi kuesioner mood (5 pertanyaan)"] --> B["Lihat task hari ini"]
    B --> C["Kerjakan sesi sesuai jadwal"]
    C --> D["Tandai: Selesai / Tidak dikerjakan"]
    D --> E["Sesi terlewat dijadwalkan ulang otomatis"]
    E --> F["Minggu berikutnya: AI merinci task baru sesuai progres"]
    F --> B
```

- **Mood harian.** Lima pertanyaan singkat tentang fokus, ketenangan, motivasi, kualitas tidur, dan
  kesiapan. Dari jawabannya, GradaTim menyarankan task mana yang dikerjakan hari ini dan mana yang
  sebaiknya ditunda.
- **Rencana mengikuti kenyataan.** Task minggu depan tidak dibuat sekaligus di awal. Setiap minggu AI
  melihat task mana yang benar-benar selesai. Kalau banyak yang tertinggal, task minggu berikutnya
  dibuat lebih sedikit dan lebih ringan.
- **Tidak ada tumpukan yang menakutkan.** Sesi yang terlewat dipindahkan ke slot kosong berikutnya,
  bukan menumpuk sebagai daftar merah.

## Fitur

| Kode | Fitur | Di aplikasi |
|---|---|---|
| FR-1 | Input goal dan deadline | Wizard langkah 1 |
| FR-2 | Dekomposisi goal berbasis AI | Target bulanan → mingguan → task, dirinci per minggu |
| FR-3 | Batasan waktu | Kegiatan rutin mingguan dan agenda sekali-jalan |
| FR-4 | Penjadwalan otomatis | Task ditempatkan di slot kosong dalam jam aktif harian |
| FR-5 | Deteksi bentrok jadwal | Memindah sesi ke jam yang sudah terisi ditolak, beserta penjelasan bentrok dengan apa |
| FR-6 | Kuesioner mood | Lima pertanyaan, sekali sehari |
| FR-7 | Prioritas berbasis mood | Saran "dikerjakan hari ini" dan "disarankan ditunda" |
| FR-8 | Skala prioritas task | Panel "Prioritas Utama": task berdampak tinggi, diurutkan dari deadline terdekat |
| FR-9 | Effort vs impact | Label tiap task dan grafik distribusinya di halaman Analitik |
| FR-10 | Daftar task harian dan mingguan | Beranda, Kalender, dan halaman Tugas |
| FR-11 | Penjadwalan ulang adaptif | Sesi terlewat dan task yang ditunda dipindah ke slot kosong berikutnya |
| FR-12 | Visualisasi progres | Progres mingguan di Beranda dan halaman Analitik |

Selain itu, ada beberapa fitur pendukung:

- **Pengingat konfirmasi.** Badge di menu Kalender, jumlah sesi di judul tab browser, dan notifikasi
  browser (opsional) mengingatkan pengguna untuk menandai sesi yang sudah lewat.
- **Halaman persetujuan riset.** Ditampilkan sekali setelah mendaftar (lihat
  [Data pengguna dan etika riset](#data-pengguna-dan-etika-riset)).
- **Ramah server gratis.** Server gratis tertidur saat tidak dipakai. Kalau itu terjadi, aplikasi
  menampilkan pesan "server sedang bangun" alih-alih tampak macet.

## Peran kecerdasan buatan

GradaTim memakai tiga komponen AI dengan tugas yang berbeda. Singkatnya: **LLM merencanakan, model mood
menakar kapasitas harian, model personalisasi menyesuaikan dengan kebiasaan pengguna.**

### 1. Perencana berbasis LLM

Model bahasa (Google Gemini) membaca goal pengguna lalu menyusun rencana. Beberapa keputusan desain
yang penting:

- **Tanggal dihitung sistem, bukan AI.** Model bahasa sering salah berhitung tanggal. Kerangka minggu
  dan bulan dihitung program, dan AI hanya mengisi isinya.
- **Output tidak dipercaya mentah-mentah.** Durasi task dibatasi 10–240 menit, urutan task dirapikan,
  dan ketergantungan antar-task yang mustahil (melingkar atau menunjuk task yang tidak ada) dibuang.
- **Tahan gangguan.** Kalau layanan AI sedang sibuk, permintaan diulang otomatis. Kalau tetap gagal,
  tidak ada rencana setengah jadi yang tersimpan.
- **Tidak terikat satu penyedia.** Penyedia atau model AI bisa diganti lewat konfigurasi tanpa
  mengubah kode.

Perencana ini sudah divalidasi dengan 17 kasus uji (goal biasa, deadline dekat, goal samar, waktu luang
sangat sempit, progres tertinggal, dan lain-lain). Semua keluaran mentah yang berhasil dari Gemini
mematuhi aturan rencana (24 dari 24 panggilan), dan dua penilai manusia memberi rata-rata **4,18 dari 5**
untuk relevansi, kejelasan langkah, kewajaran, dan urutan task (`backend/scripts/validasi_planner.py`).

### 2. Model mood

Dari lima jawaban kuesioner, model mood menentukan kapasitas hari itu: **rendah, sedang, atau tinggi**
(maksimal 2, 4, atau 6 task). Kapasitas ini membatasi berapa banyak task yang disarankan dikerjakan hari ini.

Model yang dipakai saat ini adalah *baseline* (random forest) yang dilatih dari data sintetis. Survei mood
dan jumlah task yang benar-benar selesai sedang dikumpulkan dari responden nyata. Skrip
`backend/ai_model/latih_mood_survei.py` akan melatih ulang dari data itu, dan model baru hanya dipakai
kalau terbukti lebih baik dari aturan skor sederhana.

### 3. Model personalisasi

LLM tahu cara memecah target, tetapi tidak tahu kebiasaan masing-masing orang. Ada yang produktif
pagi hari, ada yang baru bisa fokus malam hari. Model personalisasi kami belajar dari data penggunaan
GradaTim sendiri untuk memperkirakan **seberapa besar peluang sebuah sesi benar-benar dikerjakan**,
berdasarkan jam, hari, beratnya task, dan kondisi mood hari itu.

Model ini dipakai di dua tempat: memilih slot jadwal yang paling mungkin dikerjakan (varian A, tanpa
mood), dan mengurutkan saran task harian (varian B, dengan mood).

**Status saat ini:** model yang berjalan adalah *baseline* yang dilatih dari data sintetis, agar seluruh
alur bisa dicoba sejak awal. Aplikasi sudah merekam data penggunaan (konfirmasi setiap sesi: dikerjakan
atau tidak) untuk melatih ulang model dari data pengguna sungguhan.

Kami juga menetapkan aturan evaluasi sejak awal. Data latih dan uji dipisah menurut waktu, bukan
acak. Model hasil latih ulang hanya menggantikan baseline kalau mengalahkan dua pembanding sederhana
(rata-rata tiap pengguna dan aturan heuristik). Kalau tidak, hasil itu tetap kami laporkan apa adanya.
Rinciannya ada di [docs/AI.md](docs/AI.md).

## Data pengguna dan etika riset

Model personalisasi akan dilatih ulang dari data peserta uji coba, jadi kami memperlakukan data itu dengan hati-hati:

- **Persetujuan eksplisit.** Setelah mendaftar, pengguna membaca penjelasan pemakaian data dan harus
  menyetujuinya sebelum memakai aplikasi. Waktu persetujuan dicatat di server. Data pengguna yang
  belum setuju tidak ikut diekspor ke dataset.
- **Identitas disamarkan.** Dataset hanya berisi kode peserta (`u01`, `u02`, …). Nama, email, serta
  judul goal dan task tidak ikut diekspor.
- **Terbuka soal eksperimen.** Agar model belajar dari berbagai jam, sebagian kecil sesi ditempatkan di
  slot acak yang masih valid. Hal ini disampaikan kepada peserta di halaman persetujuan.
- **Label yang jujur.** Sesi hanya dianggap "dikerjakan" atau "tidak dikerjakan" kalau pengguna sendiri
  yang mengonfirmasinya dalam 48 jam. Sesi tanpa konfirmasi dibuang dari data latih, bukan dianggap gagal.

## Arsitektur dan teknologi

```mermaid
flowchart LR
    U["Browser pengguna"] --> FE["Frontend<br/>Next.js"]
    U --> BE["Backend API<br/>FastAPI"]
    BE --> DB[("PostgreSQL")]
    BE --> LLM["Google Gemini<br/>(perencana)"]
    BE --> MM["Model mood"]
    BE --> M["Model personalisasi"]
```

| Bagian | Teknologi |
|---|---|
| Frontend | Next.js 16, React 19, Tailwind CSS 4, TanStack Query |
| Backend | Python 3.11, FastAPI, SQLAlchemy, Alembic (migrasi database), Pydantic |
| Database | PostgreSQL |
| AI | Google Gemini lewat API yang kompatibel dengan OpenAI; scikit-learn: random forest (mood), logistic regression dan gradient boosting (personalisasi) |
| Deploy uji coba | Vercel (frontend), Render (backend), Neon (database) |
| Deploy presentasi | VM Azure: Docker Compose dengan Caddy sebagai reverse proxy (HTTPS otomatis) |

Seluruh waktu disimpan dalam WIB, dan tampilan selalu memakai zona Asia/Jakarta, apa pun zona waktu
komputer pengguna.

## Kualitas dan pengujian

- **Sekitar 500 tes otomatis** untuk backend: autentikasi, penjadwal, deteksi bentrok, rekomendasi
  mood, ekspor dataset, dan lain-lain. Semua tes memakai AI tiruan, sehingga tidak bergantung pada kuota
  atau koneksi internet.
- **Continuous integration** di GitHub Actions untuk setiap pull request:
  - Backend: tes dijalankan, lalu migrasi database diuji naik-turun di PostgreSQL sungguhan dan
    dicocokkan dengan model data.
  - Frontend: lint dan build produksi.
- **Alur kerja Git:** setiap anggota bekerja di branch sendiri dan menggabungkan lewat pull request
  ke `main`. Deploy ke server uji coba berjalan otomatis setelah merge.

## Menjalankan di komputer sendiri

Cara paling cepat memakai Docker. Satu perintah menyalakan database, backend, frontend, dan reverse proxy.

**Kebutuhan:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) dan API key Gemini
gratis dari <https://aistudio.google.com/apikey> (dibutuhkan untuk fitur penyusunan rencana).

```bash
git clone https://github.com/gradatim-ugm/GradaTim.git
cd GradaTim
cp deploy/.env.prod.example deploy/.env.prod
```

Buka `deploy/.env.prod`, lalu isi minimal:

```
DOMAIN=:80
HTTP_PORT=8088
POSTGRES_PASSWORD=passwordbebas123
JWT_SECRET_KEY=teks-acak-yang-panjang
LLM_API_KEY=<API key Gemini>
```

Jalankan:

```bash
docker compose -f docker-compose.prod.yml --env-file deploy/.env.prod up -d --build
```

Build pertama memakan waktu beberapa menit. Setelah itu buka:

- Aplikasi: <http://localhost:8088>
- Dokumentasi API (Swagger): <http://localhost:8088/docs>

Untuk berhenti: `docker compose -f docker-compose.prod.yml --env-file deploy/.env.prod down`

Untuk pengembangan (hot reload frontend dan backend), lihat panduan di
[docs/PROJECT_SPECIFICATIONS.md](docs/PROJECT_SPECIFICATIONS.md) §8.

## Struktur repositori

```
GradaTim/
├── frontend/              Aplikasi web (Next.js)
│   └── src/app/           Halaman: beranda, perencanaan, kalender, tugas, mood, analitik, ...
├── backend/               API (FastAPI)
│   ├── app/api/           Endpoint
│   ├── app/services/      Logika utama: penjadwal, perencana AI, mood, dataset
│   ├── ai_model/          Model mood dan pipeline model personalisasi
│   ├── alembic/           Migrasi database
│   └── tests/             Tes otomatis
├── deploy/                Konfigurasi deploy VM (Caddy, contoh env, skrip salin data)
├── docs/                  Dokumentasi proyek
├── docker-compose.yml       Database + backend untuk pengembangan lokal
└── docker-compose.prod.yml  Seluruh aplikasi dalam container (VM / mencoba lokal)
```

## Dokumentasi lanjutan

| Dokumen | Isi |
|---|---|
| [Spesifikasi proyek](docs/PROJECT_SPECIFICATIONS.md) | Kebutuhan fungsional, pembagian peran, panduan setup |
| [Komponen AI](docs/AI.md) | Rancangan perencana LLM dan model personalisasi, termasuk evaluasinya |
| [Keputusan desain penjadwalan](docs/KEPUTUSAN_DESAIN_PENJADWALAN.md) | Alasan di balik aturan penjadwal |
| [ERD](docs/ERD_v2.md) | Struktur database |
| [Kamus data dataset](docs/KAMUS_DATA_DATASET.md) | Arti setiap kolom dataset model personalisasi |
| [Panduan deploy](docs/PANDUAN_DEPLOY.md) | Deploy ke Vercel, Render, Neon, dan VM |
| [Latar belakang dan analisis kompetitor](docs/index.md) | Latar belakang masalah, solusi, dan perbandingan dengan produk serupa |
