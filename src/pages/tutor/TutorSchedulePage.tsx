import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Edit3,
  PlayCircle,
  RefreshCw,
  Table2,
} from 'lucide-react';
import { AddMakeupSessionModal } from '@/components/tutor/AddMakeupSessionModal';
import { AttendanceEditModal } from '@/components/tutor/AttendanceEditModal';
import { CalendarGridView } from '@/components/tutor/CalendarGridView';
import { useTutor } from '@/context/TutorContext';
import { getRppWeekTemplate } from '@/data/rppSeed';
import type { AttendanceRecord } from '@/types';
import {
  ATTENDANCE_STATUS_META,
  DAY_OF_WEEK_LABELS,
  formatIndonesianDate,
} from '@/utils/timeFormat';

export const TutorSchedulePage: React.FC = () => {
  const navigate = useNavigate();
  const {
    store,
    students,
    activeStudent,
    setActiveStudentId,
    conflicts,
    generate15WeekSchedule,
    checkInAttendance,
  } = useTutor();

  const [viewMode, setViewMode] = useState<'CALENDAR' | 'TABLE'>('CALENDAR');
  const [studentFilter, setStudentFilter] = useState<string>('ALL');
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [makeupOpen, setMakeupOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const studentMap = useMemo(() => {
    const m = new Map(students.map((s) => [s.studentId, s]));
    return m;
  }, [students]);

  const filteredRecords = useMemo(() => {
    const base =
      studentFilter === 'ALL'
        ? store.attendanceRecords
        : store.attendanceRecords.filter((r) => r.studentId === studentFilter);

    return [...base].sort((a, b) => {
      const da = `${a.actualDate || a.scheduledDate}T${a.actualStartTime || a.scheduledStartTime}`;
      const db = `${b.actualDate || b.scheduledDate}T${b.actualStartTime || b.scheduledStartTime}`;
      return da.localeCompare(db);
    });
  }, [store.attendanceRecords, studentFilter]);

  const tableSummary = useMemo(() => {
    const attended = filteredRecords.filter(
      (r) =>
        r.status === 'hadir' || r.status === 'hadir_terlambat' || r.status === 'sesi_susulan',
    );
    const totalMinutes = attended.reduce((acc, r) => acc + (r.actualDurationMinutes ?? 120), 0);
    const reschedules = filteredRecords.filter((r) => r.status === 'reschedule').length;
    const makeups = filteredRecords.filter((r) => r.sessionType === 'SUSULAN_CARRY_OVER').length;
    return {
      attendedCount: attended.length,
      totalHours: Number((totalMinutes / 60).toFixed(1)),
      reschedules,
      makeups,
    };
  }, [filteredRecords]);

  const handleGenerate15Weeks = (studentId: string) => {
    const stu = studentMap.get(studentId);
    if (!stu) return;
    generate15WeekSchedule(studentId, true);
    setToastMsg(
      `Jadwal 15 minggu otomatis untuk ${stu.name} (${DAY_OF_WEEK_LABELS[stu.routineSchedule.dayOfWeek]} ${stu.routineSchedule.startTime} mulai ${formatIndonesianDate(stu.routineSchedule.programStartDate)}) berhasil diperbarui.`,
    );
  };

  const handleOpenWorkspace = (studentId: string, weekNumber: number) => {
    setActiveStudentId(studentId);
    navigate(`/tutor/rpp/${weekNumber}`);
  };

  const handleQuickCheckIn = (rec: AttendanceRecord) => {
    checkInAttendance(rec.id, {
      status: rec.sessionType === 'SUSULAN_CARRY_OVER' ? 'sesi_susulan' : 'hadir',
    });
    handleOpenWorkspace(rec.studentId, rec.linkedWeekNumber);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Jadwal, Kalender Gabungan &amp; Absensi Les
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola jadwal rutin 15 minggu kedua siswa, catat 6 status absensi aktual, sesi susulan
            1-to-Many, dan deteksi bentrok waktu otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleGenerate15Weeks(activeStudent.studentId)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5 text-brand-navy" />
            Generate Jadwal 15 Minggu ({activeStudent.name})
          </button>

          <button
            type="button"
            onClick={() => setMakeupOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-purple-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-purple-800"
          >
            <CalendarPlus className="h-4 w-4" />
            + Tambah Sesi Susulan
          </button>
        </div>
      </div>

      {/* Feedback Toast */}
      {toastMsg && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{toastMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-emerald-700 underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Conflict Detector Banner */}
      {conflicts.length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-xs">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="space-y-1">
              <p className="text-sm font-extrabold text-amber-950">
                Conflict Detector: Ditemukan {conflicts.length} Bentrok Jadwal Lintas Siswa!
              </p>
              <ul className="list-disc pl-4 text-xs font-medium text-amber-900 space-y-1">
                {conflicts.map((c, idx) => (
                  <li key={idx}>{c.message}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Quick Routine Generator Bar per Student */}
      <div className="grid gap-3 sm:grid-cols-2">
        {students.map((stu) => (
          <div
            key={stu.studentId}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs"
          >
            <div className="flex items-center gap-2.5">
              <span
                className="h-3.5 w-3.5 rounded-full"
                style={{ backgroundColor: stu.accentColor }}
              />
              <div>
                <p className="text-xs font-extrabold text-slate-900">{stu.name}</p>
                <p className="text-[11px] text-slate-500">
                  Rutin {DAY_OF_WEEK_LABELS[stu.routineSchedule.dayOfWeek]},{' '}
                  {stu.routineSchedule.startTime} WIB ({stu.routineSchedule.durationMinutes} mnt) ·
                  Mulai {formatIndonesianDate(stu.routineSchedule.programStartDate)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleGenerate15Weeks(stu.studentId)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
            >
              Generate 15 Mgg
            </button>
          </div>
        ))}
      </div>

      {/* Filter & View Switcher Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        {/* Student Filter */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStudentFilter('ALL')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              studentFilter === 'ALL'
                ? 'bg-brand-navy text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Semua Siswa ({store.attendanceRecords.length})
          </button>
          {students.map((stu) => {
            const active = studentFilter === stu.studentId;
            return (
              <button
                key={stu.studentId}
                type="button"
                onClick={() => setStudentFilter(stu.studentId)}
                style={active ? { backgroundColor: stu.accentColor, color: '#ffffff' } : undefined}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  active ? 'shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${active ? 'bg-white' : ''}`}
                  style={!active ? { backgroundColor: stu.accentColor } : undefined}
                />
                {stu.name}
              </button>
            );
          })}
        </div>

        {/* View Toggle */}
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setViewMode('CALENDAR')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              viewMode === 'CALENDAR'
                ? 'bg-white text-brand-navy shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Kalender Gabungan
          </button>
          <button
            type="button"
            onClick={() => setViewMode('TABLE')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              viewMode === 'TABLE'
                ? 'bg-white text-brand-navy shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            Tabel Log Absensi
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-bold uppercase text-slate-400">Sesi Hadir / Susulan</p>
          <p className="mt-1 text-xl font-extrabold text-emerald-700">
            {tableSummary.attendedCount} Sesi
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-bold uppercase text-slate-400">Total Jam Aktual</p>
          <p className="mt-1 text-xl font-extrabold text-brand-navy">
            {tableSummary.totalHours} Jam
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-bold uppercase text-slate-400">Reschedule</p>
          <p className="mt-1 text-xl font-extrabold text-blue-700">
            {tableSummary.reschedules} Sesi
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-bold uppercase text-slate-400">Sesi Susulan</p>
          <p className="mt-1 text-xl font-extrabold text-purple-700">
            {tableSummary.makeups} Sesi
          </p>
        </div>
      </div>

      {/* Main View */}
      {viewMode === 'CALENDAR' ? (
        <CalendarGridView
          records={filteredRecords}
          students={students}
          conflicts={conflicts}
          onSelectRecord={(rec) => setEditingRecord(rec)}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Siswa</th>
                  <th className="px-4 py-3">Minggu RPP</th>
                  <th className="px-4 py-3">Tanggal &amp; Jam Aktual</th>
                  <th className="px-4 py-3">Durasi / Terlambat</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Catatan / Histori</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((rec) => {
                  const stu = studentMap.get(rec.studentId);
                  const rpp = getRppWeekTemplate(rec.linkedWeekNumber);
                  const meta = ATTENDANCE_STATUS_META[rec.status];
                  const isConflict = conflicts.some(
                    (c) => c.recordA.id === rec.id || c.recordB.id === rec.id,
                  );

                  return (
                    <tr
                      key={rec.id}
                      className={isConflict ? 'bg-amber-50/70' : 'hover:bg-slate-50/80'}
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-2 font-bold text-slate-900">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: stu?.accentColor ?? '#4F46E5' }}
                          />
                          {stu?.name ?? rec.studentId}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-slate-900">
                            Mgg {rec.linkedWeekNumber}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              rec.sessionType === 'SUSULAN_CARRY_OVER'
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {rec.sessionType === 'SUSULAN_CARRY_OVER' ? 'Susulan' : 'Reguler'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">
                          {rpp.title}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {rec.rescheduledFromDate && (
                          <p className="text-[11px] text-slate-400 line-through">
                            Asal: {formatIndonesianDate(rec.rescheduledFromDate)}
                          </p>
                        )}
                        <p className="font-bold text-slate-900">
                          {formatIndonesianDate(rec.actualDate || rec.scheduledDate)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {rec.actualStartTime || rec.scheduledStartTime}
                          {rec.actualEndTime ? ` – ${rec.actualEndTime}` : ''} WIB
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-semibold text-slate-800">
                          {rec.actualDurationMinutes ?? 120} mnt
                        </p>
                        {rec.status === 'hadir_terlambat' && (rec.lateMinutes ?? 0) > 0 && (
                          <p className="text-[11px] font-bold text-amber-700">
                            Terlambat {rec.lateMinutes} mnt
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 max-w-[220px]">
                        <p className="text-[11px] text-slate-600 line-clamp-2">
                          {rec.reasonOrNote || '—'}
                        </p>
                        {isConflict && (
                          <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-700">
                            <AlertTriangle className="h-3 w-3" />
                            Bentrok Jadwal
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleQuickCheckIn(rec)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <PlayCircle className="h-3.5 w-3.5" />
                            Check-In
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingRecord(rec)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modals */}
      {editingRecord && (
        <AttendanceEditModal
          key={editingRecord.id}
          record={editingRecord}
          onClose={() => setEditingRecord(null)}
          onOpenWorkspace={handleOpenWorkspace}
        />
      )}

      <AddMakeupSessionModal
        key={`makeup-${activeStudent.studentId}-${makeupOpen}`}
        open={makeupOpen}
        defaultStudentId={activeStudent.studentId}
        onClose={() => setMakeupOpen(false)}
      />
    </div>
  );
};
