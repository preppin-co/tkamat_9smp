import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  CheckSquare,
  Flame,
  MessageSquareText,
  PlayCircle,
  Square,
} from 'lucide-react';
import { MathRenderer } from '@/components/common/MathRenderer';
import { AddMakeupSessionModal } from '@/components/tutor/AddMakeupSessionModal';
import { CarryOverBanner } from '@/components/tutor/CarryOverBanner';
import { QuestionGridTracker } from '@/components/tutor/QuestionGridTracker';
import { RppReferencePanel } from '@/components/tutor/RppReferencePanel';
import { useTutor, type CarryOverEntry } from '@/context/TutorContext';
import { getRppWeekTemplate, RPP_WEEK_TEMPLATES } from '@/data/rppSeed';
import { gasApi } from '@/services/gasApi';
import {
  ERROR_CODE_LABELS,
  WEEKLY_MASTERY_LABELS,
  type ErrorCode,
  type TrackerReportSyncResponse,
} from '@/types';
import {
  formatMissionDisplayLabel,
  getMissionsPerWeek,
  isDailyModeWeek,
} from '@/utils/scheduleGenerator';
import { ATTENDANCE_STATUS_META, formatIndonesianDate } from '@/utils/timeFormat';

const ALL_ERROR_CODES: ErrorCode[] = ['K', 'P', 'T', 'B'];

export const TutorWorkspacePage: React.FC = () => {
  const { weekNumber: weekParam } = useParams();
  const navigate = useNavigate();

  const {
    store,
    activeStudent,
    checkInAttendance,
    getWeekProgress,
    toggleChecklistItem,
    updateQuestionStatus,
    bulkMarkRemainingCarryOver,
    updateWeekMeta,
    getCarryOverEntries,
  } = useTutor();

  const parsedWeek = Number(weekParam);
  const selectedWeek =
    Number.isInteger(parsedWeek) && parsedWeek >= 1 && parsedWeek <= 15 ? parsedWeek : 1;

  const [activeSetTab, setActiveSetTab] = useState<'SET_A' | 'SET_B' | 'BOTH'>('SET_A');
  const [openNoteItemId, setOpenNoteItemId] = useState<string | null>(null);
  const [makeupOpen, setMakeupOpen] = useState(false);
  const [weekWebSync, setWeekWebSync] = useState<TrackerReportSyncResponse | null>(null);

  const template = useMemo(() => getRppWeekTemplate(selectedWeek), [selectedWeek]);
  const progress = getWeekProgress(activeStudent.studentId, selectedWeek);
  const carryOverEntries = getCarryOverEntries(activeStudent.studentId);

  // Semua sesi kehadiran fisik (1-to-Many: reguler + susulan) yang tertaut ke minggu ini
  const linkedAttendances = useMemo(() => {
    return store.attendanceRecords
      .filter(
        (r) =>
          r.studentId === activeStudent.studentId && r.linkedWeekNumber === selectedWeek,
      )
      .sort((a, b) => (a.actualDate || a.scheduledDate).localeCompare(b.actualDate || b.scheduledDate));
  }, [store.attendanceRecords, activeStudent.studentId, selectedWeek]);

  // Tarik sinkronisasi 4 Misi Web Master untuk minggu ini
  useEffect(() => {
    let mounted = true;
    gasApi
      .getTrackerAndReportSync({
        studentId: activeStudent.studentId,
        weeks: [selectedWeek],
      })
      .then((res) => {
        if (mounted && res.ok && res.data) {
          setWeekWebSync(res.data);
        }
      });
    return () => {
      mounted = false;
    };
  }, [activeStudent.studentId, selectedWeek]);

  const handleSelectWeek = (wk: number) => {
    navigate(`/tutor/rpp/${wk}`);
  };

  const handleResolveFromBanner = (
    entry: CarryOverEntry,
    result: 'correct' | 'wrong_discussed',
  ) => {
    const attendedToday = linkedAttendances.find(
      (a) =>
        a.status === 'hadir' || a.status === 'hadir_terlambat' || a.status === 'sesi_susulan',
    );
    updateQuestionStatus({
      studentId: activeStudent.studentId,
      weekNumber: entry.weekNumber,
      setType: entry.setType,
      questionNumber: entry.questionNumber,
      status: 'resolved_later',
      resolvedResult: result,
      resolvedInWeek: selectedWeek,
      resolvedAttendanceId: attendedToday?.id,
      resolvedDate: new Date().toISOString().slice(0, 10),
    });
  };

  const toggleErrorCode = (code: ErrorCode) => {
    const exists = progress.dominantErrors.includes(code);
    const next = exists
      ? progress.dominantErrors.filter((c) => c !== code)
      : [...progress.dominantErrors, code];
    updateWeekMeta(activeStudent.studentId, selectedWeek, { dominantErrors: next });
  };

  const checkedCount = progress.checkedItemIds.length;
  const totalChecklistCount = template.checklistItems.length;
  const primaryScheduled = linkedAttendances.find((a) => a.status === 'scheduled');
  const weekMissions = weekWebSync?.missionsByWeek[selectedWeek] ?? [];
  const weekSummary = weekWebSync?.weeklySummaries.find((w) => w.weekNumber === selectedWeek);

  const sessionStatusBadge =
    progress.sessionStatus === 'COMPLETED'
      ? { label: 'Tuntas 100%', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' }
      : progress.sessionStatus === 'PARTIAL_CARRY_OVER'
        ? { label: 'Berjalan / Parsial', cls: 'bg-purple-100 text-purple-800 border-purple-200' }
        : { label: 'Belum Mulai', cls: 'bg-slate-100 text-slate-600 border-slate-200' };

  return (
    <div className="space-y-5">
      {/* Week Picker Strip (Minggu 1–7 Fase 1 | Minggu 8–15 Fase 2) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: activeStudent.accentColor }}
            />
            <span className="text-xs font-extrabold text-slate-900">
              Navigasi RPP 15 Minggu — {activeStudent.name}
            </span>
          </div>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${sessionStatusBadge.cls}`}
          >
            Status Mgg {selectedWeek}: {sessionStatusBadge.label}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {RPP_WEEK_TEMPLATES.map((w) => {
            const p = getWeekProgress(activeStudent.studentId, w.weekNumber);
            const active = w.weekNumber === selectedWeek;
            const isF1 = w.phase === 'FASE_1_KONSEP';
            const dotColor =
              p.sessionStatus === 'COMPLETED'
                ? 'bg-emerald-500'
                : p.sessionStatus === 'PARTIAL_CARRY_OVER'
                  ? 'bg-purple-500'
                  : 'bg-slate-300';

            return (
              <button
                key={w.weekNumber}
                type="button"
                onClick={() => handleSelectWeek(w.weekNumber)}
                title={`Minggu ${w.weekNumber}: ${w.title}`}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? isF1
                      ? 'border-brand-navy bg-brand-navy text-white shadow-xs'
                      : 'border-brand-amber bg-brand-amber text-white shadow-xs'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${active ? 'bg-white' : dotColor}`} />
                M{w.weekNumber}
              </button>
            );
          })}
        </div>
      </div>

      {/* MAIN SPLIT-SCREEN LAYOUT (lg:grid-cols-12) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* KOLOM KIRI (5 kolom): Dokumen RPP + Countdown 75' Fase 2 */}
        <div className="lg:col-span-5">
          <RppReferencePanel
            template={template}
            onRecordSimulationDuration={(minutes) =>
              updateWeekMeta(activeStudent.studentId, selectedWeek, {
                setADurationMinutes: minutes,
              })
            }
          />
        </div>

        {/* KOLOM KANAN (7 kolom): Mini-Bar Absensi, Banner Carry-Over, Checklist, Grid Soal, Evaluasi */}
        <div className="space-y-5 lg:col-span-7">
          {/* 1. Mini-Bar Sinkronisasi Absensi (1-to-Many) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarCheck className="h-4 w-4 text-brand-navy" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  Sinkronisasi Absensi Minggu {selectedWeek} ({linkedAttendances.length} Pertemuan)
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {primaryScheduled && (
                  <button
                    type="button"
                    onClick={() =>
                      checkInAttendance(primaryScheduled.id, { status: 'hadir' })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    Check-In Hadir Sekarang
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMakeupOpen(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-[11px] font-bold text-purple-800 hover:bg-purple-100"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />+ Tambah Sesi Susulan
                </button>
              </div>
            </div>

            {linkedAttendances.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {linkedAttendances.map((att) => {
                  const meta = ATTENDANCE_STATUS_META[att.status];
                  return (
                    <div
                      key={att.id}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                    >
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <span className="font-bold text-slate-800">
                        {formatIndonesianDate(att.actualDate || att.scheduledDate)}
                      </span>
                      <span className="text-slate-500">
                        {att.actualStartTime || att.scheduledStartTime}
                        {att.actualEndTime ? `–${att.actualEndTime}` : ''} ({att.actualDurationMinutes ?? 120}&apos;)
                      </span>
                      {att.sessionType === 'SUSULAN_CARRY_OVER' && (
                        <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-800">
                          Susulan
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                Belum ada sesi tertaut. Gunakan menu Jadwal &amp; Absensi atau tombol Tambah Sesi
                Susulan.
              </p>
            )}
          </div>

          {/* 2. Banner Otomatis Antrean Carry-Over dari Minggu Sebelumnya */}
          <CarryOverBanner
            currentWeekNumber={selectedWeek}
            entries={carryOverEntries}
            onResolve={handleResolveFromBanner}
          />

          {/* 3. Checklist Materi, Miskonsepsi, & Debriefing Interaktif + Catatan Mini */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {template.phase === 'FASE_1_KONSEP'
                    ? 'Checklist Materi Konsep & Pelurusan Miskonsepsi'
                    : 'Checklist Eksekusi Simulasi & Debriefing Taktis'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Centang poin yang sudah tuntas tersampaikan · Klik ikon catatan untuk catatan mini
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-700 border border-emerald-200">
                {checkedCount}/{totalChecklistCount} Tuntas
              </span>
            </div>

            <div className="mt-3 space-y-2">
              {template.checklistItems.map((item) => {
                const checked = progress.checkedItemIds.includes(item.id);
                const noteVal = progress.itemNotes[item.id] ?? '';
                const noteOpen = openNoteItemId === item.id || noteVal.length > 0;

                const catBadge =
                  item.category === 'KONSEP'
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                    : item.category === 'MISKONSEPSI'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200';

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-2.5 transition ${
                      checked
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          toggleChecklistItem(activeStudent.studentId, selectedWeek, item.id)
                        }
                        className="flex flex-1 items-start gap-2.5 text-left"
                      >
                        {checked ? (
                          <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        )}
                        <div className="space-y-1">
                          <span
                            className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${catBadge}`}
                          >
                            {item.category}
                          </span>
                          <div
                            className={`text-xs ${
                              checked ? 'text-slate-700 font-medium' : 'text-slate-800 font-semibold'
                            }`}
                          >
                            <MathRenderer text={item.text} inline />
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setOpenNoteItemId(openNoteItemId === item.id ? null : item.id)
                        }
                        className={`shrink-0 rounded-lg p-1.5 transition ${
                          noteVal
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'
                        }`}
                        title="Catatan mini sub-konsep"
                      >
                        <MessageSquareText className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {noteOpen && (
                      <div className="mt-2 pl-6">
                        <input
                          type="text"
                          value={noteVal}
                          onChange={(e) =>
                            updateWeekMeta(activeStudent.studentId, selectedWeek, {
                              itemNote: { itemId: item.id, note: e.target.value },
                            })
                          }
                          placeholder="Catatan mini (misal: masih ragu pada pangkat negatif)..."
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-400 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4. Interactive Question Grid (Set A 30 & Set B 20) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSetTab('SET_A')}
                className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                  activeSetTab === 'SET_A'
                    ? 'bg-brand-navy text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Set A — Sesi Tatap Muka (30 Soal)
              </button>
              <button
                type="button"
                onClick={() => setActiveSetTab('SET_B')}
                className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                  activeSetTab === 'SET_B'
                    ? 'bg-brand-navy text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Set B — PR Mandiri (20 Soal)
              </button>
              <button
                type="button"
                onClick={() => setActiveSetTab('BOTH')}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  activeSetTab === 'BOTH'
                    ? 'bg-slate-800 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                Tampilkan Keduanya
              </button>
            </div>

            {(activeSetTab === 'SET_A' || activeSetTab === 'BOTH') && (
              <QuestionGridTracker
                setType="SET_A"
                title={`Tracker Soal Set A — Minggu ${selectedWeek} (30 Butir)`}
                weekNumber={selectedWeek}
                questions={progress.setAQuestions}
                scaffolding={template.scaffoldingSummary.setA}
                onUpdateQuestion={(p) =>
                  updateQuestionStatus({
                    studentId: activeStudent.studentId,
                    weekNumber: selectedWeek,
                    setType: 'SET_A',
                    ...p,
                  })
                }
                onBulkCarryOver={(fromNumber) =>
                  bulkMarkRemainingCarryOver(
                    activeStudent.studentId,
                    selectedWeek,
                    'SET_A',
                    fromNumber,
                  )
                }
              />
            )}

            {(activeSetTab === 'SET_B' || activeSetTab === 'BOTH') && (
              <QuestionGridTracker
                setType="SET_B"
                title={`Tracker Soal Set B (PR) — Minggu ${selectedWeek} (20 Butir)`}
                weekNumber={selectedWeek}
                questions={progress.setBQuestions}
                scaffolding={template.scaffoldingSummary.setB}
                onUpdateQuestion={(p) =>
                  updateQuestionStatus({
                    studentId: activeStudent.studentId,
                    weekNumber: selectedWeek,
                    setType: 'SET_B',
                    ...p,
                  })
                }
                onBulkCarryOver={(fromNumber) =>
                  bulkMarkRemainingCarryOver(
                    activeStudent.studentId,
                    selectedWeek,
                    'SET_B',
                    fromNumber,
                  )
                }
              />
            )}
          </div>

          {/* 5. Log Evaluasi Sesi (Durasi, Error Code K/P/T/B, Catatan Tutor & Orang Tua) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">
              Log Evaluasi Sesi &amp; Catatan Laporan Orang Tua
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Durasi Aktual Pengerjaan Set A (Menit)
                </label>
                <input
                  type="number"
                  min={0}
                  max={180}
                  placeholder={`Target: ${template.setATargetMinutes} mnt`}
                  value={progress.setADurationMinutes ?? ''}
                  onChange={(e) =>
                    updateWeekMeta(activeStudent.studentId, selectedWeek, {
                      setADurationMinutes: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Dominasi Kesalahan (K / P / T / B)
                </label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {ALL_ERROR_CODES.map((code) => {
                    const active = progress.dominantErrors.includes(code);
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => toggleErrorCode(code)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                          active
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {ERROR_CODE_LABELS[code]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Catatan Lapangan Tutor (Internal)
                </label>
                <textarea
                  rows={3}
                  value={progress.tutorNote}
                  onChange={(e) =>
                    updateWeekMeta(activeStudent.studentId, selectedWeek, {
                      tutorNote: e.target.value,
                    })
                  }
                  placeholder="Catatan teknis tindak lanjut sesi berikutnya..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Ringkasan Ramah Orang Tua (Tampil di Laporan PDF)
                </label>
                <textarea
                  rows={3}
                  value={progress.parentNote}
                  onChange={(e) =>
                    updateWeekMeta(activeStudent.studentId, selectedWeek, {
                      parentNote: e.target.value,
                    })
                  }
                  placeholder="Ringkasan perkembangan & apresiasi yang terbaca jelas oleh orang tua..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          {/* 6. Panel Sinkronisasi Read-Only Web Master Siswa (Dinamis 6 Misi W1-2 / 7 Hari W3-15) */}
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-amber-500" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-950">
                  Sinkronisasi Portal Web Master Siswa — {weekMissions.length || getMissionsPerWeek(selectedWeek)}{' '}
                  {isDailyModeWeek(selectedWeek) ? 'Hari' : 'Misi'} Minggu {selectedWeek}
                </h3>
              </div>
              {weekSummary && (
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
                  <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                  {WEEKLY_MASTERY_LABELS[weekSummary.weeklyAdaptiveLevel]}
                </span>
              )}
            </div>

            <div
              className={`mt-3 grid grid-cols-2 gap-2 ${
                weekMissions.length >= 7
                  ? 'sm:grid-cols-4 lg:grid-cols-7'
                  : weekMissions.length >= 5
                    ? 'sm:grid-cols-3 lg:grid-cols-6'
                    : 'sm:grid-cols-4'
              }`}
            >
              {weekMissions.map((m) => (
                <div
                  key={m.missionCode}
                  className="rounded-xl border border-indigo-100 bg-white p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900">
                      {formatMissionDisplayLabel(m.weekNumber, m.missionNumber)}
                    </span>
                    <span className="text-[10px] font-bold text-slate-500">
                      {m.answeredCount}/{m.totalQuestions}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[10px] font-semibold text-indigo-700">
                    {m.status}
                  </p>
                  {m.scorePercent !== undefined && (
                    <p className="mt-0.5 text-[11px] font-extrabold text-emerald-700">
                      Skor {m.scorePercent}% · {m.endAdaptiveLevel}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <AddMakeupSessionModal
        key={`ws-makeup-${activeStudent.studentId}-${selectedWeek}-${makeupOpen}`}
        open={makeupOpen}
        defaultStudentId={activeStudent.studentId}
        defaultWeekNumber={selectedWeek}
        onClose={() => setMakeupOpen(false)}
      />
    </div>
  );
};
