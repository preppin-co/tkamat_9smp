import { addDays, addHours, addMinutes, format } from 'date-fns';
import { RPP_WEEK_TEMPLATES } from '@/data/rppSeed';
import type {
  AttendanceRecord,
  MissionNumber,
  ScheduleConflict,
  SheetMissionScheduleRow,
  SheetStudentRow,
  StudentProfile,
} from '@/types';

/**
 * Memformat kode misi kanonis: "W01-M1" .. "W15-M4"
 */
export function formatMissionCode(weekNumber: number, missionNumber: MissionNumber): string {
  return `W${String(weekNumber).padStart(2, '0')}-M${missionNumber}`;
}

/**
 * Menghasilkan 60 baris Tab 3_Mission_Schedule untuk 1 siswa berdasarkan siklus 168 jam:
 * 4 Misi x 36 jam = 144 jam (6 hari penuh) + 24 jam buffer hari les tatap muka.
 * Misi 1 dibuka tepat setelah sesi les selesai (startTime + 120 menit).
 */
export function generate60MissionScheduleForStudent(
  student: Pick<SheetStudentRow, 'studentId' | 'programStartISO'>,
  missionDurationHours: number = 36,
  sessionDurationMinutes: number = 120,
): SheetMissionScheduleRow[] {
  const rows: SheetMissionScheduleRow[] = [];
  const baseSessionStart = new Date(student.programStartISO);
  const validBase = Number.isNaN(baseSessionStart.getTime()) ? new Date() : baseSessionStart;

  for (let week = 1; week <= 15; week += 1) {
    const rpp = RPP_WEEK_TEMPLATES[week - 1];
    const weekSessionStart = addDays(validBase, (week - 1) * 7);
    const weekMission1Open = addMinutes(weekSessionStart, sessionDurationMinutes);

    for (let m = 1; m <= 4; m += 1) {
      const missionNumber = m as MissionNumber;
      const openAt = addHours(weekMission1Open, (m - 1) * missionDurationHours);
      const deadlineAt = addHours(openAt, missionDurationHours);
      const missionCode = formatMissionCode(week, missionNumber);

      rows.push({
        scheduleId: `sch-${student.studentId}-${missionCode}`,
        studentId: student.studentId,
        weekNumber: week,
        missionNumber,
        missionCode,
        topicTitle: rpp.title,
        element: rpp.elements[0],
        openAtISO: openAt.toISOString(),
        deadlineAtISO: deadlineAt.toISOString(),
        isManualOverride: false,
      });
    }
  }

  return rows;
}

/**
 * Generator 15 Minggu Jadwal Pertemuan Rutin Tutor untuk 1 siswa.
 */
export function generate15WeekAttendanceForStudent(
  student: StudentProfile,
  nowISO: string = new Date().toISOString(),
): AttendanceRecord[] {
  const startDate = new Date(`${student.routineSchedule.programStartDate}T00:00:00`);
  const validStart = Number.isNaN(startDate.getTime()) ? new Date() : startDate;

  return RPP_WEEK_TEMPLATES.map((rpp) => {
    const dateStr = format(addDays(validStart, (rpp.weekNumber - 1) * 7), 'yyyy-MM-dd');
    return {
      id: `att-${student.studentId}-w${rpp.weekNumber}-1`,
      studentId: student.studentId,
      linkedWeekNumber: rpp.weekNumber,
      sessionType: 'REGULER',
      scheduledDate: dateStr,
      scheduledStartTime: student.routineSchedule.startTime,
      actualDurationMinutes: student.routineSchedule.durationMinutes,
      status: 'scheduled',
      updatedAt: nowISO,
    };
  });
}

function parseTimeToMinutes(hhmm: string | undefined, fallback: number = 960): number {
  if (!hhmm) return fallback;
  const parts = hhmm.split(':');
  if (parts.length < 2) return fallback;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return fallback;
  return h * 60 + m;
}

/**
 * Conflict Detector lintas siswa: mendeteksi tumpang tindih jam sesi pada tanggal efektif yang sama.
 */
export function detectScheduleConflicts(
  records: AttendanceRecord[],
  studentNameMap: Record<string, string> = {},
): ScheduleConflict[] {
  const activeRecords = records.filter((r) => r.status !== 'izin_sakit');
  const conflicts: ScheduleConflict[] = [];

  for (let i = 0; i < activeRecords.length; i += 1) {
    const a = activeRecords[i];
    const dateA = a.actualDate || a.scheduledDate;
    const startA = parseTimeToMinutes(a.actualStartTime || a.scheduledStartTime);
    const endA = startA + (a.actualDurationMinutes || 120);

    for (let j = i + 1; j < activeRecords.length; j += 1) {
      const b = activeRecords[j];
      if (a.studentId === b.studentId) continue;

      const dateB = b.actualDate || b.scheduledDate;
      if (dateA !== dateB) continue;

      const startB = parseTimeToMinutes(b.actualStartTime || b.scheduledStartTime);
      const endB = startB + (b.actualDurationMinutes || 120);

      const overlapStart = Math.max(startA, startB);
      const overlapEnd = Math.min(endA, endB);
      if (overlapEnd > overlapStart) {
        const nameA = studentNameMap[a.studentId] ?? a.studentId;
        const nameB = studentNameMap[b.studentId] ?? b.studentId;
        const timeB = b.actualStartTime || b.scheduledStartTime;
        conflicts.push({
          date: dateA,
          recordA: a,
          recordB: b,
          overlapMinutes: overlapEnd - overlapStart,
          message: `Perhatian: Jadwal ${nameA} (Mgg ${a.linkedWeekNumber}) bentrok dengan ${nameB} (Mgg ${b.linkedWeekNumber}) pada ${dateA} pukul ${timeB} (${overlapEnd - overlapStart} menit tumpang tindih).`,
        });
      }
    }
  }

  return conflicts;
}
