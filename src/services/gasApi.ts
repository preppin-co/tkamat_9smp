import { RPP_WEEK_TEMPLATES } from '@/data/rppSeed';
import type {
  AdaptiveLevel,
  AnsweredQuestionReviewItem,
  ApiMode,
  ConfigRulesMap,
  GasAction,
  GasRequestEnvelope,
  GasResponseEnvelope,
  GetMissionReviewPayload,
  GetMissionReviewResponse,
  GetStudentDashboardPayload,
  GetStudentDashboardResponse,
  IntegrityStatus,
  LoginStudentPayload,
  LoginStudentResponse,
  LoginTutorPayload,
  LoginTutorResponse,
  LogProctoringEventPayload,
  LogProctoringEventResponse,
  MissionCompletionSummary,
  MissionTileSummary,
  MissionWindowStatus,
  MockSpreadsheetDatabase,
  QuestionBankItem,
  SafeActiveQuestion,
  SheetMissionAttemptRow,
  SheetMissionScheduleRow,
  SheetQuestionLogRow,
  SheetWeeklyReviewSummaryRow,
  StartOrResumeMissionPayload,
  StartOrResumeMissionResponse,
  StudentAnswerValue,
  SubmitAnswerPayload,
  SubmitAnswerResponse,
  TrackerReportSyncResponse,
  GetTrackerAndReportSyncPayload,
  WeeklyReviewSummary,
} from '@/types';
import {
  computeNextAdaptiveState,
  getInitialAdaptiveLevel,
  selectNextAdaptiveQuestion,
} from '@/utils/adaptiveEngine';
import { hydrateQuestionRow, toSafeActiveQuestion } from '@/utils/csvQuestionParser';
import { formatMissionCode, getMissionsPerWeek } from '@/utils/scheduleGenerator';
import {
  calculateWeeklyAdaptiveMastery,
  evaluateStudentAnswer,
  getIntegrityStatus,
} from '@/utils/scoring';
import {
  getMockConfigMap,
  loadMockSheetsDb,
  saveMockSheetsDb,
} from './mockSheetsDb';

// ============================================================================
// KONFIGURASI ENVIRONMENT & RUNTIME MODE
// ============================================================================

export interface GasRuntimeConfig {
  mode: ApiMode;
  useMockGas: boolean;
  webAppUrl: string;
  apiSecret: string;
}

export function getGasRuntimeConfig(): GasRuntimeConfig {
  const rawUseMock = String(import.meta.env.VITE_USE_MOCK_GAS ?? 'true')
    .trim()
    .toLowerCase();
  const webAppUrl = String(import.meta.env.VITE_GAS_WEBAPP_URL ?? '').trim();
  const apiSecret = String(import.meta.env.VITE_GAS_API_SECRET ?? 'DEMO-LOCAL-SECRET').trim();

  const useMockGas = rawUseMock !== 'false';
  return {
    mode: useMockGas ? 'MOCK' : 'GAS_LIVE',
    useMockGas,
    webAppUrl,
    apiSecret,
  };
}

// ============================================================================
// LIVE MODE TRANSPORT (CORS-SAFE GOOGLE APPS SCRIPT POST)
// ============================================================================

async function postToGasLive<TPayload, TResponse>(
  action: GasAction,
  payload: TPayload,
  runtime: GasRuntimeConfig,
): Promise<GasResponseEnvelope<TResponse>> {
  const nowISO = new Date().toISOString();
  if (!runtime.webAppUrl) {
    return {
      ok: false,
      error: 'GAS_URL_NOT_CONFIGURED',
      serverNowISO: nowISO,
    };
  }

  const body: GasRequestEnvelope<TPayload> = {
    apiKey: runtime.apiSecret,
    action,
    payload,
  };

  try {
    // WAJIB: text/plain;charset=utf-8 agar browser TIDAK memicu HTTP OPTIONS CORS preflight ke GAS
    const response = await fetch(runtime.webAppUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `NETWORK_ERROR`,
        serverNowISO: new Date().toISOString(),
      };
    }

    const parsed = (await response.json()) as GasResponseEnvelope<TResponse>;
    return {
      ...parsed,
      serverNowISO: parsed.serverNowISO ?? new Date().toISOString(),
    };
  } catch {
    return {
      ok: false,
      error: 'NETWORK_ERROR',
      serverNowISO: new Date().toISOString(),
    };
  }
}

// ============================================================================
// SERVER-AUTHORITATIVE MOCK ENGINE (SIMULASI PERSIS 8 TAB SPREADSHEET)
// ============================================================================

function hydrateBank(db: MockSpreadsheetDatabase): QuestionBankItem[] {
  return db['4_Question_Bank'].map(hydrateQuestionRow);
}

function buildQuestionMap(bank: QuestionBankItem[]): Map<string, QuestionBankItem> {
  const map = new Map<string, QuestionBankItem>();
  for (const q of bank) {
    map.set(q.questionId, q);
  }
  return map;
}

function makeReviewItems(
  logs: SheetQuestionLogRow[],
  qMap: Map<string, QuestionBankItem>,
): AnsweredQuestionReviewItem[] {
  return [...logs]
    .sort((a, b) => a.questionOrder - b.questionOrder)
    .map((log) => {
      const q = qMap.get(log.questionId);
      if (!q) {
        throw new Error(`Question ${log.questionId} tidak ditemukan di 4_Question_Bank`);
      }
      let parsedStudentAnswer: StudentAnswerValue;
      try {
        parsedStudentAnswer = JSON.parse(log.studentAnswerJson) as StudentAnswerValue;
      } catch {
        parsedStudentAnswer = log.studentAnswerJson;
      }
      return {
        questionOrder: log.questionOrder,
        question: toSafeActiveQuestion(q),
        studentAnswer: parsedStudentAnswer,
        correctAnswer: q.correctAnswer,
        explanationLatex: q.explanationLatex,
        isCorrect: log.isCorrect,
        levelServed: log.levelServed,
        timeSpentSeconds: log.timeSpentSeconds,
        isOvertime: log.isOvertime,
        answeredAtISO: log.answeredAtISO,
      };
    });
}

function buildWeekQuestionReadySet(db: MockSpreadsheetDatabase): Set<number> {
  const ready = new Set<number>();
  for (const row of db['4_Question_Bank']) {
    if (row.isActive) {
      ready.add(Number(row.weekNumber));
    }
  }
  return ready;
}

function buildMissionTile(
  sch: SheetMissionScheduleRow,
  attempt: SheetMissionAttemptRow | undefined,
  answeredCount: number,
  nowMs: number,
  questionsPerMission: number,
  questionsReady: boolean,
): MissionTileSummary {
  const openMs = sch.openAtISO ? new Date(sch.openAtISO).getTime() : NaN;
  const deadlineMs = sch.deadlineAtISO ? new Date(sch.deadlineAtISO).getTime() : NaN;
  const hasValidSchedule = Number.isFinite(openMs) && Number.isFinite(deadlineMs);

  let status: MissionWindowStatus;
  if (attempt) {
    if (attempt.submissionStatus === 'COMPLETED_ON_TIME') {
      status = 'COMPLETED_ON_TIME';
    } else if (attempt.submissionStatus === 'COMPLETED_LATE') {
      status = 'COMPLETED_LATE';
    } else {
      status = 'IN_PROGRESS';
    }
  } else if (!hasValidSchedule) {
    status = 'UNSCHEDULED';
  } else if (nowMs < openMs) {
    status = 'LOCKED';
  } else if (!questionsReady) {
    status = 'PREPARING';
  } else if (nowMs <= deadlineMs) {
    status = 'OPEN_ON_TIME';
  } else {
    status = 'OPEN_LATE';
  }

  const totalQ = attempt?.totalQuestions ?? questionsPerMission;
  const scorePercent =
    attempt && attempt.submissionStatus !== 'IN_PROGRESS' && totalQ > 0
      ? Number(((attempt.correctCount / totalQ) * 100).toFixed(1))
      : undefined;

  const tile: MissionTileSummary = {
    scheduleId: sch.scheduleId,
    weekNumber: sch.weekNumber,
    missionNumber: sch.missionNumber,
    missionCode: sch.missionCode,
    topicTitle: sch.topicTitle,
    element: sch.element,
    openAtISO: sch.openAtISO,
    deadlineAtISO: sch.deadlineAtISO,
    status,
    questionsReady,
    answeredCount,
    totalQuestions: totalQ,
  };

  if (attempt) {
    tile.attemptId = attempt.attemptId;
    tile.correctCount = attempt.correctCount;
    tile.pointsEarned = attempt.pointsEarned;
    tile.endAdaptiveLevel = attempt.endAdaptiveLevel;
    tile.violationCount = attempt.violationCount;
    tile.integrityStatus = attempt.integrityStatus;
    if (scorePercent !== undefined) {
      tile.scorePercent = scorePercent;
    }
  }

  return tile;
}

function sheetWeeklySummaryToDomain(
  row: SheetWeeklyReviewSummaryRow,
  sessionInterruptCount: number,
  config?: ConfigRulesMap,
): WeeklyReviewSummary {
  const fallbackMissionsExpected = getMissionsPerWeek(
    row.weekNumber,
    config?.DAILY_MODE_START_WEEK ?? 3,
    config?.W3_PLUS_MISSIONS_PER_WEEK ?? 7,
    config?.W1_W2_MISSIONS_PER_WEEK ?? 6,
  );
  const missionsExpected =
    typeof row.missionsExpected === 'number' && row.missionsExpected > 0
      ? row.missionsExpected
      : fallbackMissionsExpected;
  const questionsPerMission = config?.QUESTIONS_PER_MISSION ?? 5;
  const totalQuestionsExpected =
    typeof row.totalQuestionsExpected === 'number' && row.totalQuestionsExpected > 0
      ? row.totalQuestionsExpected
      : missionsExpected * questionsPerMission;

  return {
    summaryId: row.summaryId,
    studentId: row.studentId,
    weekNumber: row.weekNumber,
    missionsCompleted: row.missionsCompleted,
    missionsExpected,
    onTimeCount: row.onTimeCount,
    lateCount: row.lateCount,
    totalCorrectOf20: row.totalCorrectOf20,
    totalQuestionsExpected,
    l1Accuracy: row.l1Accuracy < 0 ? null : row.l1Accuracy,
    l2Accuracy: row.l2Accuracy < 0 ? null : row.l2Accuracy,
    l3Accuracy: row.l3Accuracy < 0 ? null : row.l3Accuracy,
    weeklyAdaptiveLevel: row.weeklyAdaptiveLevel,
    avgSecondsPerQuestion: row.avgSecondsPerQuestion,
    totalViolations: row.totalViolations,
    sessionInterruptCount,
    weeklyPoints: row.weeklyPoints,
    updatedAtISO: row.updatedAtISO,
  };
}

function recomputeAndUpsertWeeklySummary(
  db: MockSpreadsheetDatabase,
  config: ConfigRulesMap,
  studentId: string,
  weekNumber: number,
  nowISO: string,
): SheetWeeklyReviewSummaryRow {
  const weekAttempts = db['5_Mission_Attempts'].filter(
    (a) =>
      a.studentId === studentId &&
      a.weekNumber === weekNumber &&
      a.submissionStatus !== 'IN_PROGRESS',
  );
  const weekLogs = db['6_Question_Logs'].filter(
    (l) => l.studentId === studentId && l.weekNumber === weekNumber,
  );
  const weekSchedulesCount = db['3_Mission_Schedule'].filter(
    (s) => s.studentId === studentId && s.weekNumber === weekNumber,
  ).length;
  const missionsExpected =
    weekSchedulesCount > 0
      ? weekSchedulesCount
      : getMissionsPerWeek(
          weekNumber,
          config.DAILY_MODE_START_WEEK,
          config.W3_PLUS_MISSIONS_PER_WEEK,
          config.W1_W2_MISSIONS_PER_WEEK,
        );
  const totalQuestionsExpected = missionsExpected * config.QUESTIONS_PER_MISSION;

  const onTimeCount = weekAttempts.filter(
    (a) => a.submissionStatus === 'COMPLETED_ON_TIME',
  ).length;
  const lateCount = weekAttempts.filter(
    (a) => a.submissionStatus === 'COMPLETED_LATE',
  ).length;
  const totalCorrectOf20 = weekLogs.filter((l) => l.isCorrect).length;
  const avgSecondsPerQuestion =
    weekLogs.length > 0
      ? Number(
          (
            weekLogs.reduce((acc, item) => acc + item.timeSpentSeconds, 0) / weekLogs.length
          ).toFixed(1),
        )
      : 0;
  const totalViolations = weekAttempts.reduce((acc, a) => acc + a.violationCount, 0);
  const weeklyPoints = weekAttempts.reduce((acc, a) => acc + a.pointsEarned, 0);

  const mastery = calculateWeeklyAdaptiveMastery(weekLogs);

  const summaryId = `sum-${studentId}-W${String(weekNumber).padStart(2, '0')}`;
  const nextRow: SheetWeeklyReviewSummaryRow = {
    summaryId,
    studentId,
    weekNumber,
    missionsCompleted: weekAttempts.length,
    missionsExpected,
    onTimeCount,
    lateCount,
    totalCorrectOf20,
    totalQuestionsExpected,
    l1Accuracy: mastery.l1Accuracy ?? -1,
    l2Accuracy: mastery.l2Accuracy ?? -1,
    l3Accuracy: mastery.l3Accuracy ?? -1,
    weeklyAdaptiveLevel: mastery.weeklyAdaptiveLevel,
    avgSecondsPerQuestion,
    totalViolations,
    weeklyPoints,
    updatedAtISO: nowISO,
  };

  const existingIdx = db['8_Weekly_Review_Summary'].findIndex(
    (r) => r.summaryId === summaryId,
  );
  if (existingIdx >= 0) {
    db['8_Weekly_Review_Summary'][existingIdx] = nextRow;
  } else {
    db['8_Weekly_Review_Summary'].push(nextRow);
  }
  return nextRow;
}

interface CelebrationMeta {
  weeklyBonusEarned?: number;
  previousStreak?: number;
  newStreak?: number;
  streakIncreased?: boolean;
  isPerfectScore?: boolean;
  isWeeklyStreakMilestone?: boolean;
}

function buildCompletionSummary(
  attempt: SheetMissionAttemptRow,
  studentPointsAfter: number,
  bestStreakAfter: number,
  perfectBonusEarned: number = 0,
  streakMilestoneBonusEarned: number = 0,
  celebration?: CelebrationMeta,
): MissionCompletionSummary {
  const status =
    attempt.submissionStatus === 'COMPLETED_LATE'
      ? 'COMPLETED_LATE'
      : 'COMPLETED_ON_TIME';
  const scorePercent =
    attempt.totalQuestions > 0
      ? Number(((attempt.correctCount / attempt.totalQuestions) * 100).toFixed(1))
      : 0;
  const isPerfectScore =
    celebration?.isPerfectScore ??
    (attempt.correctCount === attempt.totalQuestions && attempt.violationCount === 0);

  const summary: MissionCompletionSummary = {
    attemptId: attempt.attemptId,
    missionCode: attempt.missionCode,
    weekNumber: attempt.weekNumber,
    missionNumber: attempt.missionNumber,
    submissionStatus: status,
    correctCount: attempt.correctCount,
    totalQuestions: attempt.totalQuestions,
    scorePercent,
    pointsEarned: attempt.pointsEarned,
    perfectBonusEarned,
    streakMilestoneBonusEarned,
    streakAfter: attempt.streakAfter,
    bestStreakAfter,
    totalPointsAfter: studentPointsAfter,
    startAdaptiveLevel: attempt.startAdaptiveLevel,
    endAdaptiveLevel: attempt.endAdaptiveLevel,
    avgTimeSec: attempt.avgTimeSec,
    violationCount: attempt.violationCount,
    integrityStatus: attempt.integrityStatus,
    completedAtISO: attempt.completedAtISO,
    isPerfectScore,
  };

  if (celebration) {
    if (celebration.weeklyBonusEarned !== undefined) {
      summary.weeklyBonusEarned = celebration.weeklyBonusEarned;
    }
    if (celebration.previousStreak !== undefined) {
      summary.previousStreak = celebration.previousStreak;
    }
    if (celebration.newStreak !== undefined) {
      summary.newStreak = celebration.newStreak;
    }
    if (celebration.streakIncreased !== undefined) {
      summary.streakIncreased = celebration.streakIncreased;
    }
    if (celebration.isWeeklyStreakMilestone !== undefined) {
      summary.isWeeklyStreakMilestone = celebration.isWeeklyStreakMilestone;
    }
  }

  return summary;
}

function handleMockLogin(
  db: MockSpreadsheetDatabase,
  payload: LoginStudentPayload,
  nowISO: string,
): GasResponseEnvelope<LoginStudentResponse> {
  const pinInput = String(payload.pinCode ?? '').trim();
  if (!pinInput) {
    return { ok: false, error: 'INVALID_PIN', serverNowISO: nowISO };
  }

  let student = null;
  if (payload.studentId && String(payload.studentId).trim() !== '') {
    student =
      db['2_Students'].find(
        (s) => s.studentId === payload.studentId && s.active,
      ) ?? null;
    if (!student) {
      return { ok: false, error: 'STUDENT_NOT_FOUND', serverNowISO: nowISO };
    }
    if (String(student.pinCode).trim() !== pinInput) {
      return { ok: false, error: 'INVALID_PIN', serverNowISO: nowISO };
    }
  } else {
    const matches = db['2_Students'].filter(
      (s) => s.active && String(s.pinCode).trim() === pinInput,
    );
    if (matches.length === 0) {
      return { ok: false, error: 'INVALID_PIN', serverNowISO: nowISO };
    }
    if (matches.length > 1) {
      return { ok: false, error: 'DUPLICATE_STUDENT_PIN', serverNowISO: nowISO };
    }
    student = matches[0];
  }

  return {
    ok: true,
    serverNowISO: nowISO,
    data: {
      studentId: student.studentId,
      name: student.name,
      school: student.school,
      accentColor: student.accentColor,
      sessionToken: `mock-tok-${student.studentId}-${Date.now()}`,
      gamification: {
        currentStreak: student.currentStreak,
        bestStreak: student.bestStreak,
        totalPoints: student.totalPoints,
        lastCompletedMissionId: student.lastCompletedMissionId || null,
      },
    },
  };
}

function handleMockLoginTutor(
  db: MockSpreadsheetDatabase,
  config: ConfigRulesMap,
  payload: LoginTutorPayload,
  nowISO: string,
): GasResponseEnvelope<LoginTutorResponse> {
  const pinInput = String(payload.tutorPin ?? '').trim();
  const expectedPin = String(config.TUTOR_PIN || 'DEMO-TUTOR-PIN').trim();
  if (!pinInput || pinInput !== expectedPin) {
    return { ok: false, error: 'INVALID_TUTOR_PIN', serverNowISO: nowISO };
  }

  const students = db['2_Students']
    .filter((s) => s.active)
    .map((s) => ({
      studentId: s.studentId,
      name: s.name,
      school: s.school,
      pinCode: String(s.pinCode),
      accentColor: s.accentColor,
      routineDayOfWeek: Number(s.routineDayOfWeek) || 2,
      programStartISO: s.programStartISO,
      active: Boolean(s.active),
    }));

  return {
    ok: true,
    serverNowISO: nowISO,
    data: {
      authenticated: true,
      sessionToken: `mock-tutor-${Date.now()}`,
      students,
    },
  };
}

function handleMockGetDashboard(
  db: MockSpreadsheetDatabase,
  config: ConfigRulesMap,
  payload: GetStudentDashboardPayload,
  now: Date,
): GasResponseEnvelope<GetStudentDashboardResponse> {
  const nowISO = now.toISOString();
  const nowMs = now.getTime();
  const student = db['2_Students'].find((s) => s.studentId === payload.studentId);
  if (!student) {
    return { ok: false, error: 'STUDENT_NOT_FOUND', serverNowISO: nowISO };
  }

  const schedules = db['3_Mission_Schedule']
    .filter((s) => s.studentId === student.studentId)
    .sort((a, b) =>
      a.weekNumber !== b.weekNumber
        ? a.weekNumber - b.weekNumber
        : a.missionNumber - b.missionNumber,
    );

  const attemptByCode = new Map<string, SheetMissionAttemptRow>();
  for (const att of db['5_Mission_Attempts']) {
    if (att.studentId === student.studentId) {
      attemptByCode.set(att.missionCode, att);
    }
  }

  const logCountByAttempt = new Map<string, number>();
  for (const log of db['6_Question_Logs']) {
    if (log.studentId === student.studentId) {
      logCountByAttempt.set(log.attemptId, (logCountByAttempt.get(log.attemptId) ?? 0) + 1);
    }
  }

  const weekQuestionReady = buildWeekQuestionReadySet(db);

  const missionGrid: MissionTileSummary[] = schedules.map((sch) => {
    const attempt = attemptByCode.get(sch.missionCode);
    const answeredCount = attempt ? (logCountByAttempt.get(attempt.attemptId) ?? 0) : 0;
    return buildMissionTile(
      sch,
      attempt,
      answeredCount,
      nowMs,
      config.QUESTIONS_PER_MISSION,
      weekQuestionReady.has(sch.weekNumber),
    );
  });

  // Tentukan minggu aktif saat ini (minggu terbaru yang punya misi terbuka/dikerjakan)
  const activeTile =
    missionGrid.find((t) => t.status === 'IN_PROGRESS') ??
    missionGrid.find((t) => t.status === 'OPEN_ON_TIME') ??
    missionGrid.find((t) => t.status === 'OPEN_LATE') ??
    missionGrid[0];
  const currentWeekNumber = activeTile?.weekNumber ?? 1;

  const weeklySummaries: WeeklyReviewSummary[] = db['8_Weekly_Review_Summary']
    .filter((r) => r.studentId === student.studentId)
    .sort((a, b) => a.weekNumber - b.weekNumber)
    .map((row) => {
      const interrupts = db['7_Proctoring_Logs'].filter(
        (p) =>
          p.studentId === student.studentId &&
          p.eventType === 'SESSION_INTERRUPTED' &&
          p.missionCode.startsWith(`W${String(row.weekNumber).padStart(2, '0')}-`),
      ).length;
      return sheetWeeklySummaryToDomain(row, interrupts, config);
    });

  const currentWeekSummary = weeklySummaries.find(
    (s) => s.weekNumber === currentWeekNumber,
  );

  return {
    ok: true,
    serverNowISO: nowISO,
    data: {
      studentId: student.studentId,
      name: student.name,
      school: student.school,
      accentColor: student.accentColor,
      gamification: {
        currentStreak: student.currentStreak,
        bestStreak: student.bestStreak,
        totalPoints: student.totalPoints,
        lastCompletedMissionId: student.lastCompletedMissionId || null,
      },
      currentWeekNumber,
      currentWeeklyMastery: currentWeekSummary?.weeklyAdaptiveLevel ?? null,
      missionGrid,
      weeklySummaries,
      configSnapshot: {
        missionDurationHours: config.MISSION_DURATION_HOURS,
        questionsPerMission: config.QUESTIONS_PER_MISSION,
        targetSecondsPerQuestion: config.TARGET_SECONDS_PER_QUESTION,
        proctorGraceSeconds: config.PROCTOR_GRACE_SECONDS,
        proctorStreakPenaltyStart: config.PROCTOR_STREAK_PENALTY_START,
        proctorPointDeduction: config.PROCTOR_POINT_DEDUCTION,
        proctorStreakDeduction: config.PROCTOR_STREAK_DEDUCTION,
        dailyModeStartWeek: config.DAILY_MODE_START_WEEK,
        w1W2MissionsPerWeek: config.W1_W2_MISSIONS_PER_WEEK,
        w1W2MissionDurationHours: config.W1_W2_MISSION_DURATION_HOURS,
        w3PlusMissionsPerWeek: config.W3_PLUS_MISSIONS_PER_WEEK,
        w3PlusMissionDurationHours: config.W3_PLUS_MISSION_DURATION_HOURS,
        streakWeeklyBonusPoints: config.STREAK_WEEKLY_BONUS_POINTS,
      },
    },
  };
}

function handleMockStartOrResumeMission(
  db: MockSpreadsheetDatabase,
  config: ConfigRulesMap,
  payload: StartOrResumeMissionPayload,
  now: Date,
): GasResponseEnvelope<StartOrResumeMissionResponse> {
  const nowISO = now.toISOString();
  const nowMs = now.getTime();
  const student = db['2_Students'].find((s) => s.studentId === payload.studentId);
  if (!student) {
    return { ok: false, error: 'STUDENT_NOT_FOUND', serverNowISO: nowISO };
  }

  const missionCode = formatMissionCode(payload.weekNumber, payload.missionNumber);
  const schedule = db['3_Mission_Schedule'].find(
    (s) => s.studentId === payload.studentId && s.missionCode === missionCode,
  );

  const topicTitle =
    schedule?.topicTitle ??
    RPP_WEEK_TEMPLATES[Math.max(0, Math.min(14, payload.weekNumber - 1))].title;

  const bank = hydrateBank(db);
  const qMap = buildQuestionMap(bank);

  // 1. Cari attempt unik 1-to-1 untuk (studentId, missionCode) di 5_Mission_Attempts
  const existingAttempt = db['5_Mission_Attempts'].find(
    (a) => a.studentId === payload.studentId && a.missionCode === missionCode,
  );

  // Kasus A: Sudah COMPLETED -> paksa REVIEW_ONLY (Anti-Replay permanen)
  if (existingAttempt && existingAttempt.submissionStatus !== 'IN_PROGRESS') {
    const attemptLogs = db['6_Question_Logs'].filter(
      (l) => l.attemptId === existingAttempt.attemptId,
    );
    return {
      ok: true,
      serverNowISO: nowISO,
      data: {
        mode: 'REVIEW_ONLY',
        attemptId: existingAttempt.attemptId,
        missionCode,
        weekNumber: existingAttempt.weekNumber,
        missionNumber: existingAttempt.missionNumber,
        topicTitle,
        submissionStatus: existingAttempt.submissionStatus,
        currentQuestionOrder: existingAttempt.currentQuestionOrder,
        totalQuestions: existingAttempt.totalQuestions,
        currentAdaptiveLevel: existingAttempt.endAdaptiveLevel,
        violationCount: existingAttempt.violationCount,
        integrityStatus: existingAttempt.integrityStatus,
        answeredHistory: makeReviewItems(attemptLogs, qMap),
        reviewSummary: buildCompletionSummary(
          existingAttempt,
          student.totalPoints,
          student.bestStreak,
        ),
      },
    };
  }

  // Kasus B: Sudah IN_PROGRESS -> RESUME tepat pada activeQuestionId & timer server-authoritative
  if (existingAttempt && existingAttempt.submissionStatus === 'IN_PROGRESS') {
    const attemptLogs = db['6_Question_Logs'].filter(
      (l) => l.attemptId === existingAttempt.attemptId,
    );
    const activeQ = qMap.get(existingAttempt.activeQuestionId);
    if (!activeQ) {
      return { ok: false, error: 'NO_QUESTIONS_AVAILABLE', serverNowISO: nowISO };
    }
    if (
      attemptLogs.length === 0 &&
      Number(activeQ.weekNumber) !== Number(existingAttempt.weekNumber)
    ) {
      return { ok: false, error: 'NO_QUESTIONS_AVAILABLE', serverNowISO: nowISO };
    }

    const startedMs = new Date(existingAttempt.activeQuestionStartedAtISO).getTime();
    const elapsedSecondsFromServer = Number.isFinite(startedMs)
      ? Math.max(0, Math.floor((nowMs - startedMs) / 1000))
      : 0;

    let sessionInterruptedLogged = false;
    if (config.FLAG_RELOAD_AS_INTERRUPT && elapsedSecondsFromServer > 5) {
      const recentlyLogged = db['7_Proctoring_Logs'].some(
        (p) =>
          p.attemptId === existingAttempt.attemptId &&
          p.eventType === 'SESSION_INTERRUPTED' &&
          Math.abs(nowMs - new Date(p.timestampISO).getTime()) < 5000,
      );
      if (!recentlyLogged) {
        db['7_Proctoring_Logs'].push({
          eventId: `proc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          attemptId: existingAttempt.attemptId,
          studentId: payload.studentId,
          missionCode,
          eventType: 'SESSION_INTERRUPTED',
          awayDurationSeconds: elapsedSecondsFromServer,
          violationNumber: existingAttempt.violationCount,
          pointsDeducted: 0,
          streakDeducted: 0,
          timestampISO: nowISO,
        });
        saveMockSheetsDb(db);
      }
      sessionInterruptedLogged = true;
    }

    return {
      ok: true,
      serverNowISO: nowISO,
      data: {
        mode: 'RESUME',
        attemptId: existingAttempt.attemptId,
        missionCode,
        weekNumber: existingAttempt.weekNumber,
        missionNumber: existingAttempt.missionNumber,
        topicTitle,
        submissionStatus: 'IN_PROGRESS',
        currentQuestionOrder: existingAttempt.currentQuestionOrder,
        totalQuestions: existingAttempt.totalQuestions,
        currentAdaptiveLevel: existingAttempt.currentAdaptiveLevel,
        violationCount: existingAttempt.violationCount,
        integrityStatus: existingAttempt.integrityStatus,
        sessionInterruptedLogged,
        answeredHistory: makeReviewItems(attemptLogs, qMap),
        // ANTI-CHEAT: strip correctAnswer & explanationLatex
        activeQuestion: toSafeActiveQuestion(activeQ),
        elapsedSecondsFromServer,
      },
    };
  }

  // Kasus C: Misi belum pernah dimulai -> cek apakah jadwal sudah diatur & sudah memasuki waktu buka
  const scheduleOpenMs = schedule?.openAtISO ? new Date(schedule.openAtISO).getTime() : NaN;
  const scheduleDeadlineMs = schedule?.deadlineAtISO
    ? new Date(schedule.deadlineAtISO).getTime()
    : NaN;
  if (!schedule || !Number.isFinite(scheduleOpenMs) || !Number.isFinite(scheduleDeadlineMs)) {
    return { ok: false, error: 'MISSION_NOT_SCHEDULED', serverNowISO: nowISO };
  }
  if (nowMs < scheduleOpenMs) {
    return { ok: false, error: 'MISSION_LOCKED_TIME', serverNowISO: nowISO };
  }

  // Kontinuitas level adaptif lintas misi dalam minggu yang sama
  const previousCompletedInWeek = db['5_Mission_Attempts']
    .filter(
      (a) =>
        a.studentId === payload.studentId &&
        a.weekNumber === payload.weekNumber &&
        a.missionNumber < payload.missionNumber &&
        a.submissionStatus !== 'IN_PROGRESS',
    )
    .sort((a, b) => b.missionNumber - a.missionNumber)[0];

  const startLevel: AdaptiveLevel = getInitialAdaptiveLevel(
    payload.weekNumber,
    previousCompletedInWeek?.endAdaptiveLevel ?? null,
  );

  // Kumpulkan semua questionId yang sudah pernah dipakai siswa pada minggu yang sama
  const usedQuestionIds = new Set<string>(
    db['6_Question_Logs']
      .filter((l) => l.studentId === payload.studentId && l.weekNumber === payload.weekNumber)
      .map((l) => l.questionId),
  );
  // Juga kecualikan soal yang sedang terkunci di attempt lain minggu ini
  for (const att of db['5_Mission_Attempts']) {
    if (att.studentId === payload.studentId && att.weekNumber === payload.weekNumber && att.activeQuestionId) {
      usedQuestionIds.add(att.activeQuestionId);
    }
  }

  const firstQuestion = selectNextAdaptiveQuestion({
    bank,
    weekNumber: payload.weekNumber,
    targetLevel: startLevel,
    excludeQuestionIds: usedQuestionIds,
  });

  if (!firstQuestion) {
    return { ok: false, error: 'NO_QUESTIONS_AVAILABLE', serverNowISO: nowISO };
  }

  const attemptId = `att-${payload.studentId}-${missionCode}`;
  const newAttempt: SheetMissionAttemptRow = {
    attemptId,
    studentId: payload.studentId,
    weekNumber: payload.weekNumber,
    missionNumber: payload.missionNumber,
    missionCode,
    startedAtISO: nowISO,
    completedAtISO: '',
    submissionStatus: 'IN_PROGRESS',
    // LOCK-BEFORE-SERVE: tulis checkpoint soal ke-1 sebelum dikirim ke frontend
    currentQuestionOrder: 1,
    activeQuestionId: firstQuestion.questionId,
    activeQuestionStartedAtISO: nowISO,
    currentAdaptiveLevel: startLevel,
    consecutiveCorrect: 0,
    consecutiveWrong: 0,
    correctCount: 0,
    totalQuestions: config.QUESTIONS_PER_MISSION,
    pointsEarned: 0,
    streakAfter: student.currentStreak,
    startAdaptiveLevel: startLevel,
    endAdaptiveLevel: startLevel,
    avgTimeSec: 0,
    violationCount: 0,
    integrityStatus: '100_FOKUS',
    lastSavedAtISO: nowISO,
  };

  db['5_Mission_Attempts'].push(newAttempt);
  saveMockSheetsDb(db);

  return {
    ok: true,
    serverNowISO: nowISO,
    data: {
      mode: 'NEW',
      attemptId,
      missionCode,
      weekNumber: payload.weekNumber,
      missionNumber: payload.missionNumber,
      topicTitle,
      submissionStatus: 'IN_PROGRESS',
      currentQuestionOrder: 1,
      totalQuestions: newAttempt.totalQuestions,
      currentAdaptiveLevel: startLevel,
      violationCount: 0,
      integrityStatus: '100_FOKUS',
      answeredHistory: [],
      // ANTI-CHEAT: strip correctAnswer & explanationLatex
      activeQuestion: toSafeActiveQuestion(firstQuestion),
      elapsedSecondsFromServer: 0,
    },
  };
}

function handleMockSubmitAnswer(
  db: MockSpreadsheetDatabase,
  config: ConfigRulesMap,
  payload: SubmitAnswerPayload,
  now: Date,
): GasResponseEnvelope<SubmitAnswerResponse> {
  const nowISO = now.toISOString();
  const nowMs = now.getTime();

  const attempt = db['5_Mission_Attempts'].find(
    (a) => a.attemptId === payload.attemptId && a.studentId === payload.studentId,
  );
  if (!attempt) {
    return { ok: false, error: 'ATTEMPT_NOT_FOUND', serverNowISO: nowISO };
  }

  const bank = hydrateBank(db);
  const qMap = buildQuestionMap(bank);

  // GUARD 1: Tolak mutasi jika misi sudah selesai (Anti-Replay Permanen)
  if (attempt.submissionStatus !== 'IN_PROGRESS') {
    return { ok: false, error: 'ERR_MISSION_LOCKED', serverNowISO: nowISO };
  }

  // GUARD 2: Write-Once Immutability pada Tab 6_Question_Logs (attemptId + questionOrder)
  const existingLog = db['6_Question_Logs'].find(
    (l) => l.attemptId === payload.attemptId && l.questionOrder === payload.questionOrder,
  );
  if (existingLog) {
    const existingQ = qMap.get(existingLog.questionId);
    const activeQ = qMap.get(attempt.activeQuestionId);
    return {
      ok: false,
      error: 'ERR_ALREADY_ANSWERED',
      serverNowISO: nowISO,
      data: {
        alreadyRecorded: true,
        questionOrder: existingLog.questionOrder,
        isCorrect: existingLog.isCorrect,
        correctAnswer: existingQ ? existingQ.correctAnswer : '',
        explanationLatex: existingQ ? existingQ.explanationLatex : '',
        timeSpentSeconds: existingLog.timeSpentSeconds,
        isOvertime: existingLog.isOvertime,
        pointsDeltaForQuestion: 0,
        previousAdaptiveLevel: existingLog.levelServed,
        nextAdaptiveLevel: attempt.currentAdaptiveLevel,
        nextQuestionOrder: attempt.currentQuestionOrder,
        nextQuestion: activeQ ? toSafeActiveQuestion(activeQ) : undefined,
        missionCompleted: false,
        savedAtISO: existingLog.answeredAtISO,
      },
    };
  }

  // GUARD 3: Validasi soal yang dijawab persis sama dengan activeQuestionId yang dikunci server
  if (
    payload.questionId !== attempt.activeQuestionId ||
    payload.questionOrder !== attempt.currentQuestionOrder
  ) {
    return { ok: false, error: 'ERR_QUESTION_MISMATCH', serverNowISO: nowISO };
  }

  const question = qMap.get(attempt.activeQuestionId);
  if (!question) {
    return { ok: false, error: 'NO_QUESTIONS_AVAILABLE', serverNowISO: nowISO };
  }

  // Hitung waktu otoritatif server (tidak bisa di-reset dengan refresh)
  const startedMs = new Date(attempt.activeQuestionStartedAtISO).getTime();
  const serverElapsed = Number.isFinite(startedMs)
    ? Math.max(1, Math.floor((nowMs - startedMs) / 1000))
    : Math.max(1, Math.round(payload.clientTimeSpentSeconds || 1));
  const overtimeThreshold = Math.max(180, config.TARGET_SECONDS_PER_QUESTION + 30);
  const isOvertime = serverElapsed > overtimeThreshold;

  const isCorrect = evaluateStudentAnswer(question, payload.studentAnswer);

  // Tulis 1 baris permanen (Write-Once) ke Tab 6_Question_Logs
  const logRow: SheetQuestionLogRow = {
    logId: `log-${attempt.attemptId}-q${payload.questionOrder}`,
    attemptId: attempt.attemptId,
    studentId: attempt.studentId,
    weekNumber: attempt.weekNumber,
    missionNumber: attempt.missionNumber,
    questionOrder: payload.questionOrder,
    questionId: question.questionId,
    levelServed: question.level,
    studentAnswerJson: JSON.stringify(payload.studentAnswer),
    isCorrect,
    timeSpentSeconds: serverElapsed,
    isOvertime,
    answeredAtISO: nowISO,
  };
  db['6_Question_Logs'].push(logRow);

  if (isCorrect) {
    attempt.correctCount += 1;
  }

  const previousAdaptiveLevel = attempt.currentAdaptiveLevel;
  const adaptiveNext = computeNextAdaptiveState({
    currentLevel: attempt.currentAdaptiveLevel,
    consecutiveCorrect: attempt.consecutiveCorrect,
    consecutiveWrong: attempt.consecutiveWrong,
    isCorrect,
    timeSpentSeconds: serverElapsed,
  });

  attempt.currentAdaptiveLevel = adaptiveNext.nextLevel;
  attempt.consecutiveCorrect = adaptiveNext.consecutiveCorrect;
  attempt.consecutiveWrong = adaptiveNext.consecutiveWrong;
  attempt.endAdaptiveLevel = adaptiveNext.nextLevel;
  attempt.lastSavedAtISO = nowISO;

  // Tentukan apakah masih ada soal berikutnya atau misi selesai (Soal ke-5)
  const schedule = db['3_Mission_Schedule'].find(
    (s) => s.studentId === attempt.studentId && s.missionCode === attempt.missionCode,
  );
  const isOnTimeNow = schedule ? nowMs <= new Date(schedule.deadlineAtISO).getTime() : true;
  const perCorrectPreview = isOnTimeNow
    ? config.POINTS_ONTIME_PER_CORRECT
    : config.POINTS_LATE_PER_CORRECT;
  const pointsDeltaForQuestion = isCorrect ? perCorrectPreview : 0;

  if (payload.questionOrder < attempt.totalQuestions) {
    // Pilih & kunci soal berikutnya (Lock-Before-Serve)
    const usedIds = new Set<string>(
      db['6_Question_Logs']
        .filter((l) => l.studentId === attempt.studentId && l.weekNumber === attempt.weekNumber)
        .map((l) => l.questionId),
    );
    const servedTypesInAttempt = db['6_Question_Logs']
      .filter((l) => l.attemptId === attempt.attemptId)
      .map((l) => qMap.get(l.questionId)?.questionType)
      .filter((t): t is 'PG' | 'MCMA' | 'KATEGORI' => Boolean(t));

    const nextQ = selectNextAdaptiveQuestion({
      bank,
      weekNumber: attempt.weekNumber,
      targetLevel: adaptiveNext.nextLevel,
      excludeQuestionIds: usedIds,
      servedTypesInAttempt,
    });

    if (!nextQ) {
      return { ok: false, error: 'NO_QUESTIONS_AVAILABLE', serverNowISO: nowISO };
    }

    attempt.currentQuestionOrder = payload.questionOrder + 1;
    attempt.activeQuestionId = nextQ.questionId;
    attempt.activeQuestionStartedAtISO = nowISO;
    saveMockSheetsDb(db);

    const safeNextQuestion: SafeActiveQuestion = toSafeActiveQuestion(nextQ);

    return {
      ok: true,
      serverNowISO: nowISO,
      data: {
        alreadyRecorded: false,
        questionOrder: payload.questionOrder,
        isCorrect,
        correctAnswer: question.correctAnswer,
        explanationLatex: question.explanationLatex,
        timeSpentSeconds: serverElapsed,
        isOvertime,
        pointsDeltaForQuestion,
        previousAdaptiveLevel,
        nextAdaptiveLevel: adaptiveNext.nextLevel,
        nextQuestionOrder: attempt.currentQuestionOrder,
        nextQuestion: safeNextQuestion,
        missionCompleted: false,
        savedAtISO: nowISO,
      },
    };
  }

  // FINALISASI MISI (Soal ke-5 selesai)
  const student = db['2_Students'].find((s) => s.studentId === attempt.studentId);
  const attemptLogs = db['6_Question_Logs'].filter((l) => l.attemptId === attempt.attemptId);
  const avgTimeSec =
    attemptLogs.length > 0
      ? Number(
          (
            attemptLogs.reduce((acc, item) => acc + item.timeSpentSeconds, 0) /
            attemptLogs.length
          ).toFixed(1),
        )
      : serverElapsed;

  const openMs = schedule ? new Date(schedule.openAtISO).getTime() : nowMs;
  const deadlineMs = schedule ? new Date(schedule.deadlineAtISO).getTime() : nowMs + 1;
  const hoursFromOpen = (nowMs - openMs) / (1000 * 60 * 60);
  const hoursPastDeadline = (nowMs - deadlineMs) / (1000 * 60 * 60);

  const completedOnTime = nowMs <= deadlineMs;
  const isVeryLate = !completedOnTime && (hoursFromOpen > 60 || hoursPastDeadline > 24);

  let basePoints = config.POINTS_ONTIME_BASE;
  let perCorrectPoints = config.POINTS_ONTIME_PER_CORRECT;

  if (!completedOnTime) {
    if (isVeryLate) {
      basePoints = config.POINTS_VERY_LATE_BASE;
      perCorrectPoints = config.POINTS_VERY_LATE_PER_CORRECT;
    } else {
      basePoints = config.POINTS_LATE_BASE;
      perCorrectPoints = config.POINTS_LATE_PER_CORRECT;
    }
  }

  const isPerfectScore =
    attempt.correctCount === attempt.totalQuestions && attempt.violationCount === 0;
  const perfectBonusEarned = isPerfectScore ? config.POINTS_PERFECT_BONUS : 0;

  const previousStreak = student ? student.currentStreak : 0;
  let nextStreak = previousStreak;
  if (completedOnTime) {
    nextStreak += 1;
  } else if (isVeryLate) {
    nextStreak = 0;
  } else {
    if (config.LATE_STREAK_ACTION === 'MINUS_1') {
      nextStreak = Math.max(0, nextStreak - 1);
    } else if (config.LATE_STREAK_ACTION === 'RESET') {
      nextStreak = 0;
    }
    // FREEZE -> tetap
  }
  const streakIncreased = nextStreak > previousStreak;

  const streakMilestoneBonusEarned =
    completedOnTime && nextStreak > 0 && nextStreak % 4 === 0
      ? config.POINTS_STREAK_MILESTONE_BONUS
      : 0;

  // Cek Weekly Perfect Streak: seluruh misi dalam minggu ini tuntas On-Time
  const weekScheduleCount = db['3_Mission_Schedule'].filter(
    (s) => s.studentId === attempt.studentId && s.weekNumber === attempt.weekNumber,
  ).length;
  const missionsExpectedInWeek =
    weekScheduleCount > 0
      ? weekScheduleCount
      : getMissionsPerWeek(
          attempt.weekNumber,
          config.DAILY_MODE_START_WEEK,
          config.W3_PLUS_MISSIONS_PER_WEEK,
          config.W1_W2_MISSIONS_PER_WEEK,
        );
  const otherOnTimeInWeek = db['5_Mission_Attempts'].filter(
    (a) =>
      a.studentId === attempt.studentId &&
      a.weekNumber === attempt.weekNumber &&
      a.attemptId !== attempt.attemptId &&
      a.submissionStatus === 'COMPLETED_ON_TIME',
  ).length;
  const isWeeklyStreakMilestone =
    completedOnTime && otherOnTimeInWeek + 1 >= missionsExpectedInWeek;
  const weeklyBonusEarned = isWeeklyStreakMilestone
    ? config.STREAK_WEEKLY_BONUS_POINTS
    : 0;

  // Hitung total potongan proctoring selama misi ini (agar pointsEarned misi transparan)
  const missionProctoringPenalty = db['7_Proctoring_Logs']
    .filter((p) => p.attemptId === attempt.attemptId)
    .reduce((acc, p) => acc + p.pointsDeducted, 0);

  const grossMissionPoints =
    basePoints +
    attempt.correctCount * perCorrectPoints +
    perfectBonusEarned +
    streakMilestoneBonusEarned +
    weeklyBonusEarned;
  const netMissionPoints = Math.max(0, grossMissionPoints - missionProctoringPenalty);

  attempt.submissionStatus = completedOnTime ? 'COMPLETED_ON_TIME' : 'COMPLETED_LATE';
  attempt.completedAtISO = nowISO;
  attempt.activeQuestionId = '';
  attempt.avgTimeSec = avgTimeSec;
  attempt.pointsEarned = netMissionPoints;
  attempt.streakAfter = nextStreak;
  attempt.integrityStatus = getIntegrityStatus(attempt.violationCount);
  attempt.lastSavedAtISO = nowISO;

  if (student) {
    student.currentStreak = nextStreak;
    student.bestStreak = Math.max(student.bestStreak, nextStreak);
    // Poin penalti proctoring sudah dikurangkan real-time saat pelanggaran terjadi,
    // sehingga di akhir misi kita tambahkan grossMissionPoints agar tidak double-deduct.
    student.totalPoints = Math.max(0, student.totalPoints + grossMissionPoints);
    student.lastCompletedMissionId = attempt.missionCode;
  }

  recomputeAndUpsertWeeklySummary(db, config, attempt.studentId, attempt.weekNumber, nowISO);
  saveMockSheetsDb(db);

  const missionSummary = buildCompletionSummary(
    attempt,
    student?.totalPoints ?? netMissionPoints,
    student?.bestStreak ?? nextStreak,
    perfectBonusEarned,
    streakMilestoneBonusEarned,
    {
      weeklyBonusEarned,
      previousStreak,
      newStreak: nextStreak,
      streakIncreased,
      isPerfectScore,
      isWeeklyStreakMilestone,
    },
  );

  return {
    ok: true,
    serverNowISO: nowISO,
    data: {
      alreadyRecorded: false,
      questionOrder: payload.questionOrder,
      isCorrect,
      correctAnswer: question.correctAnswer,
      explanationLatex: question.explanationLatex,
      timeSpentSeconds: serverElapsed,
      isOvertime,
      pointsDeltaForQuestion: isCorrect ? perCorrectPoints : 0,
      previousAdaptiveLevel,
      nextAdaptiveLevel: adaptiveNext.nextLevel,
      missionCompleted: true,
      missionSummary,
      savedAtISO: nowISO,
    },
  };
}

function handleMockLogProctoringEvent(
  db: MockSpreadsheetDatabase,
  config: ConfigRulesMap,
  payload: LogProctoringEventPayload,
  nowISO: string,
): GasResponseEnvelope<LogProctoringEventResponse> {
  const attempt = db['5_Mission_Attempts'].find(
    (a) => a.attemptId === payload.attemptId && a.studentId === payload.studentId,
  );
  const student = db['2_Students'].find((s) => s.studentId === payload.studentId);
  if (!attempt || !student) {
    return { ok: false, error: 'ATTEMPT_NOT_FOUND', serverNowISO: nowISO };
  }

  const eventId = `proc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  // Anti-False-Positive Grace Buffer untuk TAB_SWITCH / WINDOW_BLUR < PROCTOR_GRACE_SECONDS
  const isGraceSoftWarning =
    (payload.eventType === 'TAB_SWITCH' || payload.eventType === 'WINDOW_BLUR') &&
    payload.awayDurationSeconds < config.PROCTOR_GRACE_SECONDS;

  if (isGraceSoftWarning) {
    db['7_Proctoring_Logs'].push({
      eventId,
      attemptId: attempt.attemptId,
      studentId: student.studentId,
      missionCode: payload.missionCode,
      eventType: payload.eventType,
      awayDurationSeconds: payload.awayDurationSeconds,
      violationNumber: attempt.violationCount,
      pointsDeducted: 0,
      streakDeducted: 0,
      timestampISO: nowISO,
    });
    saveMockSheetsDb(db);

    return {
      ok: true,
      serverNowISO: nowISO,
      data: {
        eventId,
        violationCount: attempt.violationCount,
        warningLevel: 'SOFT',
        pointsDeducted: 0,
        streakDeducted: 0,
        updatedStreak: student.currentStreak,
        updatedTotalPoints: student.totalPoints,
        integrityStatus: attempt.integrityStatus,
      },
    };
  }

  // SESSION_INTERRUPTED dicatat sebagai audit tanpa menambah violation count secara otomatis
  if (payload.eventType === 'SESSION_INTERRUPTED') {
    db['7_Proctoring_Logs'].push({
      eventId,
      attemptId: attempt.attemptId,
      studentId: student.studentId,
      missionCode: payload.missionCode,
      eventType: 'SESSION_INTERRUPTED',
      awayDurationSeconds: payload.awayDurationSeconds,
      violationNumber: attempt.violationCount,
      pointsDeducted: 0,
      streakDeducted: 0,
      timestampISO: nowISO,
    });
    saveMockSheetsDb(db);
    return {
      ok: true,
      serverNowISO: nowISO,
      data: {
        eventId,
        violationCount: attempt.violationCount,
        warningLevel: 'SOFT',
        pointsDeducted: 0,
        streakDeducted: 0,
        updatedStreak: student.currentStreak,
        updatedTotalPoints: student.totalPoints,
        integrityStatus: attempt.integrityStatus,
      },
    };
  }

  // Pelanggaran sah -> Eskalasi sesuai aturan Tab 1_Config_Rules
  attempt.violationCount += 1;
  const vNum = attempt.violationCount;

  let pointsDeducted = 0;
  let streakDeducted = 0;
  let warningLevel: LogProctoringEventResponse['warningLevel'] = 'YELLOW_WARNING';

  if (vNum >= 3) {
    warningLevel = 'CRITICAL_FLAG';
    pointsDeducted = Math.max(20, config.PROCTOR_POINT_DEDUCTION + 5);
    streakDeducted = Math.max(2, config.PROCTOR_STREAK_DEDUCTION * 2);
  } else if (vNum >= config.PROCTOR_STREAK_PENALTY_START) {
    warningLevel = 'RED_PENALTY';
    pointsDeducted = config.PROCTOR_POINT_DEDUCTION;
    streakDeducted = config.PROCTOR_STREAK_DEDUCTION;
  }

  if (pointsDeducted > 0) {
    student.totalPoints = Math.max(0, student.totalPoints - pointsDeducted);
  }
  if (streakDeducted > 0) {
    student.currentStreak = Math.max(0, student.currentStreak - streakDeducted);
  }

  attempt.integrityStatus = getIntegrityStatus(attempt.violationCount);
  attempt.lastSavedAtISO = nowISO;

  db['7_Proctoring_Logs'].push({
    eventId,
    attemptId: attempt.attemptId,
    studentId: student.studentId,
    missionCode: payload.missionCode,
    eventType: payload.eventType,
    awayDurationSeconds: payload.awayDurationSeconds,
    violationNumber: vNum,
    pointsDeducted,
    streakDeducted,
    timestampISO: nowISO,
  });

  saveMockSheetsDb(db);

  return {
    ok: true,
    serverNowISO: nowISO,
    data: {
      eventId,
      violationCount: vNum,
      warningLevel,
      pointsDeducted,
      streakDeducted,
      updatedStreak: student.currentStreak,
      updatedTotalPoints: student.totalPoints,
      integrityStatus: attempt.integrityStatus,
    },
  };
}

function handleMockGetMissionReview(
  db: MockSpreadsheetDatabase,
  payload: GetMissionReviewPayload,
  nowISO: string,
): GasResponseEnvelope<GetMissionReviewResponse> {
  const student = db['2_Students'].find((s) => s.studentId === payload.studentId);
  if (!student) {
    return { ok: false, error: 'STUDENT_NOT_FOUND', serverNowISO: nowISO };
  }

  let attempt: SheetMissionAttemptRow | undefined;
  if (payload.attemptId) {
    attempt = db['5_Mission_Attempts'].find(
      (a) => a.attemptId === payload.attemptId && a.studentId === payload.studentId,
    );
  } else if (payload.weekNumber && payload.missionNumber) {
    const code = formatMissionCode(payload.weekNumber, payload.missionNumber);
    attempt = db['5_Mission_Attempts'].find(
      (a) => a.missionCode === code && a.studentId === payload.studentId,
    );
  }

  if (!attempt) {
    return { ok: false, error: 'ATTEMPT_NOT_FOUND', serverNowISO: nowISO };
  }

  // Review hanya diizinkan setelah misi tuntas
  if (attempt.submissionStatus === 'IN_PROGRESS') {
    return { ok: false, error: 'MISSION_NOT_COMPLETED', serverNowISO: nowISO };
  }

  const bank = hydrateBank(db);
  const qMap = buildQuestionMap(bank);
  const attemptLogs = db['6_Question_Logs'].filter((l) => l.attemptId === attempt.attemptId);
  const schedule = db['3_Mission_Schedule'].find(
    (s) => s.studentId === attempt.studentId && s.missionCode === attempt.missionCode,
  );
  const topicTitle =
    schedule?.topicTitle ??
    RPP_WEEK_TEMPLATES[Math.max(0, Math.min(14, attempt.weekNumber - 1))].title;

  return {
    ok: true,
    serverNowISO: nowISO,
    data: {
      attemptId: attempt.attemptId,
      missionCode: attempt.missionCode,
      weekNumber: attempt.weekNumber,
      missionNumber: attempt.missionNumber,
      topicTitle,
      summary: buildCompletionSummary(attempt, student.totalPoints, student.bestStreak),
      items: makeReviewItems(attemptLogs, qMap),
    },
  };
}

function handleMockGetTrackerAndReportSync(
  db: MockSpreadsheetDatabase,
  config: ConfigRulesMap,
  payload: GetTrackerAndReportSyncPayload,
  now: Date,
): GasResponseEnvelope<TrackerReportSyncResponse> {
  const nowISO = now.toISOString();
  const nowMs = now.getTime();
  const student = db['2_Students'].find((s) => s.studentId === payload.studentId);
  if (!student) {
    return { ok: false, error: 'STUDENT_NOT_FOUND', serverNowISO: nowISO };
  }

  const weekSet = new Set(payload.weeks);
  const selectedWeeks = Array.from(weekSet).sort((a, b) => a - b);

  const attemptByCode = new Map<string, SheetMissionAttemptRow>();
  for (const att of db['5_Mission_Attempts']) {
    if (att.studentId === student.studentId && weekSet.has(att.weekNumber)) {
      attemptByCode.set(att.missionCode, att);
    }
  }

  const logCountByAttempt = new Map<string, number>();
  for (const log of db['6_Question_Logs']) {
    if (log.studentId === student.studentId && weekSet.has(log.weekNumber)) {
      logCountByAttempt.set(log.attemptId, (logCountByAttempt.get(log.attemptId) ?? 0) + 1);
    }
  }

  const weekQuestionReady = buildWeekQuestionReadySet(db);

  const missionsByWeek: Record<number, MissionTileSummary[]> = {};
  for (const wk of selectedWeeks) {
    const wkSchedules = db['3_Mission_Schedule']
      .filter((s) => s.studentId === student.studentId && s.weekNumber === wk)
      .sort((a, b) => a.missionNumber - b.missionNumber);
    missionsByWeek[wk] = wkSchedules.map((sch) => {
      const att = attemptByCode.get(sch.missionCode);
      const ansCount = att ? (logCountByAttempt.get(att.attemptId) ?? 0) : 0;
      return buildMissionTile(
        sch,
        att,
        ansCount,
        nowMs,
        config.QUESTIONS_PER_MISSION,
        weekQuestionReady.has(sch.weekNumber),
      );
    });
  }

  const weeklySummaries: WeeklyReviewSummary[] = db['8_Weekly_Review_Summary']
    .filter((r) => r.studentId === student.studentId && weekSet.has(r.weekNumber))
    .sort((a, b) => a.weekNumber - b.weekNumber)
    .map((row) => {
      const interrupts = db['7_Proctoring_Logs'].filter(
        (p) =>
          p.studentId === student.studentId &&
          p.eventType === 'SESSION_INTERRUPTED' &&
          p.missionCode.startsWith(`W${String(row.weekNumber).padStart(2, '0')}-`),
      ).length;
      return sheetWeeklySummaryToDomain(row, interrupts, config);
    });

  const completedAttempts = Array.from(attemptByCode.values()).filter(
    (a) => a.submissionStatus !== 'IN_PROGRESS',
  );
  const onTimeCompleted = completedAttempts.filter(
    (a) => a.submissionStatus === 'COMPLETED_ON_TIME',
  ).length;
  const totalMissionsCompleted = completedAttempts.length;
  const totalMissionsSelected = selectedWeeks.reduce((acc, wk) => {
    const scheduledCount = missionsByWeek[wk]?.length ?? 0;
    const expected =
      scheduledCount > 0
        ? scheduledCount
        : getMissionsPerWeek(
            wk,
            config.DAILY_MODE_START_WEEK,
            config.W3_PLUS_MISSIONS_PER_WEEK,
            config.W1_W2_MISSIONS_PER_WEEK,
          );
    return acc + expected;
  }, 0);
  const overallOnTimeRatePercent =
    totalMissionsCompleted > 0
      ? Number(((onTimeCompleted / totalMissionsCompleted) * 100).toFixed(1))
      : 0;

  const totalViolationsSelected = completedAttempts.reduce(
    (acc, a) => acc + a.violationCount,
    0,
  );
  const overallIntegrityStatus: IntegrityStatus = getIntegrityStatus(
    totalViolationsSelected,
  );

  const selectedLogs = db['6_Question_Logs'].filter(
    (l) => l.studentId === student.studentId && weekSet.has(l.weekNumber),
  );
  const avgSecondsPerQuestionSelected =
    selectedLogs.length > 0
      ? Number(
          (
            selectedLogs.reduce((acc, l) => acc + l.timeSpentSeconds, 0) /
            selectedLogs.length
          ).toFixed(1),
        )
      : 0;

  return {
    ok: true,
    serverNowISO: nowISO,
    data: {
      studentId: student.studentId,
      gamification: {
        currentStreak: student.currentStreak,
        bestStreak: student.bestStreak,
        totalPoints: student.totalPoints,
        lastCompletedMissionId: student.lastCompletedMissionId || null,
      },
      overallOnTimeRatePercent,
      overallIntegrityStatus,
      totalMissionsCompleted,
      totalMissionsSelected,
      totalViolationsSelected,
      avgSecondsPerQuestionSelected,
      weeklySummaries,
      missionsByWeek,
      syncedAtISO: nowISO,
    },
  };
}

/**
 * Dispatcher sinkron internal untuk MOCK_MODE — diekspor agar unit test dapat
 * menyuntikkan waktu deterministik (`now`) dan `apiKey` secara langsung.
 */
export function executeMockGasAction<TPayload, TResponse>(
  action: GasAction,
  payload: TPayload,
  options?: { apiKey?: string; now?: Date },
): GasResponseEnvelope<TResponse> {
  const now = options?.now ?? new Date();
  const nowISO = now.toISOString();
  const db = loadMockSheetsDb();
  const config = getMockConfigMap(db);
  const runtime = getGasRuntimeConfig();

  const providedKey = options?.apiKey ?? runtime.apiSecret;
  if (providedKey !== config.API_SECRET_KEY) {
    return { ok: false, error: 'UNAUTHORIZED_API_KEY', serverNowISO: nowISO };
  }

  switch (action) {
    case 'loginStudent':
      return handleMockLogin(db, payload as LoginStudentPayload, nowISO) as GasResponseEnvelope<TResponse>;
    case 'loginTutor':
      return handleMockLoginTutor(
        db,
        config,
        payload as LoginTutorPayload,
        nowISO,
      ) as GasResponseEnvelope<TResponse>;
    case 'getStudentDashboard':
      return handleMockGetDashboard(
        db,
        config,
        payload as GetStudentDashboardPayload,
        now,
      ) as GasResponseEnvelope<TResponse>;
    case 'startOrResumeMission':
      return handleMockStartOrResumeMission(
        db,
        config,
        payload as StartOrResumeMissionPayload,
        now,
      ) as GasResponseEnvelope<TResponse>;
    case 'submitAnswer':
      return handleMockSubmitAnswer(
        db,
        config,
        payload as SubmitAnswerPayload,
        now,
      ) as GasResponseEnvelope<TResponse>;
    case 'logProctoringEvent':
      return handleMockLogProctoringEvent(
        db,
        config,
        payload as LogProctoringEventPayload,
        nowISO,
      ) as GasResponseEnvelope<TResponse>;
    case 'getMissionReview':
      return handleMockGetMissionReview(
        db,
        payload as GetMissionReviewPayload,
        nowISO,
      ) as GasResponseEnvelope<TResponse>;
    case 'getTrackerAndReportSync':
      return handleMockGetTrackerAndReportSync(
        db,
        config,
        payload as GetTrackerAndReportSyncPayload,
        now,
      ) as GasResponseEnvelope<TResponse>;
    default:
      return { ok: false, error: 'UNKNOWN_ACTION', serverNowISO: nowISO };
  }
}

// ============================================================================
// PUBLIC DUAL-MODE API CLIENT (DIGUNAKAN SELURUH HALAMAN REACT)
// ============================================================================

async function dispatchGas<TPayload, TResponse>(
  action: GasAction,
  payload: TPayload,
): Promise<GasResponseEnvelope<TResponse>> {
  const runtime = getGasRuntimeConfig();
  if (!runtime.useMockGas) {
    return postToGasLive<TPayload, TResponse>(action, payload, runtime);
  }
  return executeMockGasAction<TPayload, TResponse>(action, payload, {
    apiKey: runtime.apiSecret,
  });
}

export const gasApi = {
  getRuntimeConfig: getGasRuntimeConfig,

  loginStudent(payload: LoginStudentPayload): Promise<GasResponseEnvelope<LoginStudentResponse>> {
    return dispatchGas<LoginStudentPayload, LoginStudentResponse>('loginStudent', payload);
  },

  loginTutor(payload: LoginTutorPayload): Promise<GasResponseEnvelope<LoginTutorResponse>> {
    return dispatchGas<LoginTutorPayload, LoginTutorResponse>('loginTutor', payload);
  },

  getStudentDashboard(
    payload: GetStudentDashboardPayload,
  ): Promise<GasResponseEnvelope<GetStudentDashboardResponse>> {
    return dispatchGas<GetStudentDashboardPayload, GetStudentDashboardResponse>(
      'getStudentDashboard',
      payload,
    );
  },

  startOrResumeMission(
    payload: StartOrResumeMissionPayload,
  ): Promise<GasResponseEnvelope<StartOrResumeMissionResponse>> {
    return dispatchGas<StartOrResumeMissionPayload, StartOrResumeMissionResponse>(
      'startOrResumeMission',
      payload,
    );
  },

  submitAnswer(
    payload: SubmitAnswerPayload,
  ): Promise<GasResponseEnvelope<SubmitAnswerResponse>> {
    return dispatchGas<SubmitAnswerPayload, SubmitAnswerResponse>('submitAnswer', payload);
  },

  logProctoringEvent(
    payload: LogProctoringEventPayload,
  ): Promise<GasResponseEnvelope<LogProctoringEventResponse>> {
    return dispatchGas<LogProctoringEventPayload, LogProctoringEventResponse>(
      'logProctoringEvent',
      payload,
    );
  },

  getMissionReview(
    payload: GetMissionReviewPayload,
  ): Promise<GasResponseEnvelope<GetMissionReviewResponse>> {
    return dispatchGas<GetMissionReviewPayload, GetMissionReviewResponse>(
      'getMissionReview',
      payload,
    );
  },

  getTrackerAndReportSync(
    payload: GetTrackerAndReportSyncPayload,
  ): Promise<GasResponseEnvelope<TrackerReportSyncResponse>> {
    return dispatchGas<GetTrackerAndReportSyncPayload, TrackerReportSyncResponse>(
      'getTrackerAndReportSync',
      payload,
    );
  },
};

export type GasApiClient = typeof gasApi;
