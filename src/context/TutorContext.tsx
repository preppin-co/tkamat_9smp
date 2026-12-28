import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { RPP_WEEK_TEMPLATES } from '@/data/rppSeed';
import {
  applyAddMakeupSession,
  applyBulkMarkRemainingCarryOver,
  applyCheckInAttendance,
  applyGenerate15WeekSchedule,
  applyToggleChecklistItem,
  applyUpdateAttendanceRecord,
  applyUpdateQuestionStatus,
  applyUpdateWeekMeta,
  buildFullBackupJson,
  createEmptyWeekProgress,
  ensureStudentWeekProgress,
  loadTutorStore,
  makeProgressKey,
  parseAndRestoreFullBackupJson,
  resetTutorStore,
  saveTutorStore,
  syncStudentProfileToMockSheets,
  type TutorStoreState,
} from '@/services/tutorStorage';
import { clearAllLocalDraftsAndQueue } from '@/services/draftAutosave';
import { resetMockSheetsDb } from '@/services/mockSheetsDb';
import type {
  AttendanceRecord,
  AttendanceStatus,
  ErrorCode,
  QuestionStatus,
  ScheduleConflict,
  StudentProfile,
  StudentWeekProgress,
  TutorSheetStudentSummary,
} from '@/types';
import {
  detectScheduleConflicts,
  generate15WeekAttendanceForStudent,
} from '@/utils/scheduleGenerator';

export interface CarryOverEntry {
  studentId: string;
  weekNumber: number;
  weekTitle: string;
  setType: 'SET_A' | 'SET_B';
  questionNumber: number;
  note?: string;
}

export interface ResolvedCarryOverEntry {
  studentId: string;
  weekNumber: number;
  weekTitle: string;
  setType: 'SET_A' | 'SET_B';
  questionNumber: number;
  resolvedResult: 'correct' | 'wrong_discussed';
  resolvedInWeek?: number;
  resolvedAttendanceId?: string;
  resolvedDate?: string;
}

interface TutorContextValue {
  store: TutorStoreState;
  students: StudentProfile[];
  activeStudent: StudentProfile;
  activeStudentId: string;
  setActiveStudentId: (studentId: string) => void;
  conflicts: ScheduleConflict[];

  // Student Profile & Backup Actions
  updateStudentProfile: (student: StudentProfile, regenerateMissionSchedule?: boolean) => void;
  syncStudentsFromSheet: (sheetStudents: TutorSheetStudentSummary[]) => void;
  addNewStudent: (input: {
    name: string;
    school: string;
    accentColor: string;
    targetScore: number;
    pinCode: string;
    dayOfWeek: number;
    startTime: string;
    durationMinutes: number;
    programStartDate: string;
  }) => StudentProfile;
  exportBackupJson: () => string;
  importBackupJson: (jsonText: string) => void;
  resetAllDemoData: () => void;

  // Attendance & Schedule Actions
  generate15WeekSchedule: (studentId: string, preserveCompleted?: boolean) => void;
  checkInAttendance: (
    attendanceId: string,
    options?: {
      status?: Extract<AttendanceStatus, 'hadir' | 'hadir_terlambat' | 'sesi_susulan'>;
      actualDate?: string;
      actualStartTime?: string;
      actualEndTime?: string;
      actualDurationMinutes?: number;
      lateMinutes?: number;
      reasonOrNote?: string;
    },
  ) => void;
  updateAttendanceRecord: (
    attendanceId: string,
    patch: Partial<AttendanceRecord> & { shiftSubsequentBy7Days?: boolean },
  ) => void;
  addMakeupSession: (input: {
    studentId: string;
    linkedWeekNumber: number;
    date: string;
    startTime: string;
    durationMinutes: number;
    reasonOrNote?: string;
    markAttended?: boolean;
  }) => void;
  deleteAttendanceRecord: (attendanceId: string) => void;

  // RPP Workspace & Carry-Over Actions
  getWeekProgress: (studentId: string, weekNumber: number) => StudentWeekProgress;
  toggleChecklistItem: (studentId: string, weekNumber: number, itemId: string) => void;
  updateQuestionStatus: (params: {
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
  }) => void;
  bulkMarkRemainingCarryOver: (
    studentId: string,
    weekNumber: number,
    setType: 'SET_A' | 'SET_B',
    fromNumber?: number,
  ) => void;
  updateWeekMeta: (
    studentId: string,
    weekNumber: number,
    patch: {
      itemNote?: { itemId: string; note: string };
      setADurationMinutes?: number | null;
      dominantErrors?: ErrorCode[];
      tutorNote?: string;
      parentNote?: string;
    },
  ) => void;
  getCarryOverEntries: (studentId: string) => CarryOverEntry[];
  getResolvedCarryOverEntries: (studentId: string) => ResolvedCarryOverEntry[];
}

const TutorContext = createContext<TutorContextValue | null>(null);

export const TutorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store, setStore] = useState<TutorStoreState>(() => loadTutorStore());

  useEffect(() => {
    saveTutorStore(store);
  }, [store]);

  const activeStudent = useMemo(() => {
    return (
      store.students.find((s) => s.studentId === store.activeStudentId) ?? store.students[0]
    );
  }, [store.students, store.activeStudentId]);

  const studentNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of store.students) {
      map[s.studentId] = s.name;
    }
    return map;
  }, [store.students]);

  const conflicts = useMemo(
    () => detectScheduleConflicts(store.attendanceRecords, studentNameMap),
    [store.attendanceRecords, studentNameMap],
  );

  const setActiveStudentId = useCallback((studentId: string) => {
    setStore((prev) => {
      if (!prev.students.some((s) => s.studentId === studentId)) return prev;
      return { ...prev, activeStudentId: studentId };
    });
  }, []);

  const updateStudentProfile = useCallback(
    (updated: StudentProfile, regenerateMissionSchedule: boolean = false) => {
      setStore((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.studentId === updated.studentId ? updated : s,
        ),
        updatedAt: new Date().toISOString(),
      }));
      syncStudentProfileToMockSheets(updated, regenerateMissionSchedule);
    },
    [],
  );

  const syncStudentsFromSheet = useCallback((sheetStudents: TutorSheetStudentSummary[]) => {
    if (!Array.isArray(sheetStudents) || sheetStudents.length === 0) return;
    const nowISO = new Date().toISOString();

    setStore((prev) => {
      const sheetMap = new Map(sheetStudents.map((s) => [s.studentId, s]));
      const nextStudents: StudentProfile[] = prev.students.map((existing) => {
        const remote = sheetMap.get(existing.studentId);
        if (!remote) return existing;
        const parsedDate =
          remote.programStartISO && remote.programStartISO.length >= 10
            ? remote.programStartISO.slice(0, 10)
            : existing.routineSchedule.programStartDate;
        return {
          ...existing,
          name: remote.name || existing.name,
          school: remote.school || existing.school,
          pinCode: remote.pinCode || existing.pinCode,
          accentColor: remote.accentColor || existing.accentColor,
          active: remote.active,
          routineSchedule: {
            ...existing.routineSchedule,
            dayOfWeek: Number.isFinite(remote.routineDayOfWeek)
              ? remote.routineDayOfWeek
              : existing.routineSchedule.dayOfWeek,
            programStartDate: parsedDate,
          },
        };
      });

      let nextAttendance = prev.attendanceRecords;
      let nextWeekProgress = prev.weekProgress;

      // Tambahkan siswa baru yang dibuat langsung di Tab 2_Students Google Sheets
      for (const remote of sheetStudents) {
        if (nextStudents.some((s) => s.studentId === remote.studentId)) continue;
        const parsedDate =
          remote.programStartISO && remote.programStartISO.length >= 10
            ? remote.programStartISO.slice(0, 10)
            : nowISO.slice(0, 10);
        const added: StudentProfile = {
          studentId: remote.studentId,
          name: remote.name || remote.studentId,
          school: remote.school || 'SMP',
          accentColor: remote.accentColor || '#7C3AED',
          targetScore: 90,
          pinCode: remote.pinCode || '3333',
          routineSchedule: {
            dayOfWeek: Number.isFinite(remote.routineDayOfWeek) ? remote.routineDayOfWeek : 2,
            startTime: '16:00',
            durationMinutes: 120,
            programStartDate: parsedDate,
          },
          gamification: {
            currentStreak: 0,
            bestStreak: 0,
            totalPoints: 0,
            lastCompletedMissionId: null,
          },
          active: remote.active,
          createdAt: nowISO,
        };
        nextStudents.push(added);
        nextAttendance = [...nextAttendance, ...generate15WeekAttendanceForStudent(added, nowISO)];
        nextWeekProgress = { ...nextWeekProgress };
        for (const rpp of RPP_WEEK_TEMPLATES) {
          nextWeekProgress[makeProgressKey(added.studentId, rpp.weekNumber)] =
            createEmptyWeekProgress(added.studentId, rpp.weekNumber, nowISO);
        }
      }

      return {
        ...prev,
        students: nextStudents,
        attendanceRecords: nextAttendance,
        weekProgress: nextWeekProgress,
        updatedAt: nowISO,
      };
    });
  }, []);

  const addNewStudent = useCallback(
    (input: {
      name: string;
      school: string;
      accentColor: string;
      targetScore: number;
      pinCode: string;
      dayOfWeek: number;
      startTime: string;
      durationMinutes: number;
      programStartDate: string;
    }): StudentProfile => {
      const nowISO = new Date().toISOString();
      const newStudent: StudentProfile = {
        studentId: `student-${Date.now().toString(36)}`,
        name: input.name.trim() || 'Siswa Baru',
        school: input.school.trim() || 'SMP',
        accentColor: input.accentColor || '#7C3AED',
        targetScore: input.targetScore || 90,
        pinCode: input.pinCode.trim() || '3333',
        routineSchedule: {
          dayOfWeek: input.dayOfWeek,
          startTime: input.startTime || '16:00',
          durationMinutes: input.durationMinutes || 120,
          programStartDate: input.programStartDate,
        },
        gamification: {
          currentStreak: 0,
          bestStreak: 0,
          totalPoints: 0,
          lastCompletedMissionId: null,
        },
        active: true,
        createdAt: nowISO,
      };

      const generatedAtt = generate15WeekAttendanceForStudent(newStudent, nowISO);

      setStore((prev) => {
        const nextWeekProg = { ...prev.weekProgress };
        for (const rpp of RPP_WEEK_TEMPLATES) {
          nextWeekProg[makeProgressKey(newStudent.studentId, rpp.weekNumber)] =
            createEmptyWeekProgress(newStudent.studentId, rpp.weekNumber, nowISO);
        }
        return {
          ...prev,
          activeStudentId: newStudent.studentId,
          students: [...prev.students, newStudent],
          attendanceRecords: [...prev.attendanceRecords, ...generatedAtt],
          weekProgress: nextWeekProg,
          updatedAt: nowISO,
        };
      });

      syncStudentProfileToMockSheets(newStudent, true);
      return newStudent;
    },
    [],
  );

  const exportBackupJson = useCallback(() => buildFullBackupJson(store), [store]);

  const importBackupJson = useCallback((jsonText: string) => {
    const restored = parseAndRestoreFullBackupJson(jsonText);
    setStore(restored);
  }, []);

  const resetAllDemoData = useCallback(() => {
    const now = new Date();
    clearAllLocalDraftsAndQueue();
    resetMockSheetsDb(now);
    const fresh = resetTutorStore(now);
    setStore(fresh);
  }, []);

  const generate15WeekSchedule = useCallback(
    (studentId: string, preserveCompleted: boolean = true) => {
      setStore((prev) => applyGenerate15WeekSchedule(prev, studentId, preserveCompleted));
    },
    [],
  );

  const checkInAttendance = useCallback(
    (
      attendanceId: string,
      options?: {
        status?: Extract<AttendanceStatus, 'hadir' | 'hadir_terlambat' | 'sesi_susulan'>;
        actualDate?: string;
        actualStartTime?: string;
        actualEndTime?: string;
        actualDurationMinutes?: number;
        lateMinutes?: number;
        reasonOrNote?: string;
      },
    ) => {
      setStore((prev) => applyCheckInAttendance(prev, attendanceId, options));
    },
    [],
  );

  const updateAttendanceRecord = useCallback(
    (
      attendanceId: string,
      patch: Partial<AttendanceRecord> & { shiftSubsequentBy7Days?: boolean },
    ) => {
      setStore((prev) => applyUpdateAttendanceRecord(prev, attendanceId, patch));
    },
    [],
  );

  const addMakeupSession = useCallback(
    (input: {
      studentId: string;
      linkedWeekNumber: number;
      date: string;
      startTime: string;
      durationMinutes: number;
      reasonOrNote?: string;
      markAttended?: boolean;
    }) => {
      setStore((prev) => applyAddMakeupSession(prev, input));
    },
    [],
  );

  const deleteAttendanceRecord = useCallback((attendanceId: string) => {
    setStore((prev) => {
      const target = prev.attendanceRecords.find((r) => r.id === attendanceId);
      if (!target) return prev;
      const nextAttendance = prev.attendanceRecords.filter((r) => r.id !== attendanceId);
      const key = makeProgressKey(target.studentId, target.linkedWeekNumber);
      const prog = prev.weekProgress[key];
      const nextWeekProg = { ...prev.weekProgress };
      if (prog) {
        nextWeekProg[key] = {
          ...prog,
          attendanceIds: prog.attendanceIds.filter((id) => id !== attendanceId),
        };
      }
      return {
        ...prev,
        attendanceRecords: nextAttendance,
        weekProgress: nextWeekProg,
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const getWeekProgress = useCallback(
    (studentId: string, weekNumber: number) =>
      ensureStudentWeekProgress(store, studentId, weekNumber),
    [store],
  );

  const toggleChecklistItem = useCallback(
    (studentId: string, weekNumber: number, itemId: string) => {
      setStore((prev) => applyToggleChecklistItem(prev, studentId, weekNumber, itemId));
    },
    [],
  );

  const updateQuestionStatus = useCallback(
    (params: {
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
    }) => {
      setStore((prev) => applyUpdateQuestionStatus(prev, params));
    },
    [],
  );

  const bulkMarkRemainingCarryOver = useCallback(
    (studentId: string, weekNumber: number, setType: 'SET_A' | 'SET_B', fromNumber?: number) => {
      setStore((prev) =>
        applyBulkMarkRemainingCarryOver(prev, { studentId, weekNumber, setType, fromNumber }),
      );
    },
    [],
  );

  const updateWeekMeta = useCallback(
    (
      studentId: string,
      weekNumber: number,
      patch: {
        itemNote?: { itemId: string; note: string };
        setADurationMinutes?: number | null;
        dominantErrors?: ErrorCode[];
        tutorNote?: string;
        parentNote?: string;
      },
    ) => {
      setStore((prev) => applyUpdateWeekMeta(prev, studentId, weekNumber, patch));
    },
    [],
  );

  const getCarryOverEntries = useCallback(
    (studentId: string): CarryOverEntry[] => {
      const entries: CarryOverEntry[] = [];
      for (const rpp of RPP_WEEK_TEMPLATES) {
        const prog = store.weekProgress[makeProgressKey(studentId, rpp.weekNumber)];
        if (!prog) continue;
        for (const q of prog.setAQuestions) {
          if (q.status === 'carry_over') {
            entries.push({
              studentId,
              weekNumber: rpp.weekNumber,
              weekTitle: rpp.title,
              setType: 'SET_A',
              questionNumber: q.number,
              note: q.note,
            });
          }
        }
        for (const q of prog.setBQuestions) {
          if (q.status === 'carry_over') {
            entries.push({
              studentId,
              weekNumber: rpp.weekNumber,
              weekTitle: rpp.title,
              setType: 'SET_B',
              questionNumber: q.number,
              note: q.note,
            });
          }
        }
      }
      return entries;
    },
    [store.weekProgress],
  );

  const getResolvedCarryOverEntries = useCallback(
    (studentId: string): ResolvedCarryOverEntry[] => {
      const entries: ResolvedCarryOverEntry[] = [];
      for (const rpp of RPP_WEEK_TEMPLATES) {
        const prog = store.weekProgress[makeProgressKey(studentId, rpp.weekNumber)];
        if (!prog) continue;
        for (const q of prog.setAQuestions) {
          if (q.status === 'resolved_later') {
            entries.push({
              studentId,
              weekNumber: rpp.weekNumber,
              weekTitle: rpp.title,
              setType: 'SET_A',
              questionNumber: q.number,
              resolvedResult: q.resolvedResult ?? 'correct',
              resolvedInWeek: q.resolvedInWeek,
              resolvedAttendanceId: q.resolvedAttendanceId,
              resolvedDate: q.resolvedDate,
            });
          }
        }
        for (const q of prog.setBQuestions) {
          if (q.status === 'resolved_later') {
            entries.push({
              studentId,
              weekNumber: rpp.weekNumber,
              weekTitle: rpp.title,
              setType: 'SET_B',
              questionNumber: q.number,
              resolvedResult: q.resolvedResult ?? 'correct',
              resolvedInWeek: q.resolvedInWeek,
              resolvedAttendanceId: q.resolvedAttendanceId,
              resolvedDate: q.resolvedDate,
            });
          }
        }
      }
      return entries;
    },
    [store.weekProgress],
  );

  const value: TutorContextValue = {
    store,
    students: store.students,
    activeStudent,
    activeStudentId: activeStudent.studentId,
    setActiveStudentId,
    conflicts,
    updateStudentProfile,
    syncStudentsFromSheet,
    addNewStudent,
    exportBackupJson,
    importBackupJson,
    resetAllDemoData,
    generate15WeekSchedule,
    checkInAttendance,
    updateAttendanceRecord,
    addMakeupSession,
    deleteAttendanceRecord,
    getWeekProgress,
    toggleChecklistItem,
    updateQuestionStatus,
    bulkMarkRemainingCarryOver,
    updateWeekMeta,
    getCarryOverEntries,
    getResolvedCarryOverEntries,
  };

  return <TutorContext.Provider value={value}>{children}</TutorContext.Provider>;
};

export function useTutor(): TutorContextValue {
  const ctx = useContext(TutorContext);
  if (!ctx) {
    throw new Error('useTutor harus dipanggil di dalam <TutorProvider>');
  }
  return ctx;
}
