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

export interface HybridScheduleOptions {
  /** Minggu dimulainya mode PR harian 7 hari penuh (default 3) */
  dailyModeStartWeek?: number;
  /** Jumlah misi per minggu untuk Minggu 1–2 (default 6 -> 30 soal/minggu) */
  w1W2MissionsPerWeek?: number;
  /** Durasi jendela On-Time per misi untuk Minggu 1–2 dalam jam (default 24) */
  w1W2MissionDurationHours?: number;
  /** Jumlah misi harian per minggu mulai W3 (default 7 -> 35 soal/minggu) */
  w3PlusMissionsPerWeek?: number;
  /** Durasi jendela On-Time per misi mulai W3 dalam jam (default 24) */
  w3PlusMissionDurationHours?: number;
}

/**
 * Memformat kode misi kanonis: "W01-M1" .. "W02-M6" dan "W03-M1" .. "W15-M7"
 */
export function formatMissionCode(weekNumber: number, missionNumber: MissionNumber): string {
  return `W${String(weekNumber).padStart(2, '0')}-M${missionNumber}`;
}

export function isDailyModeWeek(weekNumber: number, dailyModeStartWeek: number = 3): boolean {
  return weekNumber >= dailyModeStartWeek;
}

export function getMissionsPerWeek(
  weekNumber: number,
  dailyModeStartWeek: number = 3,
  w3PlusMissionsPerWeek: number = 7,
  w1W2MissionsPerWeek: number = 6,
): number {
  if (weekNumber >= dailyModeStartWeek) {
    return Math.max(4, Math.min(7, Math.round(w3PlusMissionsPerWeek || 7)));
  }
  return Math.max(4, Math.min(7, Math.round(w1W2MissionsPerWeek || 6)));
}

export function getMissionDurationHoursForWeek(
  weekNumber: number,
  w1W2MissionDurationHours: number = 24,
  dailyModeStartWeek: number = 3,
  w3PlusMissionDurationHours: number = 24,
): number {
  return weekNumber >= dailyModeStartWeek
    ? w3PlusMissionDurationHours
    : w1W2MissionDurationHours;
}

/**
 * Label ramah siswa untuk misi:
 * - Minggu 1–2: "Misi 1".."Misi 6" / "M1".."M6"
 * - Minggu 3–15 (Mode Harian): "Hari 1".."Hari 7" / "H1".."H7"
 */
export function formatMissionDisplayLabel(
  weekNumber: number,
  missionNumber: number,
  dailyModeStartWeek: number = 3,
  style: 'LONG' | 'SHORT' = 'LONG',
): string {
  const daily = isDailyModeWeek(weekNumber, dailyModeStartWeek);
  if (style === 'SHORT') {
    return daily ? `H${missionNumber}` : `M${missionNumber}`;
  }
  return daily ? `Hari ${missionNumber}` : `Misi ${missionNumber}`;
}

/**
 * Menghasilkan jadwal misi hybrid (15 Minggu) untuk 1 siswa (CR-01 Revisi Final):
 * - Minggu 1–2 (< dailyModeStartWeek): 6 misi x 24 jam = 144 jam + 24 jam buffer hari les (= 168 jam).
 * - Minggu 3–15 (>= dailyModeStartWeek): 7 misi harian x 24 jam = 168 jam penuh per minggu.
 * Total default: 2 x 6 + 13 x 7 = 103 misi.
 */
export function generateHybridMissionScheduleForStudent(
  student: Pick<SheetStudentRow, 'studentId' | 'programStartISO'>,
  missionDurationHours: number = 24,
  sessionDurationMinutes: number = 120,
  hybridOptions: HybridScheduleOptions = {},
): SheetMissionScheduleRow[] {
  const dailyModeStartWeek = hybridOptions.dailyModeStartWeek ?? 3;
  const w1W2MissionsPerWeek = Math.max(
    4,
    Math.min(7, Math.round(hybridOptions.w1W2MissionsPerWeek ?? 6)),
  );
  const w1W2MissionDurationHours =
    hybridOptions.w1W2MissionDurationHours ?? missionDurationHours ?? 24;
  const w3PlusMissionsPerWeek = Math.max(
    4,
    Math.min(7, Math.round(hybridOptions.w3PlusMissionsPerWeek ?? 7)),
  );
  const w3PlusMissionDurationHours = hybridOptions.w3PlusMissionDurationHours ?? 24;

  const rows: SheetMissionScheduleRow[] = [];
  const baseSessionStart = new Date(student.programStartISO);
  const validBase = Number.isNaN(baseSessionStart.getTime()) ? new Date() : baseSessionStart;

  for (let week = 1; week <= 15; week += 1) {
    const rpp = RPP_WEEK_TEMPLATES[week - 1];
    const weekSessionStart = addDays(validBase, (week - 1) * 7);
    const weekMission1Open = addMinutes(weekSessionStart, sessionDurationMinutes);

    const missionsInWeek = getMissionsPerWeek(
      week,
      dailyModeStartWeek,
      w3PlusMissionsPerWeek,
      w1W2MissionsPerWeek,
    );
    const durationForWeek = getMissionDurationHoursForWeek(
      week,
      w1W2MissionDurationHours,
      dailyModeStartWeek,
      w3PlusMissionDurationHours,
    );

    for (let m = 1; m <= missionsInWeek; m += 1) {
      const missionNumber = m as MissionNumber;
      const openAt = addHours(weekMission1Open, (m - 1) * durationForWeek);
      const deadlineAt = addHours(openAt, durationForWeek);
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
 * Menggabungkan jadwal baru dengan baris lama secara AMAN (CR-01 Revisi Final):
 * - Baris lama yang memiliki `isManualOverride = true` atau sudah punya attempt TIDAK ditimpa.
 * - Jika ekspansi menambah misi baru setelah misi lama (mis. M5–M6 setelah M4 lama berdurasi 36 jam),
 *   waktu buka misi tambahan otomatis menyambung setelah `deadlineAtISO` misi sebelumnya agar tidak tumpang tindih.
 */
export function mergePreservedSchedulesWithGenerated(
  existingForStudent: SheetMissionScheduleRow[],
  generatedForStudent: SheetMissionScheduleRow[],
  attemptedCodes: Set<string>,
  w1W2DurationHours: number = 24,
  w3PlusDurationHours: number = 24,
  dailyModeStartWeek: number = 3,
): SheetMissionScheduleRow[] {
  const preservedByCode = new Map<string, SheetMissionScheduleRow>();
  for (const row of existingForStudent) {
    if (row.isManualOverride || attemptedCodes.has(row.missionCode)) {
      preservedByCode.set(row.missionCode, row);
    }
  }

  const merged: SheetMissionScheduleRow[] = [];
  const lastDeadlineMsByWeek = new Map<number, number>();

  for (const gen of generatedForStudent) {
    const preserved = preservedByCode.get(gen.missionCode);
    if (preserved) {
      merged.push(preserved);
      const dMs = preserved.deadlineAtISO ? new Date(preserved.deadlineAtISO).getTime() : NaN;
      if (Number.isFinite(dMs)) {
        lastDeadlineMsByWeek.set(gen.weekNumber, dMs);
      }
      continue;
    }

    const prevDeadlineMs = lastDeadlineMsByWeek.get(gen.weekNumber);
    const genOpenMs = gen.openAtISO ? new Date(gen.openAtISO).getTime() : NaN;
    const durHours = getMissionDurationHoursForWeek(
      gen.weekNumber,
      w1W2DurationHours,
      dailyModeStartWeek,
      w3PlusDurationHours,
    );

    if (
      prevDeadlineMs !== undefined &&
      Number.isFinite(genOpenMs) &&
      genOpenMs < prevDeadlineMs
    ) {
      const chainedOpen = new Date(prevDeadlineMs);
      const chainedDeadline = addHours(chainedOpen, durHours);
      merged.push({
        ...gen,
        openAtISO: chainedOpen.toISOString(),
        deadlineAtISO: chainedDeadline.toISOString(),
      });
      lastDeadlineMsByWeek.set(gen.weekNumber, chainedDeadline.getTime());
    } else {
      merged.push(gen);
      const dMs = gen.deadlineAtISO ? new Date(gen.deadlineAtISO).getTime() : NaN;
      if (Number.isFinite(dMs)) {
        lastDeadlineMsByWeek.set(gen.weekNumber, dMs);
      }
    }
  }

  // Pertahankan baris preserved ekstra bila di luar jumlah misi saat ini
  for (const [code, preserved] of preservedByCode.entries()) {
    if (!merged.some((m) => m.missionCode === code)) {
      merged.push(preserved);
    }
  }

  merged.sort((a, b) =>
    a.weekNumber !== b.weekNumber
      ? a.weekNumber - b.weekNumber
      : a.missionNumber - b.missionNumber,
  );

  return merged;
}

/**
 * Alias kompatibel mundur untuk generator jadwal 15 minggu (default kini mengikuti Mode Hybrid CR-01 Revisi Final).
 */
export const generate60MissionScheduleForStudent = generateHybridMissionScheduleForStudent;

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
