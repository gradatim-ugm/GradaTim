#!/usr/bin/env bash
# Salin seluruh data Neon → Postgres di VM (docker-compose.prod.yml). Dijalankan di VM, dari root repo:
#
#   NEON_URL='postgresql://...neon.tech/neondb?sslmode=require&channel_binding=require' deploy/salin_data.sh
#
# PERINGATAN: isi database di VM DITIMPA dengan isi Neon. Neon sendiri hanya dibaca.
# Dump disimpan juga di deploy/neon_<waktu>.dump (data pengguna: jangan di-commit / dibagikan).
set -euo pipefail

: "${NEON_URL:?Isi NEON_URL dengan connection string Neon (lihat docs/PANDUAN_DEPLOY.md)}"
cd "$(dirname "$0")/.."

DC=(docker compose -f docker-compose.prod.yml --env-file deploy/.env.prod)
DUMP="deploy/neon_$(date +%Y%m%d_%H%M%S).dump"

echo "1/4 Dump Neon → $DUMP"
# pg_dump 17 dari image resmi: bisa membaca Neon versi 16 maupun 17.
docker run --rm postgres:17-alpine pg_dump --format=custom --no-owner --no-acl "$NEON_URL" > "$DUMP"
echo "    ukuran: $(du -h "$DUMP" | cut -f1)"

echo "2/4 Hentikan backend (agar tidak ada yang menulis saat restore)"
"${DC[@]}" stop backend

echo "3/4 Restore ke database VM (tabel lama dihapus lalu dibuat ulang)"
# Objek khusus Neon (mis. extension/role) bisa memunculkan peringatan; data tabel aplikasi tetap masuk.
if ! "${DC[@]}" exec -T db sh -c \
  'pg_restore --clean --if-exists --no-owner --no-acl -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "$DUMP"; then
  echo "    pg_restore selesai dengan peringatan (lihat di atas) — cek jumlah baris di langkah 4."
fi

echo "4/4 Nyalakan backend (migrasi Alembic berjalan otomatis) dan cek isi"
"${DC[@]}" start backend
"${DC[@]}" exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "
  SELECT (SELECT count(*) FROM \"user\") AS user,
         (SELECT count(*) FROM goal) AS goal,
         (SELECT count(*) FROM task) AS task,
         (SELECT count(*) FROM jadwal_task) AS jadwal_task,
         (SELECT version_num FROM alembic_version) AS revisi_alembic;"'
echo "Selesai. Bandingkan jumlah di atas dengan Neon."
