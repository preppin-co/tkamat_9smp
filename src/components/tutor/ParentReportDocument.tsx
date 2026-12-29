import React from 'react';
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  XAxis,
  YAxis,
} from 'recharts';
import { MathRenderer } from '@/components/common/MathRenderer';
import {
  ELEMENT_LABELS,
  ERROR_CODE_LABELS,
  type ElementType,
  type ErrorCode,
  type IntegrityStatus,
  type MissionTileSummary,
  type WeeklyAdaptiveMastery,
} from '@/types';
import type { ExtendedMergedParentReportData } from '@/utils/reportAggregator';
import { getMissionsPerWeek, isDailyModeWeek } from '@/utils/scheduleGenerator';
import {
  ATTENDANCE_STATUS_META,
  formatIndonesianDate,
  formatIndonesianDayDate,
  TKA_PREDICATE_BADGE_CLASS,
} from '@/utils/timeFormat';

interface ParentReportDocumentProps {
  report: ExtendedMergedParentReportData;
}

const ELEMENT_ORDER: ElementType[] = [
  'BILANGAN',
  'ALJABAR',
  'GEOMETRI',
  'DATA_PELUANG',
];

const ELEMENT_BAR_COLOR: Record<ElementType, string> = {
  BILANGAN: '#4F46E5',
  ALJABAR: '#0D9488',
  GEOMETRI: '#D97706',
  DATA_PELUANG: '#7C3AED',
};

const MASTERY_CHIP: Record<
  WeeklyAdaptiveMastery,
  { short: string; label: string; cls: string }
> = {
  L1_FONDASI: {
    short: 'L1 Fondasi',
    label: 'Level 1 — Fondasi',
    cls: 'bg-sky-100 text-sky-900 border-sky-300',
  },
  L2_APLIKASI: {
    short: 'L2 Aplikasi',
    label: 'Level 2 — Aplikasi',
    cls: 'bg-indigo-100 text-indigo-900 border-indigo-300',
  },
  L3_PENALARAN: {
    short: 'L3 Penalaran',
    label: 'Level 3 — Penalaran HOTS',
    cls: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
};

const INTEGRITY_CHIP: Record<IntegrityStatus, { label: string; cls: string }> = {
  '100_FOKUS': {
    label: '100% Fokus',
    cls: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  },
  PERLU_PERHATIAN: {
    label: 'Perlu Perhatian',
    cls: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  FLAG_INTEGRITY: {
    label: 'FLAG_INTEGRITY',
    cls: 'bg-rose-100 text-rose-800 border-rose-300',
  },
};

function getMiniMissionBoxStyle(tile: MissionTileSummary): { cls: string; sub: string } {
  switch (tile.status) {
    case 'COMPLETED_ON_TIME':
      return {
        cls:
          (tile.scorePercent ?? 0) >= 80
            ? 'bg-emerald-500 text-white border-emerald-600'
            : 'bg-emerald-200 text-emerald-950 border-emerald-400',
        sub: `${tile.scorePercent ?? 0}%`,
      };
    case 'COMPLETED_LATE':
      return {
        cls: 'bg-amber-300 text-amber-950 border-amber-500',
        sub: `${tile.scorePercent ?? 0}% (L)`,
      };
    case 'IN_PROGRESS':
      return {
        cls: 'bg-cyan-100 text-cyan-900 border-cyan-400',
        sub: `${tile.answeredCount}/5`,
      };
    case 'OPEN_ON_TIME':
      return {
        cls: 'bg-indigo-100 text-indigo-900 border-indigo-300',
        sub: 'Aktif',
      };
    case 'OPEN_LATE':
      return {
        cls: 'bg-rose-100 text-rose-800 border-rose-300',
        sub: 'Lewat',
      };
    case 'PREPARING':
      return {
        cls: 'bg-amber-50 text-amber-800 border-amber-300',
        sub: 'Disiapkan',
      };
    case 'UNSCHEDULED':
      return {
        cls: 'bg-slate-50 text-slate-500 border-slate-300',
        sub: 'Belum Set',
      };
    default:
      return {
        cls: 'bg-slate-100 text-slate-500 border-slate-200',
        sub: 'Kunci',
      };
  }
}

function formatWeekSelectionLabel(weeks: number[]): string {
  if (weeks.length === 0) return 'Belum ada minggu terpilih';
  if (weeks.length === 1) return `Pertemuan Minggu ${weeks[0]}`;
  const isContiguous = weeks.every((w, i) => (i === 0 ? true : w === weeks[i - 1] + 1));
  if (isContiguous) {
    return `Gabungan Pertemuan Minggu ${weeks[0]} s.d. Minggu ${weeks[weeks.length - 1]} (${weeks.length} Minggu)`;
  }
  return `Gabungan Minggu ${weeks.join(', ')} (${weeks.length} Minggu)`;
}

export const ParentReportDocument: React.FC<ParentReportDocumentProps> = ({ report }) => {
  const { student, options, webMasterSync } = report;
  const hasAttendancePage = options.includeAttendanceTable;
  const hasWeeklyDetailSection = report.weeklyBlocks.length > 0;
  const showWebMaster = options.includeWebMasterBlock;

  const overallIntegrity =
    webMasterSync?.overallIntegrityStatus ?? ('100_FOKUS' as IntegrityStatus);
  const integrityInfo = INTEGRITY_CHIP[overallIntegrity];

  const errorCodes: ErrorCode[] = ['K', 'P', 'T', 'B'];
  const totalErrorTags = errorCodes.reduce((acc, c) => acc + report.errorDistribution[c], 0);

  return (
    <div
      id="parent-report-document"
      className="print-document-root mx-auto w-full max-w-[210mm] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-xl"
    >
      {/* ===================================================================== */}
      {/* HALAMAN 1 — EXECUTIVE SUMMARY                                         */}
      {/* ===================================================================== */}
      {options.includeExecutiveSummary && (
        <section
          className={`p-5 sm:p-7 ${
            hasAttendancePage || hasWeeklyDetailSection ? 'page-break' : ''
          }`}
        >
          {/* Header Navy (#1B365D) + Garis Aksen Siswa */}
          <div className="print-card overflow-hidden rounded-2xl border border-brand-navy/20">
            <div className="bg-brand-navy px-5 py-5 text-white">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                    <GraduationCap className="h-6 w-6 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-amber-300">
                      PROGRAM INTENSIF 15 MINGGU · KISI-KISI KEMENDIKDASMEN
                    </p>
                    <h1 className="mt-0.5 text-base font-extrabold tracking-tight sm:text-lg">
                      LAPORAN PERKEMBANGAN BELAJAR &amp; KEHADIRAN TKA MATEMATIKA SMP
                    </h1>
                  </div>
                </div>

                <div className="shrink-0 rounded-xl bg-white/10 px-3 py-1.5 text-right text-[11px]">
                  <p className="text-slate-300">Tanggal Laporan</p>
                  <p className="font-bold text-white whitespace-nowrap">
                    {formatIndonesianDate(report.generatedAtISO, 'd MMMM yyyy')}
                  </p>
                </div>
              </div>

              {/* Student Metadata Strip */}
              <div className="mt-4 grid grid-cols-1 gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-300 block">
                    Nama Siswa
                  </span>
                  <span className="font-extrabold text-white">{student.name}</span>
                  <span className="ml-1.5 text-[11px] text-slate-200">({student.school})</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-300 block">
                    Periode Gabungan
                  </span>
                  <span className="font-bold text-white">
                    {formatWeekSelectionLabel(options.selectedWeeks)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-300 block">
                    Rentang Tanggal &amp; Target
                  </span>
                  <span className="font-bold text-white">
                    {report.dateRangeLabel} · Target {student.targetScore}
                  </span>
                </div>
              </div>
            </div>
            {/* Garis warna identitas siswa */}
            <div className="h-1.5 w-full" style={{ backgroundColor: student.accentColor }} />
          </div>

          {/* 4-5 Colored KPI Cards */}
          <div
            className={`print-card mt-4 grid gap-2.5 ${
              showWebMaster ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-2 sm:grid-cols-4'
            }`}
          >
            {/* KPI 1: Skor Set A & Predikat TKA */}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/80 p-3">
              <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase text-indigo-800">
                <Target className="h-3 w-3 shrink-0" />
                Skor Set A
              </p>
              <p className="mt-1 text-xl font-extrabold text-indigo-950">
                {report.avgSetAScore !== null ? report.avgSetAScore : '—'}
                <span className="text-[10px] font-semibold text-indigo-600">/100</span>
              </p>
              <div className="mt-1">
                {report.avgSetAPredicate ? (
                  <span
                    className={`inline-block rounded-full border px-2 py-0.5 text-[9px] font-extrabold ${
                      TKA_PREDICATE_BADGE_CLASS[report.avgSetAPredicate]
                    }`}
                  >
                    Predikat: {report.avgSetAPredicate}
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-500">Belum ada skor</span>
                )}
              </div>
            </div>

            {/* KPI 2: Skor Misi Mandiri (Set B) + On-Time Rate */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3">
              <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase text-emerald-800">
                <Sparkles className="h-3 w-3 shrink-0" />
                Set B / Misi
              </p>
              <p className="mt-1 text-xl font-extrabold text-emerald-950">
                {report.avgSetBScore !== null ? report.avgSetBScore : '—'}
                <span className="text-[10px] font-semibold text-emerald-700">/100</span>
              </p>
              <p className="mt-1 text-[10px] font-bold text-emerald-800">
                {showWebMaster && webMasterSync
                  ? `${webMasterSync.totalMissionsCompleted}/${webMasterSync.totalMissionsSelected} Misi · On-Time ${webMasterSync.overallOnTimeRatePercent}%`
                  : 'PR Mandiri Set B'}
              </p>
            </div>

            {/* KPI 3: Ketuntasan Materi RPP */}
            <div className="rounded-xl border border-sky-200 bg-sky-50/80 p-3">
              <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase text-sky-800">
                <BookOpenCheck className="h-3 w-3 shrink-0" />
                Ketuntasan RPP
              </p>
              <p className="mt-1 text-xl font-extrabold text-sky-950">
                {report.checklistCompletionPercent}%
              </p>
              <p className="mt-1 text-[10px] font-semibold text-sky-800">
                {report.totalPendingCarryOver > 0
                  ? `${report.totalPendingCarryOver} Carry-Over aktif`
                  : 'Bebas utang soal'}
              </p>
            </div>

            {/* KPI 4: Kehadiran & Total Jam Belajar */}
            <div className="rounded-xl border border-teal-200 bg-teal-50/80 p-3">
              <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase text-teal-800">
                <CalendarCheck2 className="h-3 w-3 shrink-0" />
                Kehadiran
              </p>
              <p className="mt-1 text-xl font-extrabold text-teal-950">
                {report.attendedSessionsCount}/{Math.max(1, report.scheduledSessionsCount)}
                <span className="ml-1 text-[10px] font-semibold text-teal-700">Sesi</span>
              </p>
              <p className="mt-1 text-[10px] font-bold text-teal-800">
                {report.totalActualHours} Jam Aktual
              </p>
            </div>

            {/* KPI 5: Streak & Integritas Fokus (Web Master) */}
            {showWebMaster && (
              <div className="col-span-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 sm:col-span-1">
                <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase text-amber-800">
                  <Flame className="h-3 w-3 shrink-0 text-amber-600" />
                  Streak &amp; Fokus
                </p>
                <p className="mt-1 text-xl font-extrabold text-amber-950">
                  {webMasterSync?.gamification.currentStreak ?? 0}
                  <span className="ml-1 text-[10px] font-semibold text-amber-700">
                    (Best {webMasterSync?.gamification.bestStreak ?? 0})
                  </span>
                </p>
                <span
                  className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[9px] font-extrabold ${integrityInfo.cls}`}
                >
                  {integrityInfo.label}
                </span>
              </div>
            )}
          </div>

          {/* Grafik Tren Skor Berwarna (Recharts SVG, isAnimationActive={false}) */}
          <div className="print-card mt-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-brand-navy">
                Grafik Tren Skor Lintas Minggu (Set A Tatap Muka vs Set B / Misi Mandiri)
              </h2>
              <span className="text-[10px] font-semibold text-slate-500">
                Skala 0–100 · Akurasi Efektif
              </span>
            </div>

            {report.trendChartData.length > 0 ? (
              <div className="w-full overflow-x-auto [&_svg]:mx-auto [&_svg]:max-w-full [&_svg]:h-auto">
                <BarChart
                  width={650}
                  height={200}
                  data={report.trendChartData}
                  margin={{ top: 18, right: 16, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" />
                  <XAxis
                    dataKey="weekLabel"
                    tick={{ fontSize: 11, fill: '#334155', fontWeight: 700 }}
                    axisLine={{ stroke: '#94A3B8' }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 10, fill: '#64748B' }}
                    axisLine={{ stroke: '#94A3B8' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 700 }} />
                  <Bar
                    dataKey="setAScore"
                    name="Set A (Tatap Muka)"
                    fill="#1B365D"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                    isAnimationActive={false}
                  >
                    <LabelList
                      dataKey="setAScore"
                      position="top"
                      formatter={(v: number) => (v > 0 ? `${v}` : '')}
                      style={{ fontSize: 9, fill: '#1B365D', fontWeight: 800 }}
                    />
                  </Bar>
                  <Bar
                    dataKey="setBScore"
                    name="Set B / Misi Web Master"
                    fill={student.accentColor}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                    isAnimationActive={false}
                  >
                    <LabelList
                      dataKey="setBScore"
                      position="top"
                      formatter={(v: number) => (v > 0 ? `${v}` : '')}
                      style={{ fontSize: 9, fill: student.accentColor, fontWeight: 800 }}
                    />
                  </Bar>
                </BarChart>
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-slate-400">
                Pilih minimal 1 minggu pada panel kiri untuk menampilkan grafik tren.
              </p>
            )}
          </div>

          {/* Matriks 4 Elemen TKA + Peta Level Adaptif Mingguan (L1–L3) */}
          <div className="print-card mt-4 grid gap-4 sm:grid-cols-2">
            {/* 4 Elemen TKA */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand-navy">
                Matriks Penguasaan 4 Elemen TKA
              </h3>
              <div className="mt-3 space-y-2.5">
                {ELEMENT_ORDER.map((el) => {
                  const val = report.elementMastery[el];
                  const pct = val ?? 0;
                  return (
                    <div key={el}>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-slate-700">{ELEMENT_LABELS[el]}</span>
                        <span className="font-extrabold text-slate-900">
                          {val !== null ? `${val}%` : 'Belum diujikan'}
                        </span>
                      </div>
                      <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, pct)}%`,
                            backgroundColor: ELEMENT_BAR_COLOR[el],
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Peta Perkembangan Level Adaptif Mingguan (L1 -> L2 -> L3) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand-navy">
                  {showWebMaster
                    ? 'Peta Level Adaptif Web Master (L1–L3)'
                    : 'Ringkasan Ketuntasan Periode'}
                </h3>
                {showWebMaster && webMasterSync && (
                  <span className="text-[10px] font-bold text-indigo-700">
                    Avg {webMasterSync.avgSecondsPerQuestionSelected || 0}d/soal
                  </span>
                )}
              </div>

              {showWebMaster ? (
                <div className="mt-3 space-y-1.5">
                  {report.weeklyBlocks.slice(0, 8).map((blk) => {
                    const wmSum = webMasterSync?.weeklySummaries.find(
                      (s) => s.weekNumber === blk.weekNumber,
                    );
                    const chip = wmSum ? MASTERY_CHIP[wmSum.weeklyAdaptiveLevel] : null;
                    return (
                      <div
                        key={`map-w${blk.weekNumber}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="truncate font-bold text-slate-800">
                          Mgg {blk.weekNumber}: {blk.template.title}
                        </span>
                        {chip ? (
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${chip.cls}`}
                          >
                            {chip.short}
                          </span>
                        ) : (
                          <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                            Belum selesai
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {report.weeklyBlocks.length > 8 && (
                    <p className="text-[10px] italic text-slate-400">
                      +{report.weeklyBlocks.length - 8} minggu lainnya tercantum pada halaman
                      rincian mingguan.
                    </p>
                  )}
                </div>
              ) : (
                <div className="mt-3 space-y-2 text-xs text-slate-600">
                  <p>
                    Total Minggu Digabung: <strong>{report.weeklyBlocks.length} Minggu</strong>
                  </p>
                  <p>
                    Total Soal Carry-Over Aktif:{' '}
                    <strong>{report.totalPendingCarryOver} Soal</strong>
                  </p>
                  <p>
                    Carry-Over Sudah Dituntaskan:{' '}
                    <strong>{report.totalResolvedCarryOver} Soal</strong>
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Pola Kesalahan (K/P/T/B) & Rekomendasi Khusus Tutor untuk Orang Tua */}
          <div className="print-card mt-4 grid gap-4 sm:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:col-span-5">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-brand-navy">
                Analisis Pola Kesalahan (K/P/T/B)
              </h3>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {errorCodes.map((code) => {
                  const count = report.errorDistribution[code];
                  return (
                    <div
                      key={code}
                      className={`rounded-xl border px-2.5 py-1.5 text-[11px] ${
                        count > 0
                          ? 'border-rose-200 bg-rose-50 text-rose-900'
                          : 'border-slate-100 bg-slate-50 text-slate-500'
                      }`}
                    >
                      <span className="block font-bold">{ERROR_CODE_LABELS[code]}</span>
                      <span className="text-xs font-extrabold">{count} minggu</span>
                    </div>
                  );
                })}
              </div>
              {totalErrorTags === 0 && (
                <p className="mt-2 text-[10px] text-slate-400">
                  Belum ada kode kesalahan dominan tercatat pada minggu terpilih.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 sm:col-span-7">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
                Catatan Khusus &amp; Rekomendasi Tutor untuk Orang Tua
              </h3>
              <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-800">
                {options.customParentRecommendation.trim() ||
                  `${student.name} menunjukkan komitmen belajar yang baik dalam program pendalaman TKA Matematika SMP. Mohon dukungan orang tua untuk menjaga konsistensi pengerjaan misi mandiri Web Master secara tepat waktu serta istirahat cukup sebelum sesi tatap muka.`}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* HALAMAN 2 — REKAPITULASI KEHADIRAN, JADWAL, & TOTAL JAM BELAJAR       */}
      {/* ===================================================================== */}
      {hasAttendancePage && (
        <section
          className={`p-5 sm:p-7 ${hasWeeklyDetailSection ? 'page-break' : ''}`}
        >
          <div className="print-card overflow-hidden rounded-2xl border border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-brand-navy px-5 py-3.5 text-white">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  BUKTI ADMINISTRASI PERTEMUAN · {student.name.toUpperCase()}
                </p>
                <h2 className="text-sm font-extrabold">
                  REKAPITULASI KEHADIRAN, JADWAL, &amp; TOTAL JAM BELAJAR
                </h2>
              </div>
              <div className="rounded-lg bg-white/15 px-3 py-1 text-xs font-extrabold">
                {report.attendedSessionsCount} Sesi Hadir · {report.totalActualHours} Jam Aktual
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-[11px]">
                <thead className="bg-slate-100 text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-3.5 py-2.5">Minggu RPP</th>
                    <th className="px-3.5 py-2.5">Tanggal &amp; Hari</th>
                    <th className="px-3.5 py-2.5">Jam Aktual (Durasi)</th>
                    <th className="px-3.5 py-2.5">Status Kehadiran</th>
                    <th className="px-3.5 py-2.5">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {report.attendanceRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                        Belum ada log jadwal pada minggu terpilih.
                      </td>
                    </tr>
                  ) : (
                    report.attendanceRows.map((rec) => {
                      const meta = ATTENDANCE_STATUS_META[rec.status];
                      return (
                        <tr key={rec.id}>
                          <td className="px-3.5 py-2.5 font-bold text-slate-900 whitespace-nowrap">
                            Minggu {rec.linkedWeekNumber}
                            {rec.sessionType === 'SUSULAN_CARRY_OVER' && (
                              <span className="ml-1.5 rounded bg-purple-100 px-1.5 py-0.5 text-[9px] font-extrabold text-purple-800">
                                Susulan
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 whitespace-nowrap">
                            {rec.rescheduledFromDate && (
                              <span className="block text-[10px] text-slate-400 line-through">
                                Asal: {formatIndonesianDate(rec.rescheduledFromDate)}
                              </span>
                            )}
                            <span className="font-semibold text-slate-800">
                              {formatIndonesianDayDate(rec.actualDate || rec.scheduledDate)}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-700">
                            {rec.actualStartTime || rec.scheduledStartTime}
                            {rec.actualEndTime ? `–${rec.actualEndTime}` : ''} WIB (
                            <strong>{rec.actualDurationMinutes ?? 120}&apos;</strong>)
                          </td>
                          <td className="px-3.5 py-2.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${meta.badgeClass}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                              {meta.label}
                              {rec.status === 'hadir_terlambat' && (rec.lateMinutes ?? 0) > 0
                                ? ` (${rec.lateMinutes}')`
                                : ''}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-600">
                            {rec.reasonOrNote || 'Berjalan sesuai jadwal'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer Totals Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] font-bold text-slate-700">
              <span>
                Ringkasan Periode: Hadir/Susulan <strong>{report.attendedSessionsCount}</strong>{' '}
                sesi · Terlambat <strong>{report.lateSessionsCount}</strong> · Reschedule{' '}
                <strong>{report.rescheduleCount}</strong> · Sesi Susulan{' '}
                <strong>{report.makeupSessionsCount}</strong>
              </span>
              <span className="text-brand-navy">
                Total Jam Belajar Aktual: <strong>{report.totalActualHours} Jam</strong>
              </span>
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* HALAMAN 3 DST. — DETAIL GABUNGAN PER MINGGU TERPILIH                  */}
      {/* ===================================================================== */}
      {hasWeeklyDetailSection && (
        <section className="space-y-4 p-5 sm:p-7">
          <div className="flex items-center justify-between border-b-2 border-brand-navy pb-2">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                RINCIAN AKADEMIK &amp; MISI MANDIRI PER PERTEMUAN
              </p>
              <h2 className="text-sm font-extrabold text-brand-navy">
                Detail Progres Minggu Terpilih — {student.name}
              </h2>
            </div>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
              {report.weeklyBlocks.length} Minggu
            </span>
          </div>

          {report.weeklyBlocks.map((block) => {
            const { template, progress, setAScore, setBScore, attendanceRecords } = block;
            const isPhase1 = template.phase === 'FASE_1_KONSEP';
            const primaryAtt = attendanceRecords[attendanceRecords.length - 1];
            const primaryAttMeta = primaryAtt
              ? ATTENDANCE_STATUS_META[primaryAtt.status]
              : null;

            const pendingCarryOverNumsA = progress.setAQuestions
              .filter((q) => q.status === 'carry_over')
              .map((q) => q.number);
            const resolvedCarryOverA = progress.setAQuestions.filter(
              (q) => q.status === 'resolved_later',
            );
            const pendingCarryOverNumsB = progress.setBQuestions
              .filter((q) => q.status === 'carry_over')
              .map((q) => q.number);

            const wkMissions = webMasterSync?.missionsByWeek[block.weekNumber] ?? [];
            const wkSummary = webMasterSync?.weeklySummaries.find(
              (s) => s.weekNumber === block.weekNumber,
            );
            const wkMasteryChip = wkSummary
              ? MASTERY_CHIP[wkSummary.weeklyAdaptiveLevel]
              : null;

            const statusBadge =
              progress.sessionStatus === 'COMPLETED'
                ? { label: 'Tuntas 100%', cls: 'bg-emerald-500 text-white' }
                : progress.sessionStatus === 'PARTIAL_CARRY_OVER'
                  ? {
                      label:
                        setAScore.carryOverCount > 0
                          ? `Parsial · ${setAScore.carryOverCount} Carry-Over`
                          : 'Berjalan (Parsial)',
                      cls: 'bg-purple-600 text-white',
                    }
                  : { label: 'Belum Mulai', cls: 'bg-slate-600 text-white' };

            return (
              <article
                key={`report-w${block.weekNumber}`}
                className="print-card overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
              >
                {/* Week Card Colored Header */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-white ${
                    isPhase1 ? 'bg-brand-navy' : 'bg-brand-amber'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-white/20 px-2 py-0.5 text-[10px] font-extrabold">
                        MINGGU {block.weekNumber}
                      </span>
                      <span className="rounded bg-black/20 px-2 py-0.5 text-[10px] font-bold">
                        {isPhase1 ? 'Fase 1: Konsep' : 'Fase 2: Pure Drilling 75\''}
                      </span>
                      {primaryAtt && (
                        <span className="text-[11px] text-white/90">
                          · {formatIndonesianDate(primaryAtt.actualDate || primaryAtt.scheduledDate)}
                          {attendanceRecords.length > 1
                            ? ` (+${attendanceRecords.length - 1} susulan)`
                            : ''}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-sm font-extrabold">{template.title}</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {primaryAttMeta && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${primaryAttMeta.badgeClass}`}
                      >
                        {primaryAttMeta.label}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${statusBadge.cls}`}
                    >
                      {statusBadge.label}
                    </span>
                  </div>
                </div>

                {/* Card Body */}
                <div className="space-y-3 p-4 text-xs">
                  {/* Academic Set A + Web Master 4 Missions Side-by-Side */}
                  <div
                    className={`grid gap-3 ${
                      showWebMaster ? 'sm:grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    {/* Box 1: Set A Tatap Muka + Set B Tutor */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase text-brand-navy">
                          Capaian Sesi Set A (30 Soal)
                        </span>
                        {setAScore.effectivePredicate && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${
                              TKA_PREDICATE_BADGE_CLASS[setAScore.effectivePredicate]
                            }`}
                          >
                            {setAScore.effectivePredicate}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-lg bg-white p-1.5 border border-slate-200">
                          <span className="block text-[9px] font-bold uppercase text-slate-400">
                            Terbahas
                          </span>
                          <strong className="text-slate-900">
                            {setAScore.attemptedCount}/30
                          </strong>
                        </div>
                        <div className="rounded-lg bg-white p-1.5 border border-slate-200">
                          <span className="block text-[9px] font-bold uppercase text-slate-400">
                            Akurasi Riil
                          </span>
                          <strong className="text-indigo-700">
                            {setAScore.effectiveAccuracy !== null
                              ? `${setAScore.effectiveAccuracy}%`
                              : '—'}
                          </strong>
                        </div>
                        <div className="rounded-lg bg-white p-1.5 border border-slate-200">
                          <span className="block text-[9px] font-bold uppercase text-slate-400">
                            Durasi / Set B
                          </span>
                          <strong className="text-slate-800">
                            {progress.setADurationMinutes
                              ? `${progress.setADurationMinutes}'`
                              : '—'}{' '}
                            ·{' '}
                            {setBScore.effectiveAccuracy !== null
                              ? `${setBScore.effectiveAccuracy}%`
                              : `${setBScore.attemptedCount}/20`}
                          </strong>
                        </div>
                      </div>

                      {/* Transparansi Carry-Over */}
                      {options.includeCarryOverTransparency &&
                        (pendingCarryOverNumsA.length > 0 ||
                          pendingCarryOverNumsB.length > 0 ||
                          resolvedCarryOverA.length > 0) && (
                          <div className="rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-2 text-[11px] text-purple-950 space-y-1">
                            {pendingCarryOverNumsA.length > 0 && (
                              <p>
                                <strong>Carry-Over Set A ({pendingCarryOverNumsA.length}):</strong>{' '}
                                No. {pendingCarryOverNumsA.join(', ')} dilanjutkan ke pertemuan
                                berikutnya (skor penuh target: {setAScore.fullTargetScore}%).
                              </p>
                            )}
                            {pendingCarryOverNumsB.length > 0 && (
                              <p>
                                <strong>Carry-Over Set B ({pendingCarryOverNumsB.length}):</strong>{' '}
                                No. {pendingCarryOverNumsB.join(', ')} menunggu pembahasan lanjutan.
                              </p>
                            )}
                            {resolvedCarryOverA.length > 0 && (
                              <p className="text-cyan-900">
                                <strong>Utang Soal Tuntas ({resolvedCarryOverA.length}):</strong>{' '}
                                Diselesaikan pada{' '}
                                {Array.from(
                                  new Set(
                                    resolvedCarryOverA.map((q) =>
                                      q.resolvedInWeek ? `Minggu ${q.resolvedInWeek}` : 'sesi susulan',
                                    ),
                                  ),
                                ).join(', ')}
                                .
                              </p>
                            )}
                          </div>
                        )}
                    </div>

                    {/* Box 2: Capaian Misi Mandiri Web Master (Dinamis: 6 Misi W1–2; 7 Hari W3–15) */}
                    {showWebMaster &&
                      (() => {
                        const missionsExpected =
                          wkSummary?.missionsExpected ??
                          (wkMissions.length > 0
                            ? wkMissions.length
                            : getMissionsPerWeek(block.weekNumber));
                        const totalQuestionsExpected =
                          wkSummary?.totalQuestionsExpected ?? missionsExpected * 5;
                        const isDailyWeek = isDailyModeWeek(block.weekNumber);
                        const missionNumbers = Array.from(
                          { length: missionsExpected },
                          (_, idx) => idx + 1,
                        );
                        const missionGridCols =
                          missionsExpected >= 7
                            ? 'grid-cols-7'
                            : missionsExpected === 6
                              ? 'grid-cols-6'
                              : missionsExpected === 5
                                ? 'grid-cols-5'
                                : 'grid-cols-4';
                        const completedInWeek =
                          wkSummary?.missionsCompleted ??
                          wkMissions.filter(
                            (m) =>
                              m.status === 'COMPLETED_ON_TIME' || m.status === 'COMPLETED_LATE',
                          ).length;

                        return (
                          <div className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-extrabold uppercase text-indigo-950">
                                  Misi Mandiri ({completedInWeek}/{missionsExpected}{' '}
                                  {isDailyWeek ? 'Hari' : 'Misi'})
                                </span>
                                <span className="rounded border border-indigo-200/80 bg-white/80 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700">
                                  {isDailyWeek
                                    ? `Harian ${missionsExpected} Hari • 24j • ${totalQuestionsExpected} soal`
                                    : `${missionsExpected} Misi • ${totalQuestionsExpected} soal`}
                                </span>
                              </div>
                              {wkMasteryChip ? (
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${wkMasteryChip.cls}`}
                                >
                                  {wkMasteryChip.short}
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold text-slate-400">
                                  Belum selesai
                                </span>
                              )}
                            </div>

                            {/* Dynamic Mini Mission Colored Boxes (M1..M6 untuk W1–2; H1..H7 untuk W3–15) */}
                            <div className={`grid gap-1 ${missionGridCols}`}>
                              {missionNumbers.map((mNum) => {
                                const tile = wkMissions.find((t) => t.missionNumber === mNum);
                                const st = tile
                                  ? getMiniMissionBoxStyle(tile)
                                  : {
                                      cls: 'bg-slate-100 text-slate-400 border-slate-200',
                                      sub: '—',
                                    };
                                return (
                                  <div
                                    key={`m-${block.weekNumber}-${mNum}`}
                                    className={`rounded-lg border px-1 py-1.5 text-center ${st.cls}`}
                                  >
                                    <span className="block font-mono text-[10px] font-extrabold leading-tight">
                                      {isDailyWeek ? `H${mNum}` : `M${mNum}`}
                                    </span>
                                    <span className="block truncate text-[8.5px] font-bold leading-tight mt-0.5">
                                      {st.sub}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Kecepatan & Integritas Proctoring Mingguan */}
                            <div className="flex flex-wrap items-center justify-between gap-1 pt-0.5 text-[10px] font-semibold text-slate-700">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3 text-indigo-600" />
                                Avg: <strong>{wkSummary?.avgSecondsPerQuestion ?? 0}d/soal</strong>
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Award className="h-3 w-3 text-emerald-600" />
                                Benar:{' '}
                                <strong>
                                  {wkSummary?.totalCorrectOf20 ?? 0}/{totalQuestionsExpected}
                                </strong>
                              </span>
                              <span className="inline-flex items-center gap-1">
                                {(wkSummary?.totalViolations ?? 0) >= 3 ? (
                                  <AlertTriangle className="h-3 w-3 text-rose-600" />
                                ) : (
                                  <ShieldCheck className="h-3 w-3 text-emerald-600" />
                                )}
                                Proctoring:{' '}
                                <strong>{wkSummary?.totalViolations ?? 0} pelang.</strong>
                                {(wkSummary?.sessionInterruptCount ?? 0) > 0
                                  ? ` · ${wkSummary!.sessionInterruptCount} interrupt`
                                  : ''}
                              </span>
                            </div>
                          </div>
                        );
                      })()}
                  </div>

                  {/* Rincian Ceklis Materi RPP */}
                  {options.includeRppChecklistDetails && (
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase text-slate-600">
                          Ceklis Materi &amp; Evaluasi RPP ({block.checklistCompletedCount}/
                          {block.checklistTotalCount} Tuntas)
                        </span>
                      </div>
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {template.checklistItems.map((item) => {
                          const checked = progress.checkedItemIds.includes(item.id);
                          const note = progress.itemNotes[item.id];
                          return (
                            <div
                              key={item.id}
                              className="flex items-start gap-1.5 text-[11px] text-slate-700"
                            >
                              <CheckCircle2
                                className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                                  checked ? 'text-emerald-600' : 'text-slate-300'
                                }`}
                              />
                              <div className="leading-snug">
                                <span className={checked ? 'font-medium text-slate-800' : 'text-slate-500'}>
                                  <MathRenderer text={item.text} inline />
                                </span>
                                {note && (
                                  <span className="block text-[10px] italic text-indigo-700">
                                    Catatan: {note}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Catatan Personal Tutor untuk Pertemuan */}
                  {progress.parentNote.trim().length > 0 && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2 text-[11px] text-amber-950">
                      <strong>Catatan Tutor Minggu {block.weekNumber}:</strong>{' '}
                      {progress.parentNote}
                    </div>
                  )}
                </div>
              </article>
            );
          })}

          {/* ================================================================= */}
          {/* FOOTER HALAMAN AKHIR — AREA TANDA TANGAN                          */}
          {/* ================================================================= */}
          <footer className="print-card mt-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="flex justify-end text-xs text-slate-600">
              <span>
                Dicetak pada {formatIndonesianDate(report.generatedAtISO, 'EEEE, d MMMM yyyy')}
              </span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-8 text-center text-xs">
              <div>
                <p className="font-bold text-slate-700">Tutor Privat TKA Matematika</p>
                <div className="mx-auto mt-14 w-44 border-b border-slate-400" />
                <p className="mt-1.5 font-extrabold text-slate-900">
                  {options.tutorDisplayName.trim() || 'Tutor Privat TKA SMP'}
                </p>
              </div>
              <div>
                <p className="font-bold text-slate-700">Orang Tua / Wali Siswa</p>
                <div className="mx-auto mt-14 w-44 border-b border-slate-400" />
                <p className="mt-1.5 font-extrabold text-slate-900">
                  Orang Tua / Wali {student.name}
                </p>
              </div>
            </div>
          </footer>
        </section>
      )}
    </div>
  );
};
