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
penilaian.

```
Internet ──80/443──► Caddy ──/api/*, /health, /docs──► backend (FastAPI) ──► db (Postgres 17)
                          └──────── selain itu ──────► frontend (Next.js standalone)
```

| File | Isi |
|---|---|
| `docker-compose.prod.yml` | db, backend, frontend, caddy. Hanya Caddy yang membuka port ke luar |
| `deploy/Caddyfile` | routing satu domain + HTTPS otomatis |
| `deploy/.env.prod.example` | contoh isi rahasia → salin ke `deploy/.env.prod` (di-gitignore) |
| `deploy/salin_data.sh` | dump Neon → restore ke db VM |
| `frontend/Dockerfile` | build Next.js standalone (Vercel tidak memakainya) |

Frontend dan backend satu domain, jadi CORS tidak diperlukan; `NEXT_PUBLIC_API_BASE_URL=/api/v1`
dibekukan saat build image. Backend menjalankan `alembic upgrade head` setiap start, sama seperti Render.

### 0. Latihan di laptop dulu (wajib, sebelum H-1)

VM baru ada di H-1, jadi jangan debugging di sana. Dengan Docker Desktop:

```powershell
copy deploy\.env.prod.example deploy\.env.prod
# isi: DOMAIN=:80, HTTP_PORT=8088, HTTPS_PORT=8443, POSTGRES_PASSWORD, JWT_SECRET_KEY, LLM_API_KEY
docker compose -f docker-compose.prod.yml --env-file deploy/.env.prod up -d --build
```

Buka <http://localhost:8088> (daftar → persetujuan → dashboard), <http://localhost:8088/docs>.
Selesai: `docker compose -f docker-compose.prod.yml --env-file deploy/.env.prod down -v`.

### 1. Siapkan VM

1. VM `reguler-kelompok-<n>` / `iup-kelompok-<n>`: Standard_B2ls_v2, Ubuntu Server LTS,
   disk Standard SSD ≤ 32 GiB, satu public IP.
   SSH key: di langganan DTETI-LabIT opsi "Generate new key pair" gagal ("Error downloading private
   key"), dan VM tidak ikut dibuat. Buat key di laptop (`ssh-keygen -t rsa -b 4096 -f ~/.ssh/<nama>`),
   lalu pilih **Use existing public key** dan tempel isi file `.pub`. Private key jangan di-commit.
   Pakai VNet baru per kelompok (resource group bisa dipakai bersama beberapa kelompok).
2. NSG: buka port **80** dan **443** (TCP; 443/UDP opsional untuk HTTP/3) + **22** untuk SSH.
   Port 80 wajib terbuka walau situs memakai HTTPS: Let's Encrypt memverifikasi lewat port 80.
3. SSH ke VM, pasang Docker:
   ```bash
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker $USER   # lalu logout-login SSH
   ```

### 2. Clone dan isi rahasia

```bash
git clone https://github.com/gradatim-ugm/GradaTim.git && cd GradaTim
cp deploy/.env.prod.example deploy/.env.prod
nano deploy/.env.prod
```

- `DOMAIN=<ip-publik>.sslip.io` (mis. `20.1.2.3.sslip.io`). sslip.io memetakan nama itu ke IP
  tersebut tanpa perlu membeli domain, dan Caddy mengurus sertifikat HTTPS-nya sendiri.
- `POSTGRES_PASSWORD`: `openssl rand -hex 24` (huruf/angka saja, karena dipakai di URL koneksi).
- `JWT_SECRET_KEY`: salin dari Render (Environment) agar token login peserta tetap berlaku.
- `LLM_API_KEY`: sama dengan Render.

### 3. Jalankan

```bash
docker compose -f docker-compose.prod.yml --env-file deploy/.env.prod up -d --build
docker compose -f docker-compose.prod.yml --env-file deploy/.env.prod ps     # semua Up, backend (healthy)
```

Build pertama ±5–10 menit (RAM 4 GB cukup). Cek `https://<DOMAIN>/health` → `{"status":"ok"}`.
Sertifikat HTTPS biasanya terbit dalam satu menit; bila gagal, lihat `... logs caddy`
(penyebab umum: port 80 belum dibuka di NSG).

#### Bila build gagal: `pip install` timeout ke pypi.org (masalah MTU Azure)

Gejala: build backend berhenti di `pip install -r requirements.txt` dengan `ReadTimeoutError ... pypi.org`
atau `The handshake operation timed out`, padahal `curl https://pypi.org` dari host VM lancar.
Panggilan backend ke API LLM dari dalam container juga akan timeout dengan penyebab yang sama.

Penyebab: paket TLS berukuran besar hilang di jaringan Azure (*PMTU blackhole*). ClientHello TLS dari
Python/OpenSSL baru lebih besar daripada milik `curl` di host, jadi hanya container yang terkena.
Ditemukan saat deploy VM presentasi, 3 Des 2026 (Central India, Ubuntu 24.04, accelerated networking).

Cek cepat (mencetak `ok` bila sehat):
```bash
sudo docker run --rm python:3.11-slim python -c "import urllib.request;urllib.request.urlopen('https://pypi.org/simple/fastapi/',timeout=20);print('ok')"
```

Perbaikan (sekali per VM, permanen setelah reboot):
```bash
# 1. MTU kartu jaringan host 1400
sudo ip link set dev eth0 mtu 1400
printf "network:\n  version: 2\n  ethernets:\n    eth0:\n      mtu: 1400\n" | sudo tee /etc/netplan/99-mtu.yaml >/dev/null
sudo chmod 600 /etc/netplan/99-mtu.yaml

# 2. MSS clamping untuk semua jaringan Docker (bridge bawaan + jaringan compose)
sudo tee /etc/systemd/system/mss-clamp.service >/dev/null <<'EOF'
[Unit]
Description=TCP MSS clamping untuk container Docker (masalah MTU jaringan Azure)
After=network-online.target docker.service
Wants=network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/bin/sh -c "iptables -t mangle -C FORWARD -p tcp --tcp-flags SYN,RST SYN -j TCPMSS --clamp-mss-to-pmtu 2>/dev/null || iptables -t mangle -A FORWARD -p tcp --tcp-flags SYN,RST SYN -j TCPMSS --clamp-mss-to-pmtu"

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload && sudo systemctl enable --now mss-clamp.service
```

Jalankan lagi cek cepat (harus `ok`), lalu ulangi `docker compose ... up -d --build`. Langkah 1 saja
tidak cukup: jaringan Docker tetap memakai MTU 1500, sehingga langkah 2 juga wajib.

### 4. Salin data dari Neon

```bash
NEON_URL='postgresql://...neon.tech/neondb?sslmode=require&channel_binding=require' deploy/salin_data.sh
```

Isi database VM **ditimpa** dengan isi Neon (Neon hanya dibaca). Skrip menyimpan dump di
`deploy/neon_<waktu>.dump` (di-gitignore; berisi data pengguna), menghentikan backend selama restore,
lalu mencetak jumlah user/goal/task/sesi dan revisi Alembic untuk dibandingkan dengan Neon.
Jalankan lagi kapan saja untuk menyegarkan salinan (mis. pagi hari presentasi).

### 5. Update kode di VM

```bash
git pull
docker compose -f docker-compose.prod.yml --env-file deploy/.env.prod up -d --build
```

Data tetap aman di volume `pgdata`. Jangan memakai `down -v` di VM: itu menghapus database dan
sertifikat HTTPS (`caddy_data`; Let's Encrypt membatasi penerbitan ulang).
