# Dokumentasi Teknis — Ekosistem Jariya di Trubus Iman

Sistem filantropi digital Pondok Pesantren Trubus Iman dibangun di atas **Arsitektur Enam Lapis (Six-Layer Architecture)** untuk menjamin transparansi dana amanah (Waqaf, Infaq, Shodaqoh), kemudahan pembaruan konten oleh pengurus pondok, otomasi kuitansi resmi, serta keandalan produksi.

## Struktur 6 Lapisan

1. **Lapisan 1 — Rules File (`.cursorrules`)**
   - Mengunci TypeScript `strict: true`, aturan autentikasi admin berbasis server (`2011` pada aktivasi awal / `ADMIN_AUTH_TOKEN`), kemampuan edit dinamis seluruh UI melalui `SiteSettings`, dan standar nama kuitansi `JARIYA-TRUBUS-IMAN-[ID].pdf`.
2. **Lapisan 2 — Automated Testing (`vitest.config.ts`, `tests/unit/`, `tests/e2e/`)**
   - `npm test`: Menjalankan Vitest untuk kalkulasi pembagian dana syariah (Waqaf 95%/5%, Infaq 90%/10%, Shodaqoh 92.5%/7.5%) tanpa kehilangan pembulatan dan validasi format kuitansi.
   - `npm run test:e2e`: Menjalankan Playwright E2E dari alur donatur hingga verifikasi admin.
3. **Lapisan 3 — Database (`prisma/schema.prisma` & `supabase/migrations/001_initial_schema.sql`)**
   - Terintegrasi dengan **Supabase PostgreSQL** (`donors`, `transactions`, `super_apps`, `app_versions`, `site_settings`) beserta indeks pada `verification_status`.
   - Saat variabel `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` belum diisi di lingkungan pratinjau, server otomatis menggunakan penyimpanan persisten terstruktur (`data/jariya-db.json`) agar seluruh alur tetap aktif tanpa error.
4. **Lapisan 4 — Environment Variables (`.env.example`)**
   - Mengisolasi `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `ADMIN_AUTH_TOKEN`, `SENTRY_DSN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, dan `PDF_GENERATOR_SERVICE_KEY` di sisi server.
5. **Lapisan 5 — CI/CD Deployment (`.github/workflows/deploy.yml`)**
   - Menjalankan `npm run lint`, `npm test`, `npm run build`, dan Playwright E2E sebelum deployment otomatis ke Vercel atau Railway.
6. **Lapisan 6 — Monitoring & Alerting (`server/monitoring.ts`)**
   - Mengirim laporan error berlevel **Critical** ke Sentry Envelope API dan notifikasi instan setiap donasi masuk atau gangguan kritis ke Telegram pengelola.

## Menghubungkan ke Supabase (`kaizura01@gmail.com`)

1. Buat project baru di [Supabase Dashboard](https://supabase.com/dashboard) menggunakan akun `kaizura01@gmail.com`.
2. Buka **SQL Editor** dan jalankan seluruh isi file `supabase/migrations/001_initial_schema.sql`.
3. Salin kredensial project dari **Project Settings → API & Database** ke Secrets/Environment Variables:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `DATABASE_URL`
4. Atur `ADMIN_AUTH_TOKEN` (opsional, atau klaim sandi `2011` langsung di tab Portal Admin pada aktivasi pertama).
