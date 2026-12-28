import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarPlus,
  Check,
  CheckCircle2,
  History,
  ListTodo,
  Sparkles,
  X,
} from 'lucide-react';
import { AddMakeupSessionModal } from '@/components/tutor/AddMakeupSessionModal';
import { useTutor, type CarryOverEntry } from '@/context/TutorContext';
import { calculateDualMetricScore } from '@/utils/scoring';
import { formatIndonesianDate } from '@/utils/timeFormat';

export const TutorCarryOverPage: React.FC = () => {
  const {
    store,
    activeStudent,
    getWeekProgress,
    getCarryOverEntries,
    getResolvedCarryOverEntries,
    updateQuestionStatus,
  } = useTutor();

  const [setFilter, setSetFilter] = useState<'ALL' | 'SET_A' | 'SET_B'>('ALL');
  const [resolvedInWeek, setResolvedInWeek] = useState<number>(2);
  const [resolvedAttendanceId, setResolvedAttendanceId] = useState<string>('');
  const [makeupOpen, setMakeupOpen] = useState(false);

  const pendingEntries = getCarryOverEntries(activeStudent.studentId);
  const resolvedEntries = getResolvedCarryOverEntries(activeStudent.studentId);

  const studentMakeupAndAttended = useMemo(() => {
    return store.attendanceRecords
      .filter(
        (a) =>
          a.studentId === activeStudent.studentId &&
          (a.status === 'sesi_susulan' || a.status === 'hadir' || a.status === 'hadir_terlambat'),
      )
      .sort((a, b) => (b.actualDate || b.scheduledDate).localeCompare(a.actualDate || a.scheduledDate));
  }, [store.attendanceRecords, activeStudent.studentId]);

  const filteredPending = useMemo(() => {
    if (setFilter === 'ALL') return pendingEntries;
    return pendingEntries.filter((e) => e.setType === setFilter);
  }, [pendingEntries, setFilter]);

  // Kelompokkan berdasarkan minggu asal
  const groupedByWeek = useMemo(() => {
    const map = new Map<number, CarryOverEntry[]>();
    for (const item of filteredPending) {
      const list = map.get(item.weekNumber) ?? [];
      list.push(item);
      map.set(item.weekNumber, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [filteredPending]);

  const handleResolveNow = (
    entry: CarryOverEntry,
    result: 'correct' | 'wrong_discussed',
  ) => {
    updateQuestionStatus({
      studentId: activeStudent.studentId,
      weekNumber: entry.weekNumber,
      setType: entry.setType,
      questionNumber: entry.questionNumber,
      status: 'resolved_later',
      resolvedResult: result,
      resolvedInWeek,
      resolvedAttendanceId: resolvedAttendanceId || undefined,
      resolvedDate: new Date().toISOString().slice(0, 10),
    });
  };

  const setACount = pendingEntries.filter((e) => e.setType === 'SET_A').length;
  const setBCount = pendingEntries.filter((e) => e.setType === 'SET_B').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: activeStudent.accentColor }}
            />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Antrean Utang Soal · {activeStudent.name}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            Antrean Carry-Over Terpusat
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Seluruh soal belum sempat dibahas milik <strong>{activeStudent.name}</strong> dari
            Minggu 1–15. Menyelesaikan soal di sini otomatis memperbarui skor &amp; status minggu
            asalnya.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setMakeupOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-purple-700 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-purple-800"
        >
          <CalendarPlus className="h-4 w-4" />+ Jadwalkan Sesi Susulan
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-purple-200 bg-purple-50/70 p-4">
          <p className="text-[11px] font-bold uppercase text-purple-700">Total Utang Aktif</p>
          <p className="mt-1 text-2xl font-extrabold text-purple-950">
            {pendingEntries.length} Soal
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-bold uppercase text-slate-400">Utang Set A</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{setACount} Soal</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-bold uppercase text-slate-400">Utang Set B (PR)</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{setBCount} Soal</p>
        </div>
        <div className="rounded-xl border border-cyan-200 bg-cyan-50/70 p-4">
          <p className="text-[11px] font-bold uppercase text-cyan-800">Sudah Dituntaskan</p>
          <p className="mt-1 text-2xl font-extrabold text-cyan-950">
            {resolvedEntries.length} Soal
          </p>
        </div>
      </div>

      {/* Resolution Audit Context Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-600">Filter Set:</span>
          {(['ALL', 'SET_A', 'SET_B'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setSetFilter(f)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                setFilter === f
                  ? 'bg-brand-navy text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {f === 'ALL' ? 'Semua Set' : f === 'SET_A' ? 'Set A' : 'Set B (PR)'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-bold text-slate-500">
              Catat Tuntas di Minggu ke-
            </label>
            <select
              value={resolvedInWeek}
              onChange={(e) => setResolvedInWeek(Number(e.target.value))}
              className="mt-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
            >
              {Array.from({ length: 15 }, (_, i) => i + 1).map((wk) => (
                <option key={wk} value={wk}>
                  Minggu {wk}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500">
              Tautkan Sesi Kehadiran / Susulan (Opsional)
            </label>
            <select
              value={resolvedAttendanceId}
              onChange={(e) => setResolvedAttendanceId(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="">— Tanpa tautan sesi spesifik —</option>
              {studentMakeupAndAttended.map((att) => (
                <option key={att.id} value={att.id}>
                  {att.sessionType === 'SUSULAN_CARRY_OVER' ? '[Susulan] ' : '[Reguler] '}
                  Mgg {att.linkedWeekNumber} · {formatIndonesianDate(att.actualDate || att.scheduledDate)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Pending Carry-Over Groups */}
      {groupedByWeek.length === 0 ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-8 text-center">
          <Sparkles className="mx-auto h-9 w-9 text-emerald-600" />
          <h2 className="mt-3 text-base font-extrabold text-emerald-950">
            Tidak Ada Utang Soal Carry-Over untuk {activeStudent.name}!
          </h2>
          <p className="mt-1 text-xs text-emerald-800">
            Seluruh soal yang dibahas sudah bersih. Jika waktu sesi habis di Workspace RPP, tandai
            sisa nomor sebagai <strong>Carry-Over</strong> agar muncul otomatis di antrean ini.
          </p>
          <Link
            to="/tutor/rpp"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-navy px-4 py-2 text-xs font-bold text-white"
          >
            Buka Workspace RPP
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByWeek.map(([weekNum, items]) => {
            const originProg = getWeekProgress(activeStudent.studentId, weekNum);
            const setAMetric = calculateDualMetricScore(originProg.setAQuestions);

            return (
              <div
                key={`group-w${weekNum}`}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-5 py-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <ListTodo className="h-4 w-4 text-purple-700" />
                      <h2 className="text-sm font-extrabold text-slate-900">
                        Asal: Minggu {weekNum} — {items[0].weekTitle}
                      </h2>
                      <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-[11px] font-extrabold text-purple-800">
                        {items.length} utang soal
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Coverage Set A saat ini: {setAMetric.attemptedCount}/30 terbahas (Akurasi
                      efektif:{' '}
                      {setAMetric.effectiveAccuracy !== null
                        ? `${setAMetric.effectiveAccuracy}%`
                        : '—'}
                      )
                    </p>
                  </div>

                  <Link
                    to={`/tutor/rpp/${weekNum}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Buka RPP Mgg {weekNum}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="divide-y divide-slate-100">
                  {items.map((entry) => (
                    <div
                      key={`${entry.weekNumber}-${entry.setType}-${entry.questionNumber}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/70"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-600 font-mono text-sm font-extrabold text-white">
                          {String(entry.questionNumber).padStart(2, '0')}
                        </span>
                        <div>
                          <p className="text-xs font-extrabold text-slate-900">
                            {entry.setType === 'SET_A' ? 'Set A (Tatap Muka)' : 'Set B (PR Mandiri)'}{' '}
                            — Nomor {entry.questionNumber}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {entry.note ||
                              `Akan dicatat tuntas di Minggu ${resolvedInWeek} (${new Date()
                                .toISOString()
                                .slice(0, 10)})`}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleResolveNow(entry, 'correct')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Tuntaskan Sekarang (Benar)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveNow(entry, 'wrong_discussed')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-amber-700"
                        >
                          <X className="h-3.5 w-3.5" />
                          Tuntaskan Sekarang (Salah-Terbahas)
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Riwayat Audit Soal Carry-Over yang Sudah Tuntas */}
      {resolvedEntries.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 bg-cyan-50/70 px-5 py-3">
            <History className="h-4 w-4 text-cyan-700" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-cyan-950">
              Riwayat Audit Utang Soal yang Sudah Dituntaskan ({resolvedEntries.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Asal Minggu &amp; Soal</th>
                  <th className="px-4 py-2.5">Hasil Akhir</th>
                  <th className="px-4 py-2.5">Diselesaikan di</th>
                  <th className="px-4 py-2.5">Tanggal Tuntas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {resolvedEntries.map((item) => (
                  <tr
                    key={`res-${item.weekNumber}-${item.setType}-${item.questionNumber}`}
                    className="hover:bg-slate-50/70"
                  >
                    <td className="px-4 py-2.5 font-bold text-slate-800">
                      Mgg {item.weekNumber} · {item.setType === 'SET_A' ? 'Set A' : 'Set B'} No.{' '}
                      {String(item.questionNumber).padStart(2, '0')}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          item.resolvedResult === 'correct'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {item.resolvedResult === 'correct' ? 'Benar' : 'Salah (Terbahas)'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-cyan-800">
                      Minggu {item.resolvedInWeek ?? '—'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {formatIndonesianDate(item.resolvedDate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <AddMakeupSessionModal
        key={`co-makeup-${activeStudent.studentId}-${makeupOpen}`}
        open={makeupOpen}
        defaultStudentId={activeStudent.studentId}
        onClose={() => setMakeupOpen(false)}
      />
    </div>
  );
};
