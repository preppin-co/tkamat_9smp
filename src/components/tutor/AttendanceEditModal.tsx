import React, { useMemo, useState } from 'react';
import { AlertTriangle, BookOpenCheck, Save, Trash2, X } from 'lucide-react';
import { useTutor } from '@/context/TutorContext';
import { getRppWeekTemplate } from '@/data/rppSeed';
import { computeEndTime } from '@/services/tutorStorage';
import type { AttendanceRecord, AttendanceStatus } from '@/types';
import { detectScheduleConflicts } from '@/utils/scheduleGenerator';
import { ATTENDANCE_STATUS_META, formatIndonesianDate } from '@/utils/timeFormat';

interface AttendanceEditModalProps {
  record: AttendanceRecord | null;
  onClose: () => void;
  onOpenWorkspace: (studentId: string, weekNumber: number) => void;
}

const ALL_STATUSES: AttendanceStatus[] = [
  'scheduled',
  'hadir',
  'hadir_terlambat',
  'reschedule',
  'izin_sakit',
  'sesi_susulan',
];

export const AttendanceEditModal: React.FC<AttendanceEditModalProps> = ({
  record,
  onClose,
  onOpenWorkspace,
}) => {
  const { store, students, updateAttendanceRecord, deleteAttendanceRecord } = useTutor();

  const [status, setStatus] = useState<AttendanceStatus>(record?.status ?? 'scheduled');
  const [actualDate, setActualDate] = useState<string>(
    record?.actualDate || record?.scheduledDate || '',
  );
  const [actualStartTime, setActualStartTime] = useState<string>(
    record?.actualStartTime || record?.scheduledStartTime || '16:00',
  );
  const [actualDurationMinutes, setActualDurationMinutes] = useState<number>(
    record?.actualDurationMinutes ?? 120,
  );
  const [lateMinutes, setLateMinutes] = useState<number>(record?.lateMinutes ?? 15);
  const [reasonOrNote, setReasonOrNote] = useState<string>(record?.reasonOrNote ?? '');
  const [shiftSubsequentBy7Days, setShiftSubsequentBy7Days] = useState<boolean>(false);

  const studentNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of students) map[s.studentId] = s.name;
    return map;
  }, [students]);

  const previewConflicts = useMemo(() => {
    if (!record) return [];
    const simulatedRecord: AttendanceRecord = {
      ...record,
      status,
      actualDate,
      actualStartTime,
      actualDurationMinutes,
    };
    const simulatedAll = store.attendanceRecords.map((r) =>
      r.id === record.id ? simulatedRecord : r,
    );
    return detectScheduleConflicts(simulatedAll, studentNameMap).filter(
      (c) => c.recordA.id === record.id || c.recordB.id === record.id,
    );
  }, [
    record,
    status,
    actualDate,
    actualStartTime,
    actualDurationMinutes,
    store.attendanceRecords,
    studentNameMap,
  ]);

  if (!record) return null;

  const student = students.find((s) => s.studentId === record.studentId);
  const rpp = getRppWeekTemplate(record.linkedWeekNumber);
  const computedEnd = computeEndTime(actualStartTime, actualDurationMinutes);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateAttendanceRecord(record.id, {
      status,
      actualDate,
      actualStartTime,
      actualEndTime: computedEnd,
      actualDurationMinutes,
      lateMinutes: status === 'hadir_terlambat' ? lateMinutes : 0,
      reasonOrNote,
      shiftSubsequentBy7Days: status === 'izin_sakit' ? shiftSubsequentBy7Days : false,
    });
    onClose();
  };

  const handleSaveAndOpenRpp = () => {
    const nextStatus: AttendanceStatus =
      status === 'scheduled'
        ? record.sessionType === 'SUSULAN_CARRY_OVER'
          ? 'sesi_susulan'
          : 'hadir'
        : status;
    updateAttendanceRecord(record.id, {
      status: nextStatus,
      actualDate,
      actualStartTime,
      actualEndTime: computedEnd,
      actualDurationMinutes,
      lateMinutes: nextStatus === 'hadir_terlambat' ? lateMinutes : 0,
      reasonOrNote,
    });
    onClose();
    onOpenWorkspace(record.studentId, record.linkedWeekNumber);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4 text-white"
          style={{ backgroundColor: student?.accentColor ?? '#1B365D' }}
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white/80">
              {student?.name} ·{' '}
              {record.sessionType === 'SUSULAN_CARRY_OVER' ? 'Sesi Susulan' : 'Sesi Reguler'}
            </p>
            <h2 className="text-base font-extrabold">
              Minggu {rpp.weekNumber} — {rpp.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-6">
          {/* Live Conflict Detector Warning */}
          {previewConflicts.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-extrabold">Peringatan Bentrok Jadwal Terdeteksi!</p>
                {previewConflicts.map((c, idx) => (
                  <p key={idx} className="mt-0.5">
                    {c.message}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* 6 Status Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700">Status Kehadiran (6 Status)</label>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ALL_STATUSES.map((st) => {
                const meta = ATTENDANCE_STATUS_META[st];
                const active = status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      active
                        ? 'border-brand-navy bg-brand-navy text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${active ? 'bg-white' : meta.dotClass}`}
                    />
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Info Tanggal Asal jika Reschedule */}
          {(status === 'reschedule' || record.rescheduledFromDate) && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
              Tanggal jadwal awal tercatat:{' '}
              <strong>
                {formatIndonesianDate(record.rescheduledFromDate || record.scheduledDate)}
              </strong>{' '}
              (histori disimpan otomatis untuk transparansi Laporan Orang Tua).
            </div>
          )}

          {/* Date, Start Time, Duration */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-slate-700">
                {status === 'reschedule' ? 'Tanggal Pengganti' : 'Tanggal Aktual'}
              </label>
              <input
                type="date"
                value={actualDate}
                onChange={(e) => setActualDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Jam Mulai</label>
              <input
                type="time"
                value={actualStartTime}
                onChange={(e) => setActualStartTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Durasi Riil (Menit)
              </label>
              <input
                type="number"
                min={30}
                max={300}
                step={5}
                value={actualDurationMinutes}
                onChange={(e) => setActualDurationMinutes(Number(e.target.value) || 120)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="mt-0.5 text-[11px] text-slate-500">Selesai: {computedEnd} WIB</p>
            </div>
          </div>

          {/* Menit Keterlambatan */}
          {status === 'hadir_terlambat' && (
            <div>
              <label className="block text-xs font-bold text-amber-800">
                Keterlambatan (Menit)
              </label>
              <input
                type="number"
                min={1}
                max={120}
                value={lateMinutes}
                onChange={(e) => setLateMinutes(Number(e.target.value) || 0)}
                className="mt-1 w-40 rounded-xl border border-amber-300 bg-amber-50/50 px-3 py-2 text-sm font-bold text-amber-900"
              />
            </div>
          )}

          {/* Geser +7 Hari saat Izin/Sakit */}
          {status === 'izin_sakit' && record.sessionType === 'REGULER' && (
            <label className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 cursor-pointer">
              <input
                type="checkbox"
                checked={shiftSubsequentBy7Days}
                onChange={(e) => setShiftSubsequentBy7Days(e.target.checked)}
                className="mt-0.5 rounded border-rose-300 text-rose-600"
              />
              <span>
                <strong>Geser Jadwal Minggu Berikutnya (+7 Hari):</strong> Secara otomatis
                memundurkan jadwal reguler Minggu {record.linkedWeekNumber + 1} s.d. 15 agar
                estimasi tanggal selesai program tetap akurat.
              </span>
            </label>
          )}

          {/* Alasan / Catatan */}
          <div>
            <label className="block text-xs font-bold text-slate-700">
              Alasan / Catatan Pertemuan (Tampil di Rekap Absensi PDF)
            </label>
            <textarea
              rows={2}
              value={reasonOrNote}
              onChange={(e) => setReasonOrNote(e.target.value)}
              placeholder="Contoh: Reschedule dari Selasa ke Rabu karena kegiatan sekolah / fokus menuntaskan 8 soal carry-over..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
            <div>
              {record.sessionType === 'SUSULAN_CARRY_OVER' && (
                <button
                  type="button"
                  onClick={() => {
                    deleteAttendanceRecord(record.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus Susulan
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSaveAndOpenRpp}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
              >
                <BookOpenCheck className="h-4 w-4" />
                Check-In &amp; Buka RPP
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-navy px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-brand-navyDark"
              >
                <Save className="h-4 w-4" />
                Simpan Perubahan
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
