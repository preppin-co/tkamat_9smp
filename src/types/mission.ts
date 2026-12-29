import type {
  AdaptiveLevel,
  ElementType,
  IntegrityStatus,
  WeeklyAdaptiveMastery,
} from './common';

export type MissionNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type MissionWindowStatus =
  | 'UNSCHEDULED'
  | 'PREPARING'
  | 'LOCKED'
  | 'OPEN_ON_TIME'
  | 'IN_PROGRESS'
  | 'OPEN_LATE'
  | 'COMPLETED_ON_TIME'
  | 'COMPLETED_LATE';

export type SubmissionStatus = 'IN_PROGRESS' | 'COMPLETED_ON_TIME' | 'COMPLETED_LATE';

export type ProctoringEventType =
  | 'TAB_SWITCH'
  | 'WINDOW_BLUR'
  | 'COPY_ATTEMPT'
  | 'SESSION_INTERRUPTED';

export interface PgOption {
  key: string; // "A" | "B" | "C" | "D"
  text: string;
}

export interface McmaOption {
  id: string; // "1" | "2" | "3" | "4"
  text: string;
}

export interface KategoriOptions {
  /** Label dinamis, misal ["Benar","Salah"], ["Sesuai","Tidak Sesuai"], ["Selalu Benar","Tidak Selalu Benar"] */
  labels: string[];
  rows: { id: string; text: string }[];
}

export type StudentAnswerValue =
  | string
  | string[]
  | Record<string, string>;

interface BaseQuestionFields {
  questionId: string;
  weekNumber: number;
  element: ElementType;
  level: AdaptiveLevel;
  stimulusText: string;
  questionTextLatex: string;
  targetSeconds: number;
  isActive: boolean;
}

/**
 * Representasi penuh soal di server/mockSheetsDb (termasuk kunci & pembahasan).
 * JANGAN PERNAH dikirim utuh ke komponen UI untuk soal aktif sebelum dijawab.
 */
export type QuestionBankItem =
  | (BaseQuestionFields & {
      questionType: 'PG';
      options: PgOption[];
      correctAnswer: string;
      explanationLatex: string;
    })
  | (BaseQuestionFields & {
      questionType: 'MCMA';
      options: McmaOption[];
      correctAnswer: string[];
      explanationLatex: string;
    })
  | (BaseQuestionFields & {
      questionType: 'KATEGORI';
      options: KategoriOptions;
      correctAnswer: Record<string, string>;
      explanationLatex: string;
    });

/**
 * Payload soal aktif yang aman dikirim ke frontend (Anti-Cheat Strict Strip).
 * Tidak memiliki correctAnswer maupun explanationLatex.
 */
export type SafeActiveQuestion =
  | (BaseQuestionFields & { questionType: 'PG'; options: PgOption[] })
  | (BaseQuestionFields & { questionType: 'MCMA'; options: McmaOption[] })
  | (BaseQuestionFields & { questionType: 'KATEGORI'; options: KategoriOptions });

export interface AnsweredQuestionReviewItem {
  questionOrder: number; // 1..5
  question: SafeActiveQuestion;
  studentAnswer: StudentAnswerValue;
  correctAnswer: StudentAnswerValue;
  explanationLatex: string;
  isCorrect: boolean;
  levelServed: AdaptiveLevel;
  timeSpentSeconds: number;
  isOvertime: boolean;
  answeredAtISO: string;
}

export interface MissionTileSummary {
  scheduleId: string;
  weekNumber: number;
  missionNumber: MissionNumber;
  missionCode: string; // "W01-M1" .. "W15-M6/M7"
  topicTitle: string;
  element: ElementType;
  openAtISO: string;
  deadlineAtISO: string;
  status: MissionWindowStatus;
  questionsReady?: boolean;
  answeredCount: number; // 0..5
  totalQuestions: number; // 5
  scorePercent?: number;
  correctCount?: number;
  pointsEarned?: number;
  endAdaptiveLevel?: AdaptiveLevel;
  violationCount?: number;
  integrityStatus?: IntegrityStatus;
  attemptId?: string;
}

export interface MissionCompletionSummary {
  attemptId: string;
  missionCode: string;
  weekNumber: number;
  missionNumber: MissionNumber;
  submissionStatus: 'COMPLETED_ON_TIME' | 'COMPLETED_LATE';
  correctCount: number;
  totalQuestions: number;
  scorePercent: number;
  pointsEarned: number;
  perfectBonusEarned: number;
  streakMilestoneBonusEarned: number;
  weeklyBonusEarned?: number;
  previousStreak?: number;
  newStreak?: number;
  streakIncreased?: boolean;
  isPerfectScore?: boolean;
  isWeeklyStreakMilestone?: boolean;
  streakAfter: number;
  bestStreakAfter: number;
  totalPointsAfter: number;
  startAdaptiveLevel: AdaptiveLevel;
  endAdaptiveLevel: AdaptiveLevel;
  avgTimeSec: number;
  violationCount: number;
  integrityStatus: IntegrityStatus;
  completedAtISO: string;
}

export interface WeeklyReviewSummary {
  summaryId: string;
  studentId: string;
  weekNumber: number;
  missionsCompleted: number; // 0..4 (W1-2) atau 0..6/7 (W3-15)
  missionsExpected?: number; // 4 (W1-2) atau 6/7 (W3-15)
  totalQuestionsExpected?: number; // 20, 30, atau 35
  onTimeCount: number;
  lateCount: number;
  totalCorrectOf20: number; // Total soal benar mingguan (nama field dipertahankan demi backward compatibility)
  l1Accuracy: number | null;
  l2Accuracy: number | null;
  l3Accuracy: number | null;
  weeklyAdaptiveLevel: WeeklyAdaptiveMastery;
  avgSecondsPerQuestion: number;
  totalViolations: number;
  sessionInterruptCount: number;
  weeklyPoints: number;
  updatedAtISO: string;
}
