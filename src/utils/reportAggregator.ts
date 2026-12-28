import { getRppWeekTemplate } from '@/data/rppSeed';
import { createEmptyWeekProgress, makeProgressKey } from '@/services/tutorStorage';
import type {
  AttendanceRecord,
  ElementType,
  ErrorCode,
  MergedParentReportData,
  ParentReportOptions,
  StudentProfile,
  StudentWeekProgress,
  TrackerReportSyncResponse,
  WeeklyMergedReportBlock,
} from '@/types';
import { calculateDualMetricScore, getTkaPredicate } from '@/utils/scoring';
import { formatIndonesianDate } from '@/utils/timeFormat';

export interface ReportTrendChartPoint {
  weekNumber: number;
  weekLabel: string;
  setAScore: number;
  setBScore: number;
  hasSetA: boolean;
  hasSetB: boolean;
}

export interface ExtendedMergedParentReportData extends MergedParentReportData {
  trendChartData: ReportTrendChartPoint[];
  rescheduleCount: number;
  makeupSessionsCount: number;
  lateSessionsCount: number;
  webMasterAvgScore: number | null;
  totalPendingCarryOver: number;
  totalResolvedCarryOver: number;
}

/**
 * Menggabungkan seluruh data Portal Tutor (RPP, Dual-Metric Set A/B, Carry-Over, Absensi)
 * dan data Portal Web Master Siswa (4 Misi Adaptif, On-Time Rate, Level L1–L3, Streak, Proctoring)
 * menjadi satu struktur siap cetak untuk `<ParentReportDocument />`.
 */
export function buildMergedParentReportData(params: {
  student: StudentProfile;
  options: ParentReportOptions;
  allAttendance: AttendanceRecord[];
  weekProgressMap: Record<string, StudentWeekProgress>;
  webMasterSync: TrackerReportSyncResponse | null;
  nowISO?: string;
}): ExtendedMergedParentReportData {
  const { student, options, allAttendance, weekProgressMap, webMasterSync } = params;
  const nowISO = params.nowISO ?? new Date().toISOString();

  const sortedWeeks = Array.from(new Set(options.selectedWeeks))
    .filter((w) => w >= 1 && w <= 15)
    .sort((a, b) => a - b);

  const studentAttendance = allAttendance.filter((a) => a.studentId === student.studentId);
  const weekSet = new Set(sortedWeeks);

  const attendanceRows = studentAttendance
    .filter((a) => weekSet.has(a.linkedWeekNumber))
    .sort((a, b) => {
      const da = `${a.actualDate || a.scheduledDate}T${a.actualStartTime || a.scheduledStartTime}`;
      const db = `${b.actualDate || b.scheduledDate}T${b.actualStartTime || b.scheduledStartTime}`;
      return da.localeCompare(db);
    });

  const attendedRows = attendanceRows.filter(
    (a) =>
      a.status === 'hadir' || a.status === 'hadir_terlambat' || a.status === 'sesi_susulan',
  );
  const rescheduleCount = attendanceRows.filter((a) => a.status === 'reschedule').length;
  const makeupSessionsCount = attendanceRows.filter(
    (a) => a.sessionType === 'SUSULAN_CARRY_OVER',
  ).length;
  const lateSessionsCount = attendanceRows.filter((a) => a.status === 'hadir_terlambat').length;

  const totalActualMinutes = attendedRows.reduce(
    (acc, a) => acc + (a.actualDurationMinutes ?? student.routineSchedule.durationMinutes ?? 120),
    0,
  );
  const totalActualHours = Number((totalActualMinutes / 60).toFixed(1));

  // Rentang tanggal dari sesi pertemuan paling awal hingga paling akhir pada minggu terpilih
  const effectiveDates = attendanceRows
    .map((a) => a.actualDate || a.scheduledDate)
    .filter(Boolean)
    .sort();
  const dateRangeLabel =
    effectiveDates.length >= 2
      ? `${formatIndonesianDate(effectiveDates[0])} – ${formatIndonesianDate(
          effectiveDates[effectiveDates.length - 1],
        )}`
      : effectiveDates.length === 1
        ? formatIndonesianDate(effectiveDates[0])
        : sortedWeeks.length > 0
          ? `Minggu ${sortedWeeks[0]} s.d. Minggu ${sortedWeeks[sortedWeeks.length - 1]}`
          : 'Belum ada minggu dipilih';

  const weeklyBlocks: WeeklyMergedReportBlock[] = [];
  const setAScores: number[] = [];
  const setBScores: number[] = [];
  const webMasterScores: number[] = [];
  const trendChartData: ReportTrendChartPoint[] = [];

  const elementBuckets: Record<ElementType, number[]> = {
    BILANGAN: [],
    ALJABAR: [],
    GEOMETRI: [],
    DATA_PELUANG: [],
  };
  const errorDistribution: Record<ErrorCode, number> = { K: 0, P: 0, T: 0, B: 0 };

  let checklistDone = 0;
  let checklistTotal = 0;
  let totalPendingCarryOver = 0;
  let totalResolvedCarryOver = 0;

  for (const wk of sortedWeeks) {
    const template = getRppWeekTemplate(wk);
    const progress =
      weekProgressMap[makeProgressKey(student.studentId, wk)] ??
      createEmptyWeekProgress(student.studentId, wk, nowISO);
    const wkAtt = attendanceRows.filter((a) => a.linkedWeekNumber === wk);

    const setAScore = calculateDualMetricScore(progress.setAQuestions);
    const setBScore = calculateDualMetricScore(progress.setBQuestions);

    const checkedCount = progress.checkedItemIds.length;
    const totalCount = template.checklistItems.length;
    checklistDone += checkedCount;
    checklistTotal += totalCount;

    totalPendingCarryOver += setAScore.carryOverCount + setBScore.carryOverCount;
    totalResolvedCarryOver += setAScore.resolvedLaterCount + setBScore.resolvedLaterCount;

    for (const code of progress.dominantErrors) {
      errorDistribution[code] = (errorDistribution[code] ?? 0) + 1;
    }

    // Skor Web Master Minggu wk (dari 4 misi selesai)
    const wkMissions = webMasterSync?.missionsByWeek[wk] ?? [];
    const completedWkMissions = wkMissions.filter(
      (m) =>
        (m.status === 'COMPLETED_ON_TIME' || m.status === 'COMPLETED_LATE') &&
        m.scorePercent !== undefined,
    );
    const wkWebMasterAvg =
      completedWkMissions.length > 0
        ? Number(
            (
              completedWkMissions.reduce((acc, m) => acc + (m.scorePercent ?? 0), 0) /
              completedWkMissions.length
            ).toFixed(1),
          )
        : null;

    if (wkWebMasterAvg !== null) {
      webMasterScores.push(wkWebMasterAvg);
    }

    if (setAScore.effectiveAccuracy !== null) {
      setAScores.push(setAScore.effectiveAccuracy);
      for (const el of template.elements) {
        elementBuckets[el].push(setAScore.effectiveAccuracy);
      }
    }

    // Untuk tren & rata-rata Set B: gunakan skor Set B tutor jika diisi, atau fallback ke rata-rata Misi Web Master
    const combinedSetBForWeek = setBScore.effectiveAccuracy ?? wkWebMasterAvg;
    if (combinedSetBForWeek !== null) {
      setBScores.push(combinedSetBForWeek);
      for (const el of template.elements) {
        elementBuckets[el].push(combinedSetBForWeek);
      }
    }

    trendChartData.push({
      weekNumber: wk,
      weekLabel: `Mgg ${wk}`,
      setAScore: setAScore.effectiveAccuracy ?? 0,
      setBScore: combinedSetBForWeek ?? 0,
      hasSetA: setAScore.effectiveAccuracy !== null,
      hasSetB: combinedSetBForWeek !== null,
    });

    weeklyBlocks.push({
      weekNumber: wk,
      template,
      progress,
      attendanceRecords: wkAtt,
      setAScore,
      setBScore,
      checklistCompletedCount: checkedCount,
      checklistTotalCount: totalCount,
    });
  }

  const avg = (arr: number[]): number | null =>
    arr.length > 0
      ? Number((arr.reduce((sum, x) => sum + x, 0) / arr.length).toFixed(1))
      : null;

  const avgSetAScore = avg(setAScores);
  const avgSetBScore = avg(setBScores);
  const webMasterAvgScore = avg(webMasterScores);

  const elementMastery: Record<ElementType, number | null> = {
    BILANGAN: avg(elementBuckets.BILANGAN),
    ALJABAR: avg(elementBuckets.ALJABAR),
    GEOMETRI: avg(elementBuckets.GEOMETRI),
    DATA_PELUANG: avg(elementBuckets.DATA_PELUANG),
  };

  return {
    student,
    options: {
      ...options,
      selectedWeeks: sortedWeeks,
    },
    generatedAtISO: nowISO,
    dateRangeLabel,
    avgSetAScore,
    avgSetAPredicate: avgSetAScore !== null ? getTkaPredicate(avgSetAScore) : null,
    avgSetBScore,
    checklistCompletionPercent:
      checklistTotal > 0 ? Math.round((checklistDone / checklistTotal) * 100) : 0,
    attendedSessionsCount: attendedRows.length,
    scheduledSessionsCount: attendanceRows.filter((a) => a.sessionType === 'REGULER').length,
    totalActualHours,
    elementMastery,
    errorDistribution,
    attendanceRows,
    weeklyBlocks,
    webMasterSync,
    trendChartData,
    rescheduleCount,
    makeupSessionsCount,
    lateSessionsCount,
    webMasterAvgScore,
    totalPendingCarryOver,
    totalResolvedCarryOver,
  };
}
