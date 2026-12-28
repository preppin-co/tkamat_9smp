# Platform Coaching TKA Matematika SMP 15 Minggu (`tkamat_9smp`)

Aplikasi web terpadu **React + Vite + TypeScript + Tailwind CSS + KaTeX + Recharts** yang menggabungkan:
- **Portal Tutor (`/#/tutor`)**: Dashboard perbandingan 2 siswa, Jadwal & Absensi 15 minggu dengan *Conflict Detector*, Workspace RPP Split-Screen (Fase 1 Konsep 25 menit & Fase 2 Drilling 0 menit + Timer 75 menit), Manajemen *Carry-Over* (*Dual-Metric Scoring*), dan Laporan PDF Orang Tua berwarna format A4.
- **Portal Web Master Siswa (`/#/student/login`)**: Login PIN 4 digit, Gamified HUD (Streak, Poin, Level Adaptif Mingguan L1–L3), Mini Activity Grid 60 Misi (36 jam per misi), Mission Arena adaptif dengan KaTeX untuk 3 format resmi TKA (`PG`, `PGK MCMA`, `PGK Kategori`), *Server-Authoritative Autosave & Anti-Replay*, serta *Browser Proctoring*.

## Keamanan Repositori Publik
Repositori ini hanya berisi kode antarmuka frontend. Seluruh data sensitif (URL Web App Google Apps Script, `API_SECRET_KEY`, bank soal TKA beserta kunci jawaban & pembahasan, serta database siswa) **tidak disimpan di repositori ini** dan disimpan terpisah secara privat di Google Spreadsheet + Google Apps Script serta **GitHub Repository Secrets**.

## Deploy Otomatis ke GitHub Pages (Pure GitHub)
Website ini dibangun dan ditayangkan otomatis ke `https://preppin-co.github.io/tkamat_9smp/` melalui workflow `.github/workflows/deploy-pages.yml`:
1. Pastikan **Settings → Secrets and variables → Actions** berisi 2 *Repository Secrets*:
   - `VITE_GAS_WEBAPP_URL` — URL Web App Google Apps Script (`/exec`)
   - `VITE_GAS_API_SECRET` — Kunci yang sama dengan `API_SECRET_KEY` di Tab `1_Config_Rules` Google Sheets
2. Pastikan **Settings → Pages → Source** diatur ke **`GitHub Actions`**.
3. Setiap push ke branch `main` (atau klik **Actions → Deploy to GitHub Pages → Run workflow**) otomatis mem-build dan menayangkan website terbaru.
