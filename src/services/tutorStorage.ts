import { addDays, format } from 'date-fns';
import { createDefaultStudents, studentProfileToSheetRow } from '@/data/defaultStudentsSeed';
import { RPP_WEEK_TEMPLATES } from '@/data/rppSeed';
import {
  loadMockSheetsDb,
  saveMockSheetsDb,
  upsertStudentInMockDb,
} from '@/services/mockSheetsDb';
import type {
  AttendanceRecord,
  AttendanceStatus,
  ErrorCode,
  MockSpreadsheetDatabase,
  QuestionRecord,
  QuestionStatus,
  StudentProfile,
  StudentWeekProgress,
} from '@/types';
import { generate15WeekAttendanceForStudent } from '@/utils/scheduleGenerator';
import { calculateDualMetricScore } from '@/utils/scoring';

export const TUTOR_STORE_STORAGE_KEY = 'tka_tutor_store_v1';
const TUTOR_SCHEMA_VERSION = 1;

export interface TutorStoreState {
  schemaVersion: number;
  activeStudentId: string;
  students: StudentProfile[];
  attendanceRecords: AttendanceRecord[];
  /** Key kanonis: `${studentId}::W${weekNumber}` — menjamin isolasi data penuh antar siswa */
  weekProgress: Record<string, StudentWeekProgress>;
  updatedAt: string;
}

export interface TkaFullBackupPayload {
  backupVersion: 1;
  exportedAtISO: string;
  tutorStore: TutorStoreState;
  mockSheetsDb: MockSpreadsheetDatabase;
}

const memoryStorage = new Map<string, string>();

function getStorageAdapter() {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return window.localStorage;
  }
  return {
    getItem: (k: string) => memoryStorage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memoryStorage.set(k, v);
    },
    removeItem: (k: string) => {
      memoryStorage.delete(k);
    },
  };
}

export function makeProgressKey(studentId: string, weekNumber: number): string {
  return `${studentId}::W${weekNumber}`;
}

export function createEmptyQuestionList(count: number): QuestionRecord[] {
  return Array.from({ length: count }, (_, idx) => ({
    number: idx + 1,
    status: 'not_started' as QuestionStatus,
  }));
}

export function createEmptyWeekProgress(
  studentId: string,
  weekNumber: number,
  nowISO: string = new Date().toISOString(),
): StudentWeekProgress {
  return {
    studentId,
    weekNumber,
    sessionDate: null,
    attendanceIds: [],
    sessionStatus: 'NOT_STARTED',
    checkedItemIds: [],
    itemNotes: {},
    setAQuestions: createEmptyQuestionList(30),
    setBQuestions: createEmptyQuestionList(20),
    setADurationMinutes: null,
    dominantErrors: [],
    tutorNote: '',
    parentNote: '',
    updatedAt: nowISO,
  };
}

/**
 * Menghitung ulang sessionStatus suatu minggu secara deterministik:
 * - Jika ada soal berstatus `carry_over` di Set A atau Set B -> PARTIAL_CARRY_OVER
 * - Jika 30/30 Set A sudah terbahas (tanpa carry_over tersisa) -> COMPLETED (Tuntas 100%)
 * - Jika sudah ada sebagian soal/ceklis/kehadiran tercatat -> PARTIAL_CARRY_OVER
 * - Selain itu -> NOT_STARTED
 */
export function deriveWeekSessionStatus(
  progress: StudentWeekProgress,
): StudentWeekProgress['sessionStatus'] {
  const setAMetric = calculateDualMetricScore(progress.setAQuestions);
  const setBMetric = calculateDualMetricScore(progress.setBQuestions);

  if (setAMetric.carryOverCount > 0 || setBMetric.carryOverCount > 0) {
    return 'PARTIAL_CARRY_OVER';
  }
  if (setAMetric.attemptedCount === setAMetric.totalQuestions && setAMetric.totalQuestions > 0) {
    return 'COMPLETED';
  }
  if (
    setAMetric.attemptedCount > 0 ||
    setBMetric.attemptedCount > 0 ||
    progress.checkedItemIds.length > 0 ||
    progress.sessionDate !== null
  ) {
    return 'PARTIAL_CARRY_OVER';
  }
  return 'NOT_STARTED';
}

export function createSeededTutorStore(now: Date = new Date()): TutorStoreState {
  const nowISO = now.toISOString();
  const students = createDefaultStudents(now);
  const attendanceRecords = students.flatMap((stu) =>
    generate15WeekAttendanceForStudent(stu, nowISO),
  );

  const weekProgress: Record<string, StudentWeekProgress> = {};
  for (const stu of students) {
    for (const rpp of RPP_WEEK_TEMPLATES) {
      weekProgress[makeProgressKey(stu.studentId, rpp.weekNumber)] = createEmptyWeekProgress(
        stu.studentId,
        rpp.weekNumber,
        nowISO,
      );
    }
  }

  return {
    schemaVersion: TUTOR_SCHEMA_VERSION,
    activeStudentId: students[0].studentId,
    students,
    attendanceRecords,
    weekProgress,
    updatedAt: nowISO,
  };
}

export function loadTutorStore(): TutorStoreState {
  const storage = getStorageAdapter();
  const raw = storage.getItem(TUTOR_STORE_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as TutorStoreState;
      if (
        parsed &&
        parsed.schemaVersion === TUTOR_SCHEMA_VERSION &&
        Array.isArray(parsed.students) &&
        parsed.students.length > 0 &&
        Array.isArray(parsed.attendanceRecords) &&
        parsed.weekProgress &&
        typeof parsed.weekProgress === 'object'
      ) {
        return parsed;
      }
    } catch {
      // Fallback ke seed segar bila corrupt
    }
  }

  const fresh = createSeededTutorStore();
  saveTutorStore(fresh);
  return fresh;
}

export function saveTutorStore(state: TutorStoreState): void {
  const storage = getStorageAdapter();
  storage.setItem(TUTOR_STORE_STORAGE_KEY, JSON.stringify(state));
}

export function resetTutorStore(now: Date = new Date()): TutorStoreState {
  const fresh = createSeededTutorStore(now);
  saveTutorStore(fresh);
  return fresh;
}

// ============================================================================
// PURE IMMUTABLE REDUCERS (TESTABLE & STRICT PER-STUDENT ISOLATION)
// ============================================================================

export function ensureStudentWeekProgress(
  state: TutorStoreState,
  studentId: string,
  weekNumber: number,
  nowISO: string = new Date().toISOString(),
): StudentWeekProgress {
  const key = makeProgressKey(studentId, weekNumber);
  return state.weekProgress[key] ?? createEmptyWeekProgress(studentId, weekNumber, nowISO);
}

export function computeEndTime(startTime: string, durationMinutes: number): string {
  const [hStr, mStr] = startTime.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return startTime;
  const totalMin = (h * 60 + m + durationMinutes) % (24 * 60);
  const endH = Math.floor(totalMin / 60);
  const endM = totalMin % 60;
  return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
}

export function applyCheckInAttendance(
  state: TutorStoreState,
  attendanceId: string,
  options?: {
    status?: Extract<AttendanceStatus, 'hadir' | 'hadir_terlambat' | 'sesi_susulan'>;
    actualDate?: string;
    actualStartTime?: string;
    actualEndTime?: string;
    actualDurationMinutes?: number;
    lateMinutes?: number;
    reasonOrNote?: string;
    nowISO?: string;
  },
): TutorStoreState {
  const nowISO = options?.nowISO ?? new Date().toISOString();
  const target = state.attendanceRecords.find((r) => r.id === attendanceId);
  if (!target) return state;

  const actualDate = options?.actualDate ?? target.actualDate ?? target.scheduledDate;
  const actualStartTime =
    options?.actualStartTime ?? target.actualStartTime ?? target.scheduledStartTime;
  const actualDurationMinutes =
    options?.actualDurationMinutes ?? target.actualDurationMinutes ?? 120;
  const actualEndTime =
    options?.actualEndTime ?? computeEndTime(actualStartTime, actualDurationMinutes);
  const nextStatus: AttendanceStatus =
    options?.status ?? (target.sessionType === 'SUSULAN_CARRY_OVER' ? 'sesi_susulan' : 'hadir');

  const updatedRecord: AttendanceRecord = {
    ...target,
    actualDate,
    actualStartTime,
    actualEndTime,
    actualDurationMinutes,
    lateMinutes: nextStatus === 'hadir_terlambat' ? (options?.lateMinutes ?? target.lateMinutes ?? 15) : 0,
    status: nextStatus,
    reasonOrNote: options?.reasonOrNote ?? target.reasonOrNote,
    updatedAt: nowISO,
  };

  const nextAttendance = state.attendanceRecords.map((r) =>
    r.id === attendanceId ? updatedRecord : r,
  );

  // Sinkronkan otomatis ke StudentWeekProgress siswa & minggu terkait
  const key = makeProgressKey(target.studentId, target.linkedWeekNumber);
  const currentProg = ensureStudentWeekProgress(
    state,
    target.studentId,
    target.linkedWeekNumber,
    nowISO,
  );
  const attendanceIds = currentProg.attendanceIds.includes(attendanceId)
    ? currentProg.attendanceIds
    : [...currentProg.attendanceIds, attendanceId];
  const nextProgDraft: StudentWeekProgress = {
    ...currentProg,
    sessionDate: actualDate,
    attendanceIds,
    updatedAt: nowISO,
  };
  const nextProg: StudentWeekProgress = {
    ...nextProgDraft,
    sessionStatus: deriveWeekSessionStatus(nextProgDraft),
  };

  return {
    ...state,
    attendanceRecords: nextAttendance,
    weekProgress: {
      ...state.weekProgress,
      [key]: nextProg,
    },
    updatedAt: nowISO,
  };
}

export function applyUpdateAttendanceRecord(
  state: TutorStoreState,
  attendanceId: string,
  patch: Partial<AttendanceRecord> & { shiftSubsequentBy7Days?: boolean },
  nowISO: string = new Date().toISOString(),
): TutorStoreState {
  const existing = state.attendanceRecords.find((r) => r.id === attendanceId);
  if (!existing) return state;

  const { shiftSubsequentBy7Days, ...recordPatch } = patch;
  let updated: AttendanceRecord = {
    ...existing,
    ...recordPatch,
    updatedAt: nowISO,
  };

  // Jaga histori tanggal asal sebelum reschedule
  if (updated.status === 'reschedule' && !updated.rescheduledFromDate) {
    updated = {
      ...updated,
      rescheduledFromDate: existing.actualDate || existing.scheduledDate,
    };
  }

  // Hitung ulang actualEndTime bila durasi / jam mulai diisi
  if (updated.actualStartTime && updated.actualDurationMinutes && !recordPatch.actualEndTime) {
    updated = {
      ...updated,
      actualEndTime: computeEndTime(updated.actualStartTime, updated.actualDurationMinutes),
    };
  }

  let nextAttendance = state.attendanceRecords.map((r) =>
    r.id === attendanceId ? updated : r,
  );

  // Jika status izin_sakit + opsi geser jadwal minggu berikutnya +7 hari aktif
  if (updated.status === 'izin_sakit' && shiftSubsequentBy7Days) {
    nextAttendance = nextAttendance.map((r) => {
      if (
        r.studentId === existing.studentId &&
        r.sessionType === 'REGULER' &&
        r.linkedWeekNumber > existing.linkedWeekNumber &&
        r.status === 'scheduled'
      ) {
        const shiftedDate = format(
          addDays(new Date(`${r.scheduledDate}T00:00:00`), 7),
          'yyyy-MM-dd',
        );
        return {
          ...r,
          scheduledDate: shiftedDate,
          updatedAt: nowISO,
        };
      }
      return r;
    });
  }

  // Sinkronkan progres minggu jika status merupakan kehadiran nyata
  const isAttended =
    updated.status === 'hadir' ||
    updated.status === 'hadir_terlambat' ||
    updated.status === 'sesi_susulan';

  const nextWeekProgress = { ...state.weekProgress };
  if (isAttended) {
    const key = makeProgressKey(updated.studentId, updated.linkedWeekNumber);
    const prog = ensureStudentWeekProgress(
      state,
      updated.studentId,
      updated.linkedWeekNumber,
      nowISO,
    );
    const attIds = prog.attendanceIds.includes(updated.id)
      ? prog.attendanceIds
      : [...prog.attendanceIds, updated.id];
    const draft: StudentWeekProgress = {
      ...prog,
      sessionDate: updated.actualDate || updated.scheduledDate,
      attendanceIds: attIds,
      updatedAt: nowISO,
    };
    nextWeekProgress[key] = {
      ...draft,
      sessionStatus: deriveWeekSessionStatus(draft),
    };
  }

  return {
    ...state,
    attendanceRecords: nextAttendance,
    weekProgress: nextWeekProgress,
    updatedAt: nowISO,
  };
}

export function applyAddMakeupSession(
  state: TutorStoreState,
  input: {
    studentId: string;
    linkedWeekNumber: number;
    date: string;
    startTime: string;
    durationMinutes: number;
    reasonOrNote?: string;
    markAttended?: boolean;
  },
  nowISO: string = new Date().toISOString(),
): TutorStoreState {
  const id = `att-${input.studentId}-w${input.linkedWeekNumber}-susulan-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const endTime = computeEndTime(input.startTime, input.durationMinutes);
  const newRecord: AttendanceRecord = {
    id,
    studentId: input.studentId,
    linkedWeekNumber: input.linkedWeekNumber,
    sessionType: 'SUSULAN_CARRY_OVER',
    scheduledDate: input.date,
    scheduledStartTime: input.startTime,
    actualDate: input.date,
    actualStartTime: input.startTime,
    actualEndTime: endTime,
    actualDurationMinutes: input.durationMinutes,
    status: input.markAttended === false ? 'scheduled' : 'sesi_susulan',
    reasonOrNote: input.reasonOrNote || 'Sesi susulan penuntasan soal carry-over',
    updatedAt: nowISO,
  };

  const key = makeProgressKey(input.studentId, input.linkedWeekNumber);
  const prog = ensureStudentWeekProgress(state, input.studentId, input.linkedWeekNumber, nowISO);
  const nextProgDraft: StudentWeekProgress = {
    ...prog,
    sessionDate: input.markAttended === false ? prog.sessionDate : input.date,
    attendanceIds: [...prog.attendanceIds, id],
    updatedAt: nowISO,
  };

  return {
    ...state,
    attendanceRecords: [...state.attendanceRecords, newRecord],
    weekProgress: {
      ...state.weekProgress,
      [key]: {
        ...nextProgDraft,
        sessionStatus: deriveWeekSessionStatus(nextProgDraft),
      },
    },
    updatedAt: nowISO,
  };
}

export function applyGenerate15WeekSchedule(
  state: TutorStoreState,
  studentId: string,
  preserveCompleted: boolean = true,
  nowISO: string = new Date().toISOString(),
): TutorStoreState {
  const student = state.students.find((s) => s.studentId === studentId);
  if (!student) return state;

  const generated = generate15WeekAttendanceForStudent(student, nowISO);
  const otherStudentsRecords = state.attendanceRecords.filter((r) => r.studentId !== studentId);
  const studentExisting = state.attendanceRecords.filter((r) => r.studentId === studentId);
  const makeupSessions = studentExisting.filter((r) => r.sessionType === 'SUSULAN_CARRY_OVER');

  const mergedRegular = generated.map((genRec) => {
    if (!preserveCompleted) return genRec;
    const prev = studentExisting.find(
      (r) => r.sessionType === 'REGULER' && r.linkedWeekNumber === genRec.linkedWeekNumber,
    );
    if (prev && prev.status !== 'scheduled') {
      return prev;
    }
    return genRec;
  });

  return {
    ...state,
    attendanceRecords: [...otherStudentsRecords, ...mergedRegular, ...makeupSessions],
    updatedAt: nowISO,
  };
}

export function applyUpdateQuestionStatus(
  state: TutorStoreState,
  params: {
    studentId: string;
    weekNumber: number;
    setType: 'SET_A' | 'SET_B';
    questionNumber: number;
    status: QuestionStatus;
    resolvedResult?: 'correct' | 'wrong_discussed';
    resolvedInWeek?: number;
    resolvedAttendanceId?: string;
    resolvedDate?: string;
    note?: string;
  },
  nowISO: string = new Date().toISOString(),
): TutorStoreState {
  const key = makeProgressKey(params.studentId, params.weekNumber);
  const prog = ensureStudentWeekProgress(state, params.studentId, params.weekNumber, nowISO);
  const listKey = params.setType === 'SET_A' ? 'setAQuestions' : 'setBQuestions';

  const nextList = prog[listKey].map((q) => {
    if (q.number !== params.questionNumber) return q;
    if (params.status === 'resolved_later') {
      return {
        ...q,
        status: 'resolved_later' as const,
        resolvedResult: params.resolvedResult ?? q.resolvedResult ?? 'correct',
        resolvedInWeek: params.resolvedInWeek ?? q.resolvedInWeek ?? params.weekNumber,
        resolvedAttendanceId: params.resolvedAttendanceId ?? q.resolvedAttendanceId,
        resolvedDate: params.resolvedDate ?? format(new Date(nowISO), 'yyyy-MM-dd'),
        note: params.note !== undefined ? params.note : q.note,
      };
    }
    return {
      number: q.number,
      status: params.status,
      note: params.note !== undefined ? params.note : q.note,
    };
  });

  const draft: StudentWeekProgress = {
    ...prog,
    [listKey]: nextList,
    updatedAt: nowISO,
  };

  return {
    ...state,
    weekProgress: {
      ...state.weekProgress,
      [key]: {
        ...draft,
        sessionStatus: deriveWeekSessionStatus(draft),
      },
    },
    updatedAt: nowISO,
  };
}

export function applyBulkMarkRemainingCarryOver(
  state: TutorStoreState,
  params: {
    studentId: string;
    weekNumber: number;
    setType: 'SET_A' | 'SET_B';
    fromNumber?: number;
  },
  nowISO: string = new Date().toISOString(),
): TutorStoreState {
  const key = makeProgressKey(params.studentId, params.weekNumber);
  const prog = ensureStudentWeekProgress(state, params.studentId, params.weekNumber, nowISO);
  const listKey = params.setType === 'SET_A' ? 'setAQuestions' : 'setBQuestions';
  const minNum = params.fromNumber ?? 1;

  const nextList = prog[listKey].map((q) => {
    if (q.number >= minNum && q.status === 'not_started') {
      return { ...q, status: 'carry_over' as const };
    }
    return q;
  });

  const draft: StudentWeekProgress = {
    ...prog,
    [listKey]: nextList,
    updatedAt: nowISO,
  };

  return {
    ...state,
    weekProgress: {
      ...state.weekProgress,
      [key]: {
        ...draft,
        sessionStatus: deriveWeekSessionStatus(draft),
      },
    },
    updatedAt: nowISO,
  };
}

export function applyToggleChecklistItem(
  state: TutorStoreState,
  studentId: string,
  weekNumber: number,
  itemId: string,
  nowISO: string = new Date().toISOString(),
): TutorStoreState {
  const key = makeProgressKey(studentId, weekNumber);
  const prog = ensureStudentWeekProgress(state, studentId, weekNumber, nowISO);
  const exists = prog.checkedItemIds.includes(itemId);
  const nextChecked = exists
    ? prog.checkedItemIds.filter((id) => id !== itemId)
    : [...prog.checkedItemIds, itemId];

  const draft: StudentWeekProgress = {
    ...prog,
    checkedItemIds: nextChecked,
    updatedAt: nowISO,
  };

  return {
    ...state,
    weekProgress: {
      ...state.weekProgress,
      [key]: {
        ...draft,
        sessionStatus: deriveWeekSessionStatus(draft),
      },
    },
    updatedAt: nowISO,
  };
}

export function applyUpdateWeekMeta(
  state: TutorStoreState,
  studentId: string,
  weekNumber: number,
  patch: {
    itemNote?: { itemId: string; note: string };
    setADurationMinutes?: number | null;
    dominantErrors?: ErrorCode[];
    tutorNote?: string;
    parentNote?: string;
  },
  nowISO: string = new Date().toISOString(),
): TutorStoreState {
  const key = makeProgressKey(studentId, weekNumber);
  const prog = ensureStudentWeekProgress(state, studentId, weekNumber, nowISO);

  const nextItemNotes = patch.itemNote
    ? { ...prog.itemNotes, [patch.itemNote.itemId]: patch.itemNote.note }
    : prog.itemNotes;

  const draft: StudentWeekProgress = {
    ...prog,
    itemNotes: nextItemNotes,
    setADurationMinutes:
      patch.setADurationMinutes !== undefined
        ? patch.setADurationMinutes
        : prog.setADurationMinutes,
    dominantErrors:
      patch.dominantErrors !== undefined ? patch.dominantErrors : prog.dominantErrors,
    tutorNote: patch.tutorNote !== undefined ? patch.tutorNote : prog.tutorNote,
    parentNote: patch.parentNote !== undefined ? patch.parentNote : prog.parentNote,
    updatedAt: nowISO,
  };

  return {
    ...state,
    weekProgress: {
      ...state.weekProgress,
      [key]: {
        ...draft,
        sessionStatus: deriveWeekSessionStatus(draft),
      },
    },
    updatedAt: nowISO,
  };
}

// ============================================================================
// BACKUP EXPORT / IMPORT JSON & SYNC KE MOCK SHEETS DB
// ============================================================================

export function syncStudentProfileToMockSheets(
  student: StudentProfile,
  regenerateSchedule: boolean = false,
): void {
  upsertStudentInMockDb(studentProfileToSheetRow(student), regenerateSchedule);
}

export function buildFullBackupJson(tutorStore: TutorStoreState): string {
  const payload: TkaFullBackupPayload = {
    backupVersion: 1,
    exportedAtISO: new Date().toISOString(),
    tutorStore,
    mockSheetsDb: loadMockSheetsDb(),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseAndRestoreFullBackupJson(rawJson: string): TutorStoreState {
  const parsed = JSON.parse(rawJson) as Partial<TkaFullBackupPayload>;
  if (
    !parsed ||
    parsed.backupVersion !== 1 ||
    !parsed.tutorStore ||
    !Array.isArray(parsed.tutorStore.students) ||
    !Array.isArray(parsed.tutorStore.attendanceRecords) ||
    !parsed.tutorStore.weekProgress
  ) {
    throw new Error('Format file JSON Backup tidak valid atau versi tidak dikenali.');
  }

  saveTutorStore(parsed.tutorStore);
  if (parsed.mockSheetsDb && Array.isArray(parsed.mockSheetsDb['2_Students'])) {
    saveMockSheetsDb(parsed.mockSheetsDb);
  }
  return parsed.tutorStore;
}
