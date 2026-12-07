# Prana Kitchen Management System V2

Aplikasi operasional Prana Kitchen berbasis Vite dan Supabase.

## Fitur
- Login email/password, reset password, logout
- Dashboard ringkasan operasional
- Modul Inventory, Recipes & HPP, Suppliers, Purchasing
- Staff, Attendance, Daily Checklist, Waste/Spoiled
- Quality Control, SOP, Training, KPI, Sales/POS
- Pencarian, tambah, edit, hapus sesuai izin RLS
- Export CSV
- Responsive untuk desktop dan mobile

## Setup lokal
1. Salin `.env.example` menjadi `.env.local`.
2. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Jalankan `npm install`.
4. Jalankan `npm run dev`.

## Vercel
- Import repository GitHub.
- Framework: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Tambahkan environment variables `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY`.

## Supabase
Menggunakan project existing `Prana Kitchen Standart`.
Tidak ada migration otomatis dan tidak ada tabel yang dihapus.
Frontend hanya menggunakan publishable key. Jangan masukkan `service_role` atau secret key.
Login memakai akun yang dibuat Admin di Supabase Auth. Profil harus tersedia pada `public.profiles`.
Modul operasional menyimpan data pada tabel existing `public.prana_entries` dengan RLS aktif.
