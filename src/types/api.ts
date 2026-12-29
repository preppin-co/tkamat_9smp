import type { AdaptiveLevel, IntegrityStatus, WeeklyAdaptiveMastery } from './common';
import type {
  AnsweredQuestionReviewItem,
  MissionCompletionSummary,
  MissionNumber,
  MissionTileSummary,
  ProctoringEventType,
  SafeActiveQuestion,
  StudentAnswerValue,
  SubmissionStatus,
  WeeklyReviewSummary,
} from './mission';
import type { StudentGamificationStats } from './student';

export type GasAction =
  | 'loginStudent'
  | 'loginTutor'
  | 'getStudentDashboard'
  | 'startOrResumeMission'
  | 'submitAnswer'
  | 'logProctoringEvent'
  | 'getMissionReview'
  | 'getTrackerAndReportSync';

export type GasErrorCode =
  | 'UNAUTHORIZED_API_KEY'
  | 'INVALID_PIN'
  | 'DUPLICATE_STUDENT_PIN'
  | 'INVALID_TUTOR_PIN'
  | 'STUDENT_NOT_FOUND'
  | 'MISSION_NOT_SCHEDULED'
  | 'MISSION_LOCKED_TIME'
  | 'ERR_ALREADY_ANSWERED'
  | 'ERR_MISSION_LOCKED'
  | 'ERR_QUESTION_MISMATCH'
  | 'NO_QUESTIONS_AVAILABLE'
  | 'ATTEMPT_NOT_FOUND'
  | 'MISSION_NOT_COMPLETED'
  | 'NETWORK_ERROR'
  | 'GAS_URL_NOT_CONFIGURED'
  | 'UNKNOWN_ACTION';

export interface GasRequestEnvelope<TPayload> {
  apiKey: string;
  action: GasAction;
  payload: TPayload;
}

export interface GasResponseEnvelope<TData> {
  ok: boolean;
  data?: TData;
  error?: GasErrorCode | string;
  serverNowISO: string;
}

// 1. loginStudent (mendukung login PIN-only tanpa studentId agar akun teman tidak pernah terlihat)
export interface LoginStudentPayload {
  studentId?: string;
  pinCode: string;
}

export interface LoginStudentResponse {
  studentId: string;
  name: string;
  school: string;
  accentColor: string;
  sessionToken: string;
  gamification: StudentGamificationStats;
}

// 1B. loginTutor (verifikasi PIN Tutor & sinkronisasi nama siswa terbaru dari Tab 2_Students)
export interface LoginTutorPayload {
  tutorPin: string;
}

export interface TutorSheetStudentSummary {
  studentId: string;
  name: string;
  school: string;
  pinCode: string;
  accentColor: string;
  routineDayOfWeek: number;
  programStartISO: string;
  active: boolean;
}

export interface LoginTutorResponse {
  authenticated: boolean;
  sessionToken: string;
  students: TutorSheetStudentSummary[];
}

// 2. getStudentDashboard
export interface GetStudentDashboardPayload {
  studentId: string;
}

export interface GetStudentDashboardResponse {
  studentId: string;
  name: string;
  school: string;
  accentColor: string;
  gamification: StudentGamificationStats;
  currentWeekNumber: number;
  currentWeeklyMastery: WeeklyAdaptiveMastery | null;
  missionGrid: MissionTileSummary[]; // Dinamis: W1-2 (6/mgg) + W3-15 (7/mgg) = 103 misi
  weeklySummaries: WeeklyReviewSummary[];
  configSnapshot: {
    missionDurationHours: number;
    questionsPerMission: number;
    targetSecondsPerQuestion: number;
    proctorGraceSeconds: number;
    proctorStreakPenaltyStart: number;
    proctorPointDeduction: number;
    proctorStreakDeduction: number;
    dailyModeStartWeek?: number;
    w1W2MissionsPerWeek?: number;
    w1W2MissionDurationHours?: number;
    w3PlusMissionsPerWeek?: number;
    w3PlusMissionDurationHours?: number;
    streakWeeklyBonusPoints?: number;
  };
}

// 3. startOrResumeMission
export interface StartOrResumeMissionPayload {
  studentId: string;
  weekNumber: number;
  missionNumber: MissionNumber;
}

export interface StartOrResumeMissionResponse {
  mode: 'NEW' | 'RESUME' | 'REVIEW_ONLY';
  attemptId: string;
  missionCode: string;
  weekNumber: number;
  missionNumber: MissionNumber;
  topicTitle: string;
  submissionStatus: SubmissionStatus;
  currentQuestionOrder: number;
  totalQuestions: number;
  currentAdaptiveLevel: AdaptiveLevel;
  violationCount: number;
  integrityStatus: IntegrityStatus;
  sessionInterruptedLogged?: boolean;
  answeredHistory: AnsweredQuestionReviewItem[];
  activeQuestion?: SafeActiveQuestion;
  elapsedSecondsFromServer?: number;
  reviewSummary?: MissionCompletionSummary;
}

// 4. submitAnswer
export interface SubmitAnswerPayload {
  attemptId: string;
  studentId: string;
  questionId: string;
  questionOrder: number;
  studentAnswer: StudentAnswerValue;
  clientTimeSpentSeconds: number;
}

export interface SubmitAnswerResponse {
  alreadyRecorded: boolean;
  questionOrder: number;
  isCorrect: boolean;
  correctAnswer: StudentAnswerValue;
  explanationLatex: string;
  timeSpentSeconds: number;
  isOvertime: boolean;
  pointsDeltaForQuestion: number;
  previousAdaptiveLevel: AdaptiveLevel;
  nextAdaptiveLevel: AdaptiveLevel;
  nextQuestionOrder?: number;
  nextQuestion?: SafeActiveQuestion;
  missionCompleted: boolean;
  missionSummary?: MissionCompletionSummary;
  savedAtISO: string;
}

// 5. logProctoringEvent
export interface LogProctoringEventPayload {
  attemptId: string;
  studentId: string;
  missionCode: string;
  eventType: ProctoringEventType;
  awayDurationSeconds: number;
}

export interface LogProctoringEventResponse {
  eventId: string;
  violationCount: number;
  warningLevel: 'SOFT' | 'YELLOW_WARNING' | 'RED_PENALTY' | 'CRITICAL_FLAG';
  pointsDeducted: number;
  streakDeducted: number;
  updatedStreak: number;
  updatedTotalPoints: number;
  integrityStatus: IntegrityStatus;
}

// 6. getMissionReview
export interface GetMissionReviewPayload {
  attemptId?: string;
  studentId: string;
  weekNumber?: number;
  missionNumber?: MissionNumber;
}

export interface GetMissionReviewResponse {
  attemptId: string;
  missionCode: string;
  weekNumber: number;
  missionNumber: MissionNumber;
  topicTitle: string;
  summary: MissionCompletionSummary;
  items: AnsweredQuestionReviewItem[];
}

// 7. getTrackerAndReportSync
export interface GetTrackerAndReportSyncPayload {
  studentId: string;
  weeks: number[];
}

export interface TrackerReportSyncResponse {
  studentId: string;
  gamification: StudentGamificationStats;
  overallOnTimeRatePercent: number;
  overallIntegrityStatus: IntegrityStatus;
  totalMissionsCompleted: number;
  totalMissionsSelected: number;
  totalViolationsSelected: number;
  avgSecondsPerQuestionSelected: number;
  weeklySummaries: WeeklyReviewSummary[];
  missionsByWeek: Record<number, MissionTileSummary[]>;
  syncedAtISO: string;
}
