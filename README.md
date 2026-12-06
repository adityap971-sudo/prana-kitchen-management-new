# Prana Kitchen Management System

Aplikasi web operasional Prana Kitchen berbasis Vite + Supabase.

## Fitur awal
- Login, daftar akun, reset password, logout
- Dashboard operasional
- Inventory multi-storage: master bahan, saldo per storage, stock in/out, stock card, low-stock alert
- Modul operasional berbasis `public.prana_entries`: supplier, purchasing, recipes & HPP, staff, attendance, checklist, waste, QC, SOP, training, KPI, POS
- Pencarian, tambah, edit, hapus data sesuai hak akses role
- Export laporan JSON dan cetak

## Persiapan
1. Salin `.env.example` menjadi `.env.local`.
2. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Jangan pernah menggunakan `service_role` atau secret key di browser.
4. Jalankan `npm install`, lalu `npm run dev`.

## Deploy Vercel
- Import repository GitHub di Vercel.
- Framework Preset: Vite.
- Build Command: `npm run build`
- Output Directory: `dist`
- Tambahkan environment variables:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_PUBLISHABLE_KEY`
- Deploy.

## Catatan database
Aplikasi ini menggunakan project Supabase yang sudah ada dan tidak menjalankan migrasi otomatis.
Data inventory lama tidak dihapus.
Pastikan redirect URL Supabase Auth mencakup domain Vercel production dan preview.
RLS tetap aktif. Jika suatu operasi ditolak, periksa policy tabel terkait; jangan menonaktifkan RLS sebagai jalan pintas.
