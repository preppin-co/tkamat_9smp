# Platform Coaching TKA Matematika SMP 15 Minggu (`tkamat_9smp`)

Aplikasi web terpadu **React + Vite + TypeScript + Tailwind CSS + KaTeX + Recharts** yang menggabungkan:
- **Portal Tutor (`/tutor/*`)**: Dashboard perbandingan 2 siswa, Jadwal & Absensi 15 minggu dengan *Conflict Detector*, Workspace RPP Split-Screen (Fase 1 Konsep 25 menit & Fase 2 Drilling 0 menit + Timer 75 menit), Manajemen *Carry-Over* (*Dual-Metric Scoring*), dan Laporan PDF Orang Tua berwarna format A4.
- **Portal Web Master Siswa (`/student/*`)**: Login PIN 4 digit, Gamified HUD (Streak, Poin, Level Adaptif Mingguan L1–L3), Mini Activity Grid 60 Misi (36 jam per misi), Mission Arena adaptif dengan KaTeX untuk 3 format resmi TKA (`PG`, `PGK MCMA`, `PGK Kategori`), *Server-Authoritative Autosave & Anti-Replay*, serta *Browser Proctoring*.

## Keamanan Repositori Publik
Repositori ini hanya berisi kode antarmuka frontend. Seluruh data sensitif (URL Web App Google Apps Script, `API_SECRET_KEY`, bank soal TKA beserta kunci jawaban & pembahasan, serta database siswa) **tidak disimpan di repositori ini** dan disimpan terpisah secara privat di Google Spreadsheet + Google Apps Script serta Environment Variables Vercel.

## Deploy ke Vercel
1. Import repositori `preppin-co/tkamat_9smp` di [Vercel](https://vercel.com).
2. Framework preset: **Vite** (`npm run build`, output directory `dist`).
3. Tambahkan **Environment Variables** berikut pada pengaturan proyek Vercel (Production):
   - `VITE_USE_MOCK_GAS` = `false`
   - `VITE_GAS_WEBAPP_URL` = URL Web App Google Apps Script (`/exec`)
   - `VITE_GAS_API_SECRET` = Kunci yang sama dengan `API_SECRET_KEY` di Tab `1_Config_Rules` Google Sheets
4. Klik **Deploy**. File `vercel.json` sudah disertakan untuk menangani *SPA client-side routing*.
