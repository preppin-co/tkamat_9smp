import React, { useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import type { AttendanceRecord, ScheduleConflict, StudentProfile } from '@/types';
import { ATTENDANCE_STATUS_META } from '@/utils/timeFormat';

interface CalendarGridViewProps {
  records: AttendanceRecord[];
  students: StudentProfile[];
  conflicts: ScheduleConflict[];
  onSelectRecord: (record: AttendanceRecord) => void;
}

const WEEKDAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export const CalendarGridView: React.FC<CalendarGridViewProps> = ({
  records,
  students,
  conflicts,
  onSelectRecord,
}) => {
  const [mode, setMode] = useState<'MONTH' | 'WEEK'>('MONTH');
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());

  const studentMap = useMemo(() => {
    const map = new Map<string, StudentProfile>();
    for (const s of students) map.set(s.studentId, s);
    return map;
  }, [students]);

  const conflictRecordIds = useMemo(() => {
    const ids = new Set<string>();
    for (const c of conflicts) {
      ids.add(c.recordA.id);
      ids.add(c.recordB.id);
    }
    return ids;
  }, [conflicts]);

  const recordsByDate = useMemo(() => {
    const map = new Map<string, AttendanceRecord[]>();
    for (const rec of records) {
      const effectiveDate = rec.actualDate || rec.scheduledDate;
      const list = map.get(effectiveDate) ?? [];
      list.push(rec);
      map.set(effectiveDate, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) =>
        (a.actualStartTime || a.scheduledStartTime).localeCompare(
          b.actualStartTime || b.scheduledStartTime,
        ),
      );
    }
    return map;
  }, [records]);

  const calendarDays = useMemo(() => {
    if (mode === 'WEEK') {
      const start = startOfWeek(cursorDate, { weekStartsOn: 1 });
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const monthStart = startOfMonth(cursorDate);
    const monthEnd = endOfMonth(cursorDate);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    const days: Date[] = [];
    let d = gridStart;
    while (d <= gridEnd) {
      days.push(d);
      d = addDays(d, 1);
    }
    return days;
  }, [cursorDate, mode]);

  const headerLabel =
    mode === 'MONTH'
      ? format(cursorDate, 'MMMM yyyy', { locale: idLocale })
      : `Minggu ${format(calendarDays[0], 'd MMM', { locale: idLocale })} – ${format(
          calendarDays[calendarDays.length - 1],
          'd MMM yyyy',
          { locale: idLocale },
        )}`;

  const handlePrev = () => {
    setCursorDate((prev) => (mode === 'MONTH' ? subMonths(prev, 1) : subWeeks(prev, 1)));
  };

  const handleNext = () => {
    setCursorDate((prev) => (mode === 'MONTH' ? addMonths(prev, 1) : addWeeks(prev, 1)));
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      {/* Calendar Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
            aria-label="Sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCursorDate(new Date())}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
            aria-label="Berikutnya"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <h3 className="ml-2 text-sm font-extrabold capitalize text-slate-900">{headerLabel}</h3>
        </div>

        <div className="flex items-center gap-3">
          {/* Student Color Legend */}
          <div className="hidden sm:flex items-center gap-3">
            {students.map((stu) => (
              <span
                key={stu.studentId}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: stu.accentColor }}
                />
                {stu.name}
              </span>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setMode('MONTH')}
              className={`rounded-md px-2.5 py-1 transition ${
                mode === 'MONTH' ? 'bg-brand-navy text-white' : 'text-slate-600'
              }`}
            >
              Bulanan
            </button>
            <button
              type="button"
              onClick={() => setMode('WEEK')}
              className={`rounded-md px-2.5 py-1 transition ${
                mode === 'WEEK' ? 'bg-brand-navy text-white' : 'text-slate-600'
              }`}
            >
              Mingguan
            </button>
          </div>
        </div>
      </div>

      {/* Weekday Header Row */}
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70">
        {WEEKDAY_HEADERS.map((d) => (
          <div
            key={d}
            className="px-2 py-2 text-center text-[11px] font-extrabold uppercase tracking-wider text-slate-500"
          >
            {d}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
        {calendarDays.map((day) => {
          const dateKey = format(day, 'yyyy-MM-dd');
          const dayRecords = recordsByDate.get(dateKey) ?? [];
          const inCurrentMonth = mode === 'WEEK' || isSameMonth(day, cursorDate);
          const today = isToday(day);

          return (
            <div
              key={dateKey}
              className={`min-h-[108px] p-1.5 sm:p-2 ${
                mode === 'WEEK' ? 'min-h-[220px]' : ''
              } ${inCurrentMonth ? 'bg-white' : 'bg-slate-50/60'}`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                    today
                      ? 'bg-brand-navy text-white'
                      : inCurrentMonth
                        ? 'text-slate-800'
                        : 'text-slate-400'
                  }`}
                >
                  {format(day, 'd')}
                </span>
                {dayRecords.length > 0 && (
                  <span className="text-[10px] font-semibold text-slate-400">
                    {dayRecords.length} sesi
                  </span>
                )}
              </div>

              <div className="mt-1.5 space-y-1.5">
                {dayRecords.map((rec) => {
                  const stu = studentMap.get(rec.studentId);
                  const accent = stu?.accentColor ?? '#4F46E5';
                  const statusMeta = ATTENDANCE_STATUS_META[rec.status];
                  const hasConflict = conflictRecordIds.has(rec.id);

                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => onSelectRecord(rec)}
                      style={{ borderLeftColor: accent }}
                      className={`w-full rounded-lg border border-l-4 px-2 py-1.5 text-left transition hover:shadow-xs ${
                        hasConflict
                          ? 'border-amber-400 bg-amber-50/90'
                          : 'border-slate-200 bg-slate-50/80 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="truncate text-[11px] font-extrabold"
                          style={{ color: accent }}
                        >
                          {stu?.name ?? rec.studentId}
                        </span>
                        {hasConflict && (
                          <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600" />
                        )}
                      </div>
                      <p className="text-[10px] font-semibold text-slate-700">
                        {rec.actualStartTime || rec.scheduledStartTime} ·{' '}
                        {rec.sessionType === 'SUSULAN_CARRY_OVER' ? 'Susulan ' : ''}Mgg{' '}
                        {rec.linkedWeekNumber}
                      </p>
                      <span
                        className={`mt-1 inline-block rounded px-1.5 py-0.5 text-[9px] font-bold border ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
