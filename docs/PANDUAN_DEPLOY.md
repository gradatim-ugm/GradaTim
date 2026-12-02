# Panduan Deploy GradaTim (tahap pengumpulan data)

Susunan selama dogfooding / pengumpulan data model personalisasi (sampai presentasi):

| Bagian | Layanan (gratis) | Isi |
|---|---|---|
| Database | **Neon** (Postgres) | semua data user, jadwal, mood → sumber dataset |
| Backend | **Render** (web service) | FastAPI, `render.yaml` di root repo |
| Frontend | **Vercel** | Next.js (`frontend/`) |

Browser memanggil backend Render **langsung** (CORS), bukan lewat proxy Next.js, karena proxy
Vercel punya batas waktu sedangkan decompose/rinci minggu (LLM) bisa lebih dari satu menit.

> Ketentuan free tier tiap layanan bisa berubah — cek lagi saat mendaftar.
> Repo ada di organization GitHub **gradatim-ugm** (Owner: Akio & Argya). Saat Render/Vercel
> meminta akses GitHub, pasang GitHub App-nya di organization `gradatim-ugm` (cukup repo GradaTim).
> Pembagian: Neon + Render dipegang Argya, Vercel dipegang Akio.

Urutan: **Neon → Render → Vercel → isi CORS → pinger → uji**.

---

## 1. Database — Neon

1. Daftar di <https://neon.tech> → **Create project**.
   - Region: **AWS Asia Pacific (Singapore)** (dekat dengan Render Singapore).
   - Postgres version: default (16/17 sama-sama aman).
2. Di **Connection details**, salin connection string (mode *pooled* boleh, *direct* juga boleh):
   ```
   postgresql://<user>:<password>@<host>.neon.tech/<db>?sslmode=require&channel_binding=require
   ```
   Tempel apa adanya ke `DATABASE_URL` — backend otomatis memakai driver psycopg 3
   (`postgresql+psycopg://`), tidak perlu diubah manual.
3. Tabel tidak perlu dibuat manual: backend menjalankan `alembic upgrade head` setiap start.

Catatan: database Neon free "tidur" setelah beberapa menit tanpa query; query pertama sesudahnya
sedikit lebih lambat (di bawah satu detik), tidak masalah.

## 2. Backend — Render

1. Daftar di <https://render.com> (login pakai GitHub).
2. **New → Blueprint** → pilih repo `gradatim-ugm/GradaTim`. Render membaca `render.yaml` dan membuat
   service **gradatim-api** (free, Singapore, auto-deploy dari `main`).
3. Isi env yang diminta (yang lain sudah terisi dari `render.yaml`):

   | Key | Nilai |
   |---|---|
   | `DATABASE_URL` | connection string Neon dari langkah 1 |
   | `LLM_API_KEY` | API key Gemini (<https://aistudio.google.com/apikey>) |
   | `CORS_ORIGINS` | kosongkan dulu, diisi di langkah 4 |

   Sudah otomatis: `JWT_SECRET_KEY`/`SECRET_KEY` (acak), `ACCESS_TOKEN_EXPIRE_MINUTES=10080`
   (login berlaku 7 hari), `EKSPLORASI_RASIO=0.2`, `PYTHON_VERSION=3.11.9`, model LLM.
4. Tunggu build selesai. Cek:
   - `https://gradatim-api.onrender.com/health` → `{"status":"ok"}`
   - `https://gradatim-api.onrender.com/docs` → Swagger
   (nama domain sesuai yang diberikan Render; bisa berbeda bila nama service sudah dipakai.)
5. Log migrasi terlihat di tab **Logs** (`Running upgrade ... -> d4b2e5f6a7c8`).

## 3. Frontend — Vercel

1. Daftar di <https://vercel.com> (login pakai GitHub) → **Add New → Project** → import repo.
2. **Root Directory: `frontend`**. Framework terdeteksi otomatis (Next.js).
3. Environment Variables:

   | Key | Nilai |
   |---|---|
   | `NEXT_PUBLIC_API_BASE_URL` | `https://gradatim-api.onrender.com/api/v1` |

   `BACKEND_URL` tidak perlu (hanya untuk proxy dev). Nilai `NEXT_PUBLIC_*` dibekukan saat build:
   kalau diganti, lakukan **Redeploy**.
4. Deploy → catat domainnya, mis. `https://gradatim.vercel.app`.

## 4. Sambungkan CORS

Di Render → service **gradatim-api** → **Environment** → isi:

```
CORS_ORIGINS=https://gradatim.vercel.app
```

Tanpa garis miring di akhir. Lebih dari satu origin dipisah koma (mis. tambah
`http://localhost:3000` untuk mencoba frontend lokal ke backend produksi). Simpan → Render
me-restart service.

## 5. Pinger supaya backend tidak tidur

Render free menidurkan service setelah ~15 menit tanpa request; request pertama sesudahnya
menunggu ±30–60 detik. Bagi peserta ini menyebalkan dan bisa menurunkan tingkat konfirmasi sesi
(= data model jelek). Solusi:

1. Daftar di <https://cron-job.org> (gratis).
2. Buat cron job: URL `https://gradatim-api.onrender.com/health`, setiap **10 menit**.

`/health` sengaja tidak menyentuh database, jadi ping tidak menghabiskan kuota Neon.
Kuota jam instance free Render per workspace kira-kira cukup untuk **satu** service menyala
24/7 — jangan menyalakan service free lain di workspace yang sama.

## 6. Uji alur

Buka domain Vercel, lalu: register → buat goal (wizard planning) → decompose → rinci minggu →
jadwalkan → lihat kalender → (setelah sesi mulai) konfirmasi selesai/tidak dikerjakan → isi mood.

Jika ada error:

| Gejala | Penyebab umum |
|---|---|
| Console browser: *blocked by CORS policy* | `CORS_ORIGINS` belum diisi / salah ketik / ada `/` di akhir |
| Request ke `/api/v1/...` di domain Vercel (404) | `NEXT_PUBLIC_API_BASE_URL` belum diisi saat build → isi lalu Redeploy |
| Render log: `password authentication failed` | `DATABASE_URL` salah salin |
| Decompose gagal 502/503 | `LLM_API_KEY` kosong/salah atau kuota Gemini habis |
| Muncul banner "Server sedang bangun..." / login lama sekali-sekali | backend sedang bangun dari tidur → cek pinger |

---

## Operasional selama pengumpulan data

**Ekspor dataset** (dari laptop, langsung ke Neon):

```powershell
cd backend
$env:DATABASE_URL = "<connection string Neon>"
.\venv\Scripts\python.exe scripts\ekspor_dataset.py
```

Lihat ringkasannya tiap minggu, terutama **tingkat konfirmasi**. CSV berisi data pengguna:
jangan di-commit (sudah di `.gitignore`) dan jangan dibagikan di luar tim.

**Backup mingguan** (butuh `pg_dump` versi ≥ versi Postgres Neon, ikut terpasang dengan
PostgreSQL di laptop):

```powershell
pg_dump "<connection string Neon>" -Fc -f backup_gradatim_YYYYMMDD.dump
```

**Deploy ulang**: setiap merge ke `main` otomatis dideploy oleh Render (backend) dan Vercel
(frontend). Migrasi Alembic baru ikut jalan saat backend start.

---

## Pindah / salin ke VM Azure DTETI (presentasi)

VM DTETI hanya boleh menyala sejak H-1 presentasi dan dimatikan asisten setelah penilaian, jadi
Neon + Render + Vercel tetap menjadi server utama pengumpulan data; VM berisi **salinan** untuk
penilaian. Garis besarnya (detail & file docker compose produksi disiapkan terpisah):

1. VM `reguler-kelompok-<n>` / `iup-kelompok-<n>`: Standard_B2ls_v2, Ubuntu Server LTS,
   disk Standard SSD ≤ 32 GiB, satu public IP, NSG buka port 80/443 (+22 untuk SSH).
2. Install Docker, `git clone` repo, isi `.env` (boleh pakai `JWT_SECRET_KEY` yang sama dengan
   Render supaya token login lama tetap berlaku).
3. `docker compose up -d` (db + backend + frontend + reverse proxy).
4. Salin data: `pg_dump` dari Neon → `pg_restore` ke Postgres di VM.
5. Frontend di VM memakai satu domain dengan backend (reverse proxy), jadi CORS tidak diperlukan
   di sana.
