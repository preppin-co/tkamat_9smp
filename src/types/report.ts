import type { TrackerReportSyncResponse } from './api';
import type { AttendanceRecord } from './attendance';
import type { ElementType, ErrorCode, TkaPredicate } from './common';
import type { DualMetricScore, RppWeekTemplate, StudentWeekProgress } from './rpp';
import type { StudentProfile } from './student';

export interface ParentReportOptions {
  studentId: string;
  selectedWeeks: number[];
  includeExecutiveSummary: boolean;
  includeAttendanceTable: boolean;
  includeElementMastery: boolean;
  includeRppChecklistDetails: boolean;
  includeCarryOverTransparency: boolean;
  includeWebMasterBlock: boolean;
  customParentRecommendation: string;
  tutorDisplayName: string;
}

export interface WeeklyMergedReportBlock {
  weekNumber: number;
  template: RppWeekTemplate;
  progress: StudentWeekProgress;
  attendanceRecords: AttendanceRecord[];
  setAScore: DualMetricScore;
  setBScore: DualMetricScore;
  checklistCompletedCount: number;
  checklistTotalCount: number;
}

export interface MergedParentReportData {
  student: StudentProfile;
  options: ParentReportOptions;
  generatedAtISO: string;
  dateRangeLabel: string;
  avgSetAScore: number | null;
  avgSetAPredicate: TkaPredicate | null;
  avgSetBScore: number | null;
  checklistCompletionPercent: number;
  attendedSessionsCount: number;
  scheduledSessionsCount: number;
  totalActualHours: number;
  elementMastery: Record<ElementType, number | null>;
  errorDistribution: Record<ErrorCode, number>;
  attendanceRows: AttendanceRecord[];
  weeklyBlocks: WeeklyMergedReportBlock[];
  webMasterSync: TrackerReportSyncResponse | null;
}
