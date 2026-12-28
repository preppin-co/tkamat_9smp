import type { ElementType, ErrorCode, PhaseType, TkaPredicate } from './common';

export type QuestionStatus =
  | 'not_started'
  | 'correct'
  | 'wrong_discussed'
  | 'carry_over'
  | 'resolved_later';

export interface RppChecklistItem {
  id: string;
  category: 'KONSEP' | 'MISKONSEPSI' | 'DEBRIEFING';
  text: string;
}

export interface RppScaffoldingCounts {
  L1: number;
  L2: number;
  L3: number;
  PG: number;
  MCMA: number;
  KATEGORI: number;
}

export interface RppWeekTemplate {
  weekNumber: number; // 1..15
  phase: PhaseType;
  title: string;
  focusSubtitle?: string;
  elements: ElementType[];
  subElements: string[];
  conceptMinutes: number; // 25 untuk Fase 1, 0 untuk Fase 2
  setATargetMinutes: number; // 70 (Fase 1) | 75 (Fase 2)
  setBTargetMinutes: number; // 50
  targetAccuracyPercent: number;
  checklistItems: RppChecklistItem[];
  scaffoldingSummary: {
    setA: RppScaffoldingCounts;
    setB: RppScaffoldingCounts;
  };
}

export interface QuestionRecord {
  number: number; // 1..30 (Set A) atau 1..20 (Set B)
  status: QuestionStatus;
  resolvedResult?: 'correct' | 'wrong_discussed';
  resolvedInWeek?: number;
  resolvedAttendanceId?: string;
  resolvedDate?: string;
  note?: string;
}

export interface StudentWeekProgress {
  studentId: string;
  weekNumber: number;
  sessionDate: string | null;
  attendanceIds: string[];
  sessionStatus: 'NOT_STARTED' | 'PARTIAL_CARRY_OVER' | 'COMPLETED';
  checkedItemIds: string[];
  itemNotes: Record<string, string>;
  setAQuestions: QuestionRecord[]; // 30 butir
  setBQuestions: QuestionRecord[]; // 20 butir
  setADurationMinutes: number | null;
  dominantErrors: ErrorCode[];
  tutorNote: string;
  parentNote: string;
  updatedAt: string;
}

export interface DualMetricScore {
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  carryOverCount: number;
  resolvedLaterCount: number;
  coveragePercent: number;
  effectiveAccuracy: number | null;
  fullTargetScore: number;
  effectivePredicate: TkaPredicate | null;
}
