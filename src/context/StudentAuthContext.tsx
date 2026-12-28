import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { gasApi } from '@/services/gasApi';
import type {
  GetStudentDashboardResponse,
  StudentGamificationStats,
} from '@/types';

const STUDENT_SESSION_KEY = 'tka_student_session_v1';

export interface StudentSession {
  studentId: string;
  name: string;
  school: string;
  accentColor: string;
  sessionToken: string;
  gamification: StudentGamificationStats;
}

interface StudentAuthContextValue {
  session: StudentSession | null;
  dashboard: GetStudentDashboardResponse | null;
  serverTimeOffsetMs: number;
  loadingDashboard: boolean;
  dashboardError: string | null;
  login: (
    pinCode: string,
    studentId?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  refreshDashboard: () => Promise<void>;
  patchGamification: (patch: Partial<StudentGamificationStats>) => void;
}

const StudentAuthContext = createContext<StudentAuthContextValue | null>(null);

function loadStoredSession(): StudentSession | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(STUDENT_SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StudentSession;
    if (parsed && parsed.studentId && parsed.sessionToken) {
      return parsed;
    }
  } catch {
    // ignore corrupted session
  }
  return null;
}

function saveStoredSession(session: StudentSession | null): void {
  if (typeof window === 'undefined') return;
  if (!session) {
    window.localStorage.removeItem(STUDENT_SESSION_KEY);
    return;
  }
  window.localStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(session));
}

export const StudentAuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [session, setSession] = useState<StudentSession | null>(() => loadStoredSession());
  const [dashboard, setDashboard] = useState<GetStudentDashboardResponse | null>(null);
  const [serverTimeOffsetMs, setServerTimeOffsetMs] = useState<number>(0);
  const [loadingDashboard, setLoadingDashboard] = useState<boolean>(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const refreshDashboardForStudent = useCallback(async (studentId: string) => {
    setLoadingDashboard(true);
    setDashboardError(null);
    const res = await gasApi.getStudentDashboard({ studentId });
    if (res.ok && res.data) {
      const serverMs = new Date(res.serverNowISO).getTime();
      if (Number.isFinite(serverMs)) {
        setServerTimeOffsetMs(serverMs - Date.now());
      }
      setDashboard(res.data);
      setSession((prev) => {
        if (!prev || prev.studentId !== studentId) return prev;
        const updated: StudentSession = {
          ...prev,
          name: res.data!.name,
          school: res.data!.school,
          accentColor: res.data!.accentColor,
          gamification: res.data!.gamification,
        };
        saveStoredSession(updated);
        return updated;
      });
    } else {
      setDashboardError(res.error ?? 'Gagal memuat data dashboard siswa.');
    }
    setLoadingDashboard(false);
  }, []);

  useEffect(() => {
    if (session?.studentId) {
      void refreshDashboardForStudent(session.studentId);
    } else {
      setDashboard(null);
    }
  }, [session?.studentId, refreshDashboardForStudent]);

  const login = useCallback(
    async (
      pinCode: string,
      studentId?: string,
    ): Promise<{ ok: boolean; error?: string }> => {
      const res = await gasApi.loginStudent(
        studentId ? { studentId, pinCode } : { pinCode },
      );
      if (!res.ok || !res.data) {
        return { ok: false, error: res.error ?? 'INVALID_PIN' };
      }
      const nextSession: StudentSession = {
        studentId: res.data.studentId,
        name: res.data.name,
        school: res.data.school,
        accentColor: res.data.accentColor,
        sessionToken: res.data.sessionToken,
        gamification: res.data.gamification,
      };
      saveStoredSession(nextSession);
      setSession(nextSession);
      return { ok: true };
    },
    [],
  );

  const logout = useCallback(() => {
    saveStoredSession(null);
    setSession(null);
    setDashboard(null);
  }, []);

  const refreshDashboard = useCallback(async () => {
    if (!session?.studentId) return;
    await refreshDashboardForStudent(session.studentId);
  }, [session?.studentId, refreshDashboardForStudent]);

  const patchGamification = useCallback((patch: Partial<StudentGamificationStats>) => {
    setSession((prev) => {
      if (!prev) return prev;
      const updated: StudentSession = {
        ...prev,
        gamification: {
          ...prev.gamification,
          ...patch,
        },
      };
      saveStoredSession(updated);
      return updated;
    });
    setDashboard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        gamification: {
          ...prev.gamification,
          ...patch,
        },
      };
    });
  }, []);

  return (
    <StudentAuthContext.Provider
      value={{
        session,
        dashboard,
        serverTimeOffsetMs,
        loadingDashboard,
        dashboardError,
        login,
        logout,
        refreshDashboard,
        patchGamification,
      }}
    >
      {children}
    </StudentAuthContext.Provider>
  );
};

export function useStudentAuth(): StudentAuthContextValue {
  const ctx = useContext(StudentAuthContext);
  if (!ctx) {
    throw new Error('useStudentAuth harus dipanggil di dalam <StudentAuthProvider>');
  }
  return ctx;
}
