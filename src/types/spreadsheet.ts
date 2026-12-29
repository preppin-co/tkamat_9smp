import type {
  AdaptiveLevel,
  ElementType,
  IntegrityStatus,
  QuestionType,
  WeeklyAdaptiveMastery,
} from './common';
import type { MissionNumber, ProctoringEventType, SubmissionStatus } from './mission';

export type LateStreakAction = 'FREEZE' | 'MINUS_1' | 'RESET';

/** Tab 1: 1_Config_Rules (Panel Kendali Tutor Tanpa Coding) */
export interface ConfigRulesMap {
  MISSION_DURATION_HOURS: number;
  QUESTIONS_PER_MISSION: number;
  TARGET_SECONDS_PER_QUESTION: number;
  POINTS_ONTIME_BASE: number;
  POINTS_ONTIME_PER_CORRECT: number;
  POINTS_LATE_BASE: number;
  POINTS_LATE_PER_CORRECT: number;
  POINTS_VERY_LATE_BASE: number;
  POINTS_VERY_LATE_PER_CORRECT: number;
  POINTS_PERFECT_BONUS: number;
  POINTS_STREAK_MILESTONE_BONUS: number;
  LATE_STREAK_ACTION: LateStreakAction;
  PROCTOR_GRACE_SECONDS: number;
  PROCTOR_STREAK_PENALTY_START: number;
  PROCTOR_STREAK_DEDUCTION: number;
  PROCTOR_POINT_DEDUCTION: number;
  FLAG_RELOAD_AS_INTERRUPT: boolean;
  API_SECRET_KEY: string;
  TUTOR_PIN: string;
  DAILY_MODE_START_WEEK: number;
  W1_W2_MISSIONS_PER_WEEK: number;
  W1_W2_MISSION_DURATION_HOURS: number;
  W3_PLUS_MISSIONS_PER_WEEK: number;
  W3_PLUS_MISSION_DURATION_HOURS: number;
  STREAK_WEEKLY_BONUS_POINTS: number;
}

export interface SheetConfigRuleRow {
  configKey: keyof ConfigRulesMap;
  configValue: string;
  description: string;
}

/** Tab 2: 2_Students */
export interface SheetStudentRow {
  studentId: string;
  name: string;
  school: string;
  pinCode: string;
  accentColor: string;
  routineDayOfWeek: number;
  programStartISO: string;
  currentStreak: number;
  bestStreak: number;
  totalPoints: number;
  lastCompletedMissionId: string;
  active: boolean;
}

/** Tab 3: 3_Mission_Schedule */
export interface SheetMissionScheduleRow {
  scheduleId: string;
  studentId: string;
  weekNumber: number;
  missionNumber: MissionNumber;
  missionCode: string;
  topicTitle: string;
  element: ElementType;
  openAtISO: string;
  deadlineAtISO: string;
  isManualOverride: boolean;
}

/** Tab 4: 4_Question_Bank */
export interface SheetQuestionBankRow {
  questionId: string;
  weekNumber: number;
  element: ElementType;
  level: AdaptiveLevel;
  questionType: QuestionType;
  stimulusText: string;
  questionTextLatex: string;
  optionsJson: string;
  correctAnswerJson: string;
  explanationLatex: string;
  targetSeconds: number;
  isActive: boolean;
}

/** Tab 5: 5_Mission_Attempts (Unik 1-to-1 per studentId + missionCode) */
export interface SheetMissionAttemptRow {
  attemptId: string;
  studentId: string;
  weekNumber: number;
  missionNumber: MissionNumber;
  missionCode: string;
  startedAtISO: string;
  completedAtISO: string;
  submissionStatus: SubmissionStatus;
  currentQuestionOrder: number; // 1..5
  activeQuestionId: string;
  activeQuestionStartedAtISO: string;
  currentAdaptiveLevel: AdaptiveLevel;
  consecutiveCorrect: number;
  consecutiveWrong: number;
  correctCount: number;
  totalQuestions: number;
  pointsEarned: number;
  streakAfter: number;
  startAdaptiveLevel: AdaptiveLevel;
  endAdaptiveLevel: AdaptiveLevel;
  avgTimeSec: number;
  violationCount: number;
  integrityStatus: IntegrityStatus;
  lastSavedAtISO: string;
}

/** Tab 6: 6_Question_Logs (Immutable Write-Once per attemptId + questionOrder) */
export interface SheetQuestionLogRow {
  logId: string;
  attemptId: string;
  studentId: string;
  weekNumber: number;
  missionNumber: MissionNumber;
  questionOrder: number; // 1..5
  questionId: string;
  levelServed: AdaptiveLevel;
  studentAnswerJson: string;
  isCorrect: boolean;
  timeSpentSeconds: number;
  isOvertime: boolean;
  answeredAtISO: string;
}

/** Tab 7: 7_Proctoring_Logs */
export interface SheetProctoringLogRow {
  eventId: string;
  attemptId: string;
  studentId: string;
  missionCode: string;
  eventType: ProctoringEventType;
  awayDurationSeconds: number;
  violationNumber: number;
  pointsDeducted: number;
  streakDeducted: number;
  timestampISO: string;
}

/** Tab 8: 8_Weekly_Review_Summary */
export interface SheetWeeklyReviewSummaryRow {
  summaryId: string;
  studentId: string;
  weekNumber: number;
  missionsCompleted: number; // 0..4 (W1-2) atau 0..6/7 (W3-15)
  missionsExpected: number; // 4 (W1-2) atau 6/7 (W3-15)
  totalQuestionsExpected: number; // 20, 30, atau 35
  onTimeCount: number;
  lateCount: number;
  totalCorrectOf20: number;
  l1Accuracy: number; // -1 jika belum ada soal L1 terjawab
  l2Accuracy: number; // -1 jika belum ada soal L2 terjawab
  l3Accuracy: number; // -1 jika belum ada soal L3 terjawab
  weeklyAdaptiveLevel: WeeklyAdaptiveMastery;
  avgSecondsPerQuestion: number;
  totalViolations: number;
  weeklyPoints: number;
  updatedAtISO: string;
}

/** Representasi penuh 8 Tab MASTER_DB_TKA_MATEMATIKA_SMP untuk MOCK_MODE & Backup */
export interface MockSpreadsheetDatabase {
  schemaVersion: number;
  '1_Config_Rules': SheetConfigRuleRow[];
  '2_Students': SheetStudentRow[];
  '3_Mission_Schedule': SheetMissionScheduleRow[];
  '4_Question_Bank': SheetQuestionBankRow[];
  '5_Mission_Attempts': SheetMissionAttemptRow[];
  '6_Question_Logs': SheetQuestionLogRow[];
  '7_Proctoring_Logs': SheetProctoringLogRow[];
  '8_Weekly_Review_Summary': SheetWeeklyReviewSummaryRow[];
}
