import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Info,
  Printer,
  RefreshCw,
  Square,
  User,
} from 'lucide-react';
import { ParentReportDocument } from '@/components/tutor/ParentReportDocument';
import { useTutor } from '@/context/TutorContext';
import { RPP_WEEK_TEMPLATES } from '@/data/rppSeed';
import { gasApi } from '@/services/gasApi';
import type { ParentReportOptions, TrackerReportSyncResponse } from '@/types';
import { buildMergedParentReportData } from '@/utils/reportAggregator';
import { calculateDualMetricScore } from '@/utils/scoring';
import { ATTENDANCE_STATUS_META } from '@/utils/timeFormat';

const WEEK_PRESETS: { label: string; weeks: number[] }[] = [
  { label: 'Bulan 1: Mgg 1–4', weeks: [1, 2, 3, 4] },
  { label: 'Fase 1: Mgg 1–7', weeks: [1, 2, 3, 4, 5, 6, 7] },
  { label: 'Fase 2: Mgg 8–15', weeks: [8, 9, 10, 11, 12, 13, 14, 15] },
  { label: 'Semua 1–15', weeks: Array.from({ length: 15 }, (_, i) => i + 1) },
];

export const TutorReportGeneratorPage: React.FC = () => {
  const { store, students, activeStudent, setActiveStudentId, getWeekProgress } = useTutor();

  const [reportStudentId, setReportStudentId] = useState<string>(activeStudent.studentId);
  const [selectedWeeks, setSelectedWeeks] = useState<number[]>([1, 2, 3, 4]);

  const [includeExecutiveSummary, setIncludeExecutiveSummary] = useState<boolean>(true);
  const [includeAttendanceTable, setIncludeAttendanceTable] = useState<boolean>(true);
  const [includeWebMasterBlock, setIncludeWebMasterBlock] = useState<boolean>(true);
  const [includeRppAndCarryOver, setIncludeRppAndCarryOver] = useState<boolean>(true);

  const [tutorDisplayName, setTutorDisplayName] = useState<string>('Tutor Privat TKA SMP');
  const [customParentRecommendation, setCustomParentRecommendation] = useState<string>('');

  const [webMasterSync, setWebMasterSync] = useState<TrackerReportSyncResponse | null>(null);
  const [syncingWebMaster, setSyncingWebMaster] = useState<boolean>(false);

  // Sinkron bila tutor mengganti siswa di top navbar
  useEffect(() => {
    setReportStudentId(activeStudent.studentId);
  }, [activeStudent.studentId]);

  const reportStudent = useMemo(
    () => students.find((s) => s.studentId === reportStudentId) ?? students[0],
    [students, reportStudentId],
  );

  const fetchWebMasterSync = useCallback(async () => {
    if (!reportStudent || selectedWeeks.length === 0) {
      setWebMasterSync(null);
      return;
    }
    setSyncingWebMaster(true);
    const res = await gasApi.getTrackerAndReportSync({
      studentId: reportStudent.studentId,
      weeks: selectedWeeks,
    });
    if (res.ok && res.data) {
      setWebMasterSync(res.data);
    } else {
      setWebMasterSync(null);
    }
    setSyncingWebMaster(false);
  }, [reportStudent, selectedWeeks]);

  useEffect(() => {
    void fetchWebMasterSync();
  }, [fetchWebMasterSync]);

  const toggleWeek = (wk: number) => {
    setSelectedWeeks((prev) => {
      if (prev.includes(wk)) {
        return prev.filter((x) => x !== wk);
      }
      return [...prev, wk].sort((a, b) => a - b);
    });
  };

  const reportOptions: ParentReportOptions = useMemo(
    () => ({
      studentId: reportStudent.studentId,
      selectedWeeks,
      includeExecutiveSummary,
      includeAttendanceTable,
      includeElementMastery: includeExecutiveSummary,
      includeRppChecklistDetails: includeRppAndCarryOver,
      includeCarryOverTransparency: includeRppAndCarryOver,
      includeWebMasterBlock,
      customParentRecommendation,
      tutorDisplayName,
    }),
    [
      reportStudent.studentId,
      selectedWeeks,
      includeExecutiveSummary,
      includeAttendanceTable,
      includeRppAndCarryOver,
      includeWebMasterBlock,
      customParentRecommendation,
      tutorDisplayName,
    ],
  );

  const mergedReport = useMemo(
    () =>
      buildMergedParentReportData({
        student: reportStudent,
        options: reportOptions,
        allAttendance: store.attendanceRecords,
        weekProgressMap: store.weekProgress,
        webMasterSync,
      }),
    [reportStudent, reportOptions, store.attendanceRecords, store.weekProgress, webMasterSync],
  );

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-4">
      {/* Header + Banner Tip Background Graphics (.no-print) */}
      <div className="no-print space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Generator Laporan Orang Tua (Multi-Week Colored PDF)
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Gabungkan beberapa minggu RPP, rekap absensi &amp; jam belajar, transparansi{' '}
              <em>carry-over</em>, serta capaian Misi Mandiri Web Master (Mingguan W1–2 &amp; PR
              Harian W3–15) menjadi 1 dokumen PDF A4 berwarna.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchWebMasterSync()}
              disabled={syncingWebMaster}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingWebMaster ? 'animate-spin' : ''}`} />
              Sinkron Web Master
            </button>
            <button
              type="button"
              disabled={selectedWeeks.length === 0}
              onClick={handlePrintPdf}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-navy px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-brand-navyDark disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Printer className="h-4 w-4" />
              Cetak / Simpan PDF Berwarna
            </button>
          </div>
        </div>

        {/* Tip Banner Background Graphics */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-indigo-200 bg-indigo-50/80 px-4 py-3 text-xs text-indigo-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
          <p>
            <strong>Tip Cetak PDF Berwarna Sempurna:</strong> Saat dialog cetak browser terbuka,
            pilih Tujuan <strong>&ldquo;Save as PDF&rdquo;</strong>, ukuran kertas{' '}
            <strong>A4</strong>, dan pastikan opsi{' '}
            <strong>&ldquo;Background graphics / Grafis latar belakang&rdquo;</strong> dalam kondisi{' '}
            <strong>tercentang (Aktif)</strong> agar header Navy, KPI berwarna, badge absensi, dan
            grafik Recharts tercetak 100% persis seperti pratinjau di layar.
          </p>
        </div>
      </div>

      {/* Main Two-Column Grid (Control Panel Left .no-print | A4 Live Preview Right) */}
      <div className="print-layout-reset grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* PANEL KONTROL KIRI (.no-print) */}
        <aside className="no-print space-y-4 xl:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-5 xl:sticky xl:top-32">
            {/* 1. Pilih Siswa */}
            <div>
              <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                <User className="h-3.5 w-3.5 text-brand-navy" />
                1. Pilih Siswa Laporan
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {students.map((stu) => {
                  const active = stu.studentId === reportStudent.studentId;
                  return (
                    <button
                      key={stu.studentId}
                      type="button"
                      onClick={() => {
                        setReportStudentId(stu.studentId);
                        setActiveStudentId(stu.studentId);
                      }}
                      style={
                        active
                          ? { backgroundColor: stu.accentColor, color: '#ffffff', borderColor: stu.accentColor }
                          : undefined
                      }
                      className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
                        active
                          ? 'shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
                      }`}
                    >
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${active ? 'bg-white' : ''}`}
                        style={!active ? { backgroundColor: stu.accentColor } : undefined}
                      />
                      {stu.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Pemilih Minggu Multi-Select + Quick Presets */}
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  2. Gabungkan Minggu ({selectedWeeks.length} dipilih)
                </p>
                {selectedWeeks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedWeeks([])}
                    className="text-[11px] font-bold text-rose-600 hover:underline"
                  >
                    Kosongkan
                  </button>
                )}
              </div>

              {/* Quick Presets */}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {WEEK_PRESETS.map((preset) => {
                  const isExactMatch =
                    preset.weeks.length === selectedWeeks.length &&
                    preset.weeks.every((w, i) => selectedWeeks[i] === w);
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setSelectedWeeks(preset.weeks)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                        isExactMatch
                          ? 'border-brand-navy bg-brand-navy text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Individual 15-Week Checkboxes with Live Status */}
              <div className="mt-2.5 max-h-56 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-2">
                {RPP_WEEK_TEMPLATES.map((w) => {
                  const checked = selectedWeeks.includes(w.weekNumber);
                  const prog = getWeekProgress(reportStudent.studentId, w.weekNumber);
                  const metricA = calculateDualMetricScore(prog.setAQuestions);
                  const att = store.attendanceRecords.find(
                    (a) =>
                      a.studentId === reportStudent.studentId &&
                      a.linkedWeekNumber === w.weekNumber &&
                      a.sessionType === 'REGULER',
                  );
                  const attLabel = att ? ATTENDANCE_STATUS_META[att.status].label : '—';
                  const statusSummary =
                    prog.sessionStatus === 'COMPLETED'
                      ? `Tuntas · ${attLabel}`
                      : metricA.carryOverCount > 0
                        ? `Parsial: ${metricA.carryOverCount} CO · ${attLabel}`
                        : attLabel;

                  return (
                    <button
                      key={w.weekNumber}
                      type="button"
                      onClick={() => toggleWeek(w.weekNumber)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                        checked
                          ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-indigo-200'
                          : 'text-slate-600 hover:bg-white/70'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        {checked ? (
                          <CheckSquare className="h-4 w-4 shrink-0 text-indigo-600" />
                        ) : (
                          <Square className="h-4 w-4 shrink-0 text-slate-400" />
                        )}
                        <span className="truncate font-bold">
                          Mgg {w.weekNumber} — {w.title}
                        </span>
                      </span>
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        {statusSummary}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Toggle Opsi Konten Laporan */}
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                3. Komponen Laporan PDF
              </p>
              <div className="mt-2 space-y-2 text-xs text-slate-700">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeExecutiveSummary}
                    onChange={(e) => setIncludeExecutiveSummary(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600"
                  />
                  <span className="font-semibold">
                    Ringkasan Eksekutif &amp; Grafik Tren Skor
                  </span>
                </label>

                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeAttendanceTable}
                    onChange={(e) => setIncludeAttendanceTable(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600"
                  />
                  <span className="font-semibold">
                    Tabel Rekapitulasi Kehadiran, Jadwal, &amp; Total Jam Belajar
                  </span>
                </label>

                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeWebMasterBlock}
                    onChange={(e) => setIncludeWebMasterBlock(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600"
                  />
                  <span className="font-semibold">
                    Capaian Misi Mandiri Web Master (W1–2: 6 Misi/Minggu, W3–15: PR Harian 7 Hari,
                    Level Adaptif L1–L3, Streak, &amp; Integritas Proctoring)
                  </span>
                </label>

                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeRppAndCarryOver}
                    onChange={(e) => setIncludeRppAndCarryOver(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600"
                  />
                  <span className="font-semibold">
                    Rincian Ceklis Materi RPP &amp; Status Transparan Soal Carry-Over per Minggu
                  </span>
                </label>
              </div>
            </div>

            {/* 4. Catatan Khusus & Nama Tutor */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  4. Nama Tutor (Tanda Tangan)
                </label>
                <input
                  type="text"
                  value={tutorDisplayName}
                  onChange={(e) => setTutorDisplayName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Catatan Khusus &amp; Rekomendasi Orang Tua
                </label>
                <textarea
                  rows={3}
                  value={customParentRecommendation}
                  onChange={(e) => setCustomParentRecommendation(e.target.value)}
                  placeholder="Tulis apresiasi, fokus penguatan konsep di rumah, atau saran jadwal menjelang ujian TKA..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs leading-relaxed text-slate-800 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Primary Print Button */}
            <button
              type="button"
              disabled={selectedWeeks.length === 0}
              onClick={handlePrintPdf}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-navy px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-brand-navyDark disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Printer className="h-4 w-4" />
              Cetak / Simpan PDF Berwarna
            </button>
          </div>
        </aside>

        {/* PANEL KANAN: LIVE WYSIWYG A4 PREVIEW */}
        <div className="xl:col-span-8">
          <div className="no-print mb-2 flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold">
              Live Preview Kertas A4 (210mm) — 100% Identik dengan Output PDF
            </span>
            <span>
              {selectedWeeks.length} minggu digabung · {reportStudent.name}
            </span>
          </div>

          {selectedWeeks.length === 0 ? (
            <div className="no-print rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 shadow-xs">
              Centang minimal 1 minggu pada Panel Kontrol Kiri untuk menampilkan pratinjau Laporan
              Orang Tua.
            </div>
          ) : (
            <ParentReportDocument report={mergedReport} />
          )}
        </div>
      </div>
    </div>
  );
};
