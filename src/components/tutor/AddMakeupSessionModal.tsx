import React, { useMemo, useState } from 'react';
import { AlertTriangle, CalendarPlus, X } from 'lucide-react';
import { useTutor } from '@/context/TutorContext';
import { RPP_WEEK_TEMPLATES } from '@/data/rppSeed';
import type { AttendanceRecord } from '@/types';
import { detectScheduleConflicts } from '@/utils/scheduleGenerator';

interface AddMakeupSessionModalProps {
  open: boolean;
  defaultStudentId: string;
  defaultWeekNumber?: number;
  onClose: () => void;
}

export const AddMakeupSessionModal: React.FC<AddMakeupSessionModalProps> = ({
  open,
  defaultStudentId,
  defaultWeekNumber = 1,
  onClose,
}) => {
  const { store, students, addMakeupSession } = useTutor();

  const [studentId, setStudentId] = useState(defaultStudentId);
  const [linkedWeekNumber, setLinkedWeekNumber] = useState(defaultWeekNumber);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('16:00');
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [reasonOrNote, setReasonOrNote] = useState('Sesi susulan penuntasan soal carry-over');
  const [markAttended, setMarkAttended] = useState(true);

  const studentNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of students) map[s.studentId] = s.name;
    return map;
  }, [students]);

  const previewConflicts = useMemo(() => {
    const tempRec: AttendanceRecord = {
      id: 'preview-makeup',
      studentId,
      linkedWeekNumber,
      sessionType: 'SUSULAN_CARRY_OVER',
      scheduledDate: date,
      scheduledStartTime: startTime,
      actualDate: date,
      actualStartTime: startTime,
      actualDurationMinutes: durationMinutes,
      status: 'sesi_susulan',
      updatedAt: '',
    };
    return detectScheduleConflicts([...store.attendanceRecords, tempRec], studentNameMap).filter(
      (c) => c.recordA.id === 'preview-makeup' || c.recordB.id === 'preview-makeup',
    );
  }, [studentId, linkedWeekNumber, date, startTime, durationMinutes, store.attendanceRecords, studentNameMap]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addMakeupSession({
      studentId,
      linkedWeekNumber,
      date,
      startTime,
      durationMinutes,
      reasonOrNote,
      markAttended,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-purple-700 px-6 py-4 text-white">
          <div className="flex items-center gap-2">
            <CalendarPlus className="h-5 w-5" />
            <div>
              <h2 className="text-base font-extrabold">Tambah Sesi Susulan (1-to-Many)</h2>
              <p className="text-xs text-purple-100">
                Pertemuan ekstra ditautkan ke Minggu RPP tertentu tanpa menggeser jadwal utama
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-purple-100 hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {previewConflicts.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-extrabold">Peringatan Bentrok Jadwal!</p>
                {previewConflicts.map((c, idx) => (
                  <p key={idx} className="mt-0.5">
                    {c.message}
                  </p>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700">Siswa</label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {students.map((s) => (
                  <option key={s.studentId} value={s.studentId}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">Tautkan ke Minggu RPP</label>
              <select
                value={linkedWeekNumber}
                onChange={(e) => setLinkedWeekNumber(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {RPP_WEEK_TEMPLATES.map((w) => (
                  <option key={w.weekNumber} value={w.weekNumber}>
                    Mgg {w.weekNumber} — {w.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-slate-700">Tanggal</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Jam Mulai</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Durasi (Menit)</label>
              <input
                type="number"
                min={30}
                max={240}
                step={15}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value) || 90)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700">Catatan Sesi Susulan</label>
            <input
              type="text"
              value={reasonOrNote}
              onChange={(e) => setReasonOrNote(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={markAttended}
              onChange={(e) => setMarkAttended(e.target.checked)}
              className="rounded border-slate-300 text-purple-600"
            />
            Langsung catat berstatus <strong>Sesi Susulan (Terlaksana)</strong> &amp; hitung jam
            belajar aktual
          </label>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-purple-700 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-purple-800"
            >
              <CalendarPlus className="h-4 w-4" />
              Simpan Sesi Susulan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
