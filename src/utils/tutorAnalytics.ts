import { RPP_WEEK_TEMPLATES } from '@/data/rppSeed';
import { makeProgressKey } from '@/services/tutorStorage';
import type {
  AttendanceRecord,
  ElementType,
  StudentProfile,
  StudentWeekProgress,
  TkaPredicate,
} from '@/types';
import { calculateDualMetricScore, getTkaPredicate } from '@/utils/scoring';

export interface ElementMasteryPoint {
  element: ElementType;
  label: string;
  shortLabel: string;
  score: number;
  hasData: boolean;
}

export interface StudentDashboardMetrics {
  studentId: string;
  activeWeekNumber: number;
  activeWeekTitle: string;
  estimatedWeek15Date: string | null;
  attendedSessionsCount: number;
  makeupSessionsCount: number;
  totalRegularSessions: number;
  totalActualHours: number;
  completedWeeksCount: number;
  checklistCompletedItems: number;
  checklistTotalItems: number;
  checklistPercent: number;
  avgSetAScore: number | null;
  avgSetAPredicate: TkaPredicate | null;
  avgSetBScore: number | null;
  pendingCarryOverCount: number;
  pendingCarryOverSetA: number;
  pendingCarryOverSetB: number;
  elementMastery: ElementMasteryPoint[];
  nextUpcomingSession: AttendanceRecord | null;
}

const ELEMENT_META: { element: ElementType; label: string; shortLabel: string }[] = [
  { element: 'BILANGAN', label: 'Bilangan', shortLabel: 'Bilangan' },
  { element: 'ALJABAR', label: 'Aljabar', shortLabel: 'Aljabar' },
  { element: 'GEOMETRI', label: 'Geometri & Pengukuran', shortLabel: 'Geometri' },
  { element: 'DATA_PELUANG', label: 'Data & Peluang', shortLabel: 'Data & Pel.' },
];

export function computeStudentDashboardMetrics(
  student: StudentProfile,
  allAttendance: AttendanceRecord[],
  weekProgressMap: Record<string, StudentWeekProgress>,
): StudentDashboardMetrics {
  const studentAtt = allAttendance.filter((a) => a.studentId === student.studentId);

  const attendedRecords = studentAtt.filter(
    (a) =>
      a.status === 'hadir' || a.status === 'hadir_terlambat' || a.status === 'sesi_susulan',
  );
  const makeupSessionsCount = studentAtt.filter((a) => a.sessionType === 'SUSULAN_CARRY_OVER').length;
  const totalActualMinutes = attendedRecords.reduce(
    (acc, a) => acc + (a.actualDurationMinutes ?? student.routineSchedule.durationMinutes ?? 120),
    0,
  );
  const totalActualHours = Number((totalActualMinutes / 60).toFixed(1));

  // Estimasi tanggal selesai Minggu 15 dari jadwal reguler Minggu 15
  const week15Rec = studentAtt
    .filter((a) => a.linkedWeekNumber === 15 && a.sessionType === 'REGULER')
    .sort((a, b) => (a.actualDate || a.scheduledDate).localeCompare(b.actualDate || b.scheduledDate))[0];
  const estimatedWeek15Date = week15Rec ? week15Rec.actualDate || week15Rec.scheduledDate : null;

  // Jadwal terdekat (prioritas status scheduled / reschedule yang paling dekat)
  const upcomingCandidates = studentAtt
    .filter((a) => a.status === 'scheduled' || a.status === 'reschedule')
    .sort((a, b) => {
      const da = `${a.actualDate || a.scheduledDate}T${a.actualStartTime || a.scheduledStartTime}`;
      const db = `${b.actualDate || b.scheduledDate}T${b.actualStartTime || b.scheduledStartTime}`;
      return da.localeCompare(db);
    });
  const nextUpcomingSession = upcomingCandidates[0] ?? null;

  // Hitung progres RPP 15 minggu
  let completedWeeksCount = 0;
  let checklistCompletedItems = 0;
  let checklistTotalItems = 0;
  let pendingCarryOverSetA = 0;
  let pendingCarryOverSetB = 0;
  const setAScores: number[] = [];
  const setBScores: number[] = [];

  const elementAcc: Record<ElementType, number[]> = {
    BILANGAN: [],
    ALJABAR: [],
    GEOMETRI: [],
    DATA_PELUANG: [],
  };

  let firstIncompleteWeek: number | null = null;

  for (const rpp of RPP_WEEK_TEMPLATES) {
    checklistTotalItems += rpp.checklistItems.length;
    const prog = weekProgressMap[makeProgressKey(student.studentId, rpp.weekNumber)];
    if (!prog) {
      if (firstIncompleteWeek === null) firstIncompleteWeek = rpp.weekNumber;
      continue;
    }

    checklistCompletedItems += prog.checkedItemIds.length;
    if (prog.sessionStatus === 'COMPLETED') {
      completedWeeksCount += 1;
    } else if (firstIncompleteWeek === null) {
      firstIncompleteWeek = rpp.weekNumber;
    }

    const setAMetric = calculateDualMetricScore(prog.setAQuestions);
    const setBMetric = calculateDualMetricScore(prog.setBQuestions);

    pendingCarryOverSetA += setAMetric.carryOverCount;
    pendingCarryOverSetB += setBMetric.carryOverCount;

    if (setAMetric.effectiveAccuracy !== null) {
      setAScores.push(setAMetric.effectiveAccuracy);
      for (const el of rpp.elements) {
        elementAcc[el].push(setAMetric.effectiveAccuracy);
      }
    }
    if (setBMetric.effectiveAccuracy !== null) {
      setBScores.push(setBMetric.effectiveAccuracy);
      for (const el of rpp.elements) {
        elementAcc[el].push(setBMetric.effectiveAccuracy);
      }
    }
  }

  const activeWeekNumber = firstIncompleteWeek ?? 15;
  const activeWeekTemplate =
    RPP_WEEK_TEMPLATES.find((w) => w.weekNumber === activeWeekNumber) ?? RPP_WEEK_TEMPLATES[0];

  const avgSetAScore =
    setAScores.length > 0
      ? Number((setAScores.reduce((a, b) => a + b, 0) / setAScores.length).toFixed(1))
      : null;
  const avgSetBScore =
    setBScores.length > 0
      ? Number((setBScores.reduce((a, b) => a + b, 0) / setBScores.length).toFixed(1))
      : null;

  const elementMastery: ElementMasteryPoint[] = ELEMENT_META.map((meta) => {
    const vals = elementAcc[meta.element];
    const hasData = vals.length > 0;
    const score = hasData
      ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1))
      : 0;
    return {
      ...meta,
      score,
      hasData,
    };
  });

  return {
    studentId: student.studentId,
    activeWeekNumber,
    activeWeekTitle: activeWeekTemplate.title,
    estimatedWeek15Date,
    attendedSessionsCount: attendedRecords.length,
    makeupSessionsCount,
    totalRegularSessions: 15,
    totalActualHours,
    completedWeeksCount,
    checklistCompletedItems,
    checklistTotalItems,
    checklistPercent:
      checklistTotalItems > 0
        ? Math.round((checklistCompletedItems / checklistTotalItems) * 100)
        : 0,
    avgSetAScore,
    avgSetAPredicate: avgSetAScore !== null ? getTkaPredicate(avgSetAScore) : null,
    avgSetBScore,
    pendingCarryOverCount: pendingCarryOverSetA + pendingCarryOverSetB,
    pendingCarryOverSetA,
    pendingCarryOverSetB,
    elementMastery,
    nextUpcomingSession,
  };
}
