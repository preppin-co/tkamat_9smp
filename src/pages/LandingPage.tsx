import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Flame,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Timer,
  Users,
} from 'lucide-react';
import { MathRenderer } from '@/components/common/MathRenderer';
import { ModeBadge } from '@/components/common/ModeBadge';
import { RPP_WEEK_TEMPLATES } from '@/data/rppSeed';
import { QUESTION_BANK_STATS } from '@/data/questionBankSeed';
import { getGasRuntimeConfig } from '@/services/gasApi';
import { loadMockSheetsDb } from '@/services/mockSheetsDb';

export const LandingPage: React.FC = () => {
  const runtime = getGasRuntimeConfig();
  const isMock = runtime.useMockGas;
  const mockDb = loadMockSheetsDb();
  const students = mockDb['2_Students'];
  const fase1Count = RPP_WEEK_TEMPLATES.filter((w) => w.phase === 'FASE_1_KONSEP').length;
  const fase2Count = RPP_WEEK_TEMPLATES.filter((w) => w.phase === 'FASE_2_DRILLING').length;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100 text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-navy text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold tracking-tight text-brand-navy sm:text-base">
                TKA Matematika SMP 15W
              </p>
              <p className="text-xs text-slate-500">
                Coaching Tracker, Absensi, PDF Orang Tua &amp; Web Master Adaptif
              </p>
            </div>
          </div>

          <ModeBadge />
        </div>
      </header>

      {/* Hero Section */}
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" />
            Kurikulum Intensif 15 Minggu · Kisi-Kisi TKA Kemendikdasmen
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Satu Ekosistem Terpadu untuk{' '}
            <span className="text-brand-navy">Tutor Privat</span> &amp;{' '}
            <span className="text-indigo-600">Siswa Mandiri</span>
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
            Pilih portal di bawah untuk mengelola RPP 15 minggu, absensi 2 siswa, utang soal{' '}
            <em>carry-over</em>, serta laporan PDF berwarna — atau masuk sebagai siswa untuk
            mengerjakan 60 misi adaptif 36 jam dengan pembahasan LaTeX instan dan autosave
            anti-curang.
          </p>
        </div>

        {/* Portal Selection Cards */}
        <section className="mt-10 grid gap-6 md:grid-cols-2">
          {/* Card 1: Portal Tutor */}
          <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-navy/40 hover:shadow-lg sm:p-8">
            <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-brand-navy via-indigo-600 to-teal-600" />
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-navy/10 px-3 py-1 text-xs font-bold text-brand-navy">
                  <BookOpenCheck className="h-4 w-4" />
                  PORTAL TUTOR
                </span>
                <span className="text-xs font-medium text-slate-400">/tutor/*</span>
              </div>

              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900">
                Portal Tutor (Tracker &amp; PDF Report)
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Workspace split-screen RPP Minggu 1–15, kalender &amp; absensi 2 siswa dengan
                deteksi bentrok, mesin <em>carry-over</em> Dual-Metric, serta generator Laporan
                Orang Tua PDF berwarna lintas minggu.
              </p>

              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <span>
                    Split-screen RPP Fase 1 ({fase1Count} mgg konsep) &amp; Fase 2 ({fase2Count}{' '}
                    mgg pure drilling 75&apos;)
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                  <span>
                    Kalender gabungan 2 siswa (Indigo &amp; Teal), 6 status absensi, &amp; sesi
                    susulan
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-brand-navy" />
                  <span>
                    Laporan PDF A4 berwarna menggabungkan akademik, absensi, &amp; capaian Web
                    Master
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-7 pt-5 border-t border-slate-100">
              <Link
                to="/tutor"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-navy px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-navyDark"
              >
                Masuk Portal Tutor (Tracker &amp; PDF Report)
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          {/* Card 2: Portal Siswa */}
          <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-lg sm:p-8">
            <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-600 via-cyan-500 to-emerald-500" />
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                  <Flame className="h-4 w-4 text-amber-500" />
                  PORTAL SISWA
                </span>
                <span className="text-xs font-medium text-slate-400">/student/*</span>
              </div>

              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900">
                Portal Siswa (Web Master Misi TKA)
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Arena latihan mandiri 60 misi adaptif (4 misi &times; 36 jam/minggu) dengan
                pembahasan LaTeX seketika setelah mengunci jawaban, timer tersinkron server, dan
                proctoring fokus tab.
              </p>

              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <Timer className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <span>
                    Mini Activity Grid 60 Misi, Pace Bar TKA 150 detik/soal, &amp; sistem Streak +
                    Poin
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    Mesin Adaptif Staircase L1 &harr; L2 &harr; L3 dengan 3 format TKA (PG, MCMA,
                    Kategori)
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600" />
                  <span>
                    Autosave server-authoritative, anti-replay lock, &amp; proteksi anti-curang
                    pembahasan
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-7 pt-5 border-t border-slate-100">
              <Link
                to="/student/login"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700"
              >
                Masuk Portal Siswa (Web Master Misi TKA)
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* System Readiness & KaTeX Verification Strip */}
        <section className="mt-10 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Users className="h-4 w-4 text-indigo-600" />
              Profil Siswa Aktif
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {students.map((stu) => (
                <div
                  key={stu.studentId}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: stu.accentColor }}
                  />
                  <span>{stu.name}</span>
                  {isMock && (
                    <span className="font-mono text-[11px] text-slate-400">
                      PIN {stu.pinCode}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              {isMock ? 'Seed Bank Soal & 8 Tab DB' : 'Database Google Sheets Live'}
            </div>
            {isMock ? (
              <>
                <p className="mt-2.5 text-sm font-bold text-slate-900">
                  {QUESTION_BANK_STATS.total} Soal Terkalibrasi Siap Uji
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Minggu 1: {QUESTION_BANK_STATS.week1Count} soal · Minggu 2:{' '}
                  {QUESTION_BANK_STATS.week2Count} soal · {mockDb['3_Mission_Schedule'].length}{' '}
                  jadwal misi
                </p>
              </>
            ) : (
              <>
                <p className="mt-2.5 text-sm font-bold text-slate-900">
                  Terhubung ke Google Apps Script
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Bank soal, jadwal 60 misi, &amp; kunci jawaban tersimpan aman di 8 tab Spreadsheet
                  server.
                </p>
              </>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Sparkles className="h-4 w-4 text-amber-600" />
              Verifikasi Render KaTeX
            </div>
            <div className="mt-2 text-xs text-slate-700">
              <MathRenderer
                text={
                  'Bentuk sederhana dari $\\dfrac{12}{3 - \\sqrt{3}}$ adalah $6 + 2\\sqrt{3}$ dan $0 \\le P(A) \\le 1$ \\ldots'
                }
              />
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
