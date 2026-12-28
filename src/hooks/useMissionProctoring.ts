import { useCallback, useEffect, useRef } from 'react';
import { gasApi } from '@/services/gasApi';
import type { LogProctoringEventResponse, ProctoringEventType } from '@/types';

export interface UseMissionProctoringOptions {
  /** Aktif HANYA saat soal aktif sedang dikerjakan (jeda otomatis saat baca pembahasan atau mode review) */
  enabled: boolean;
  attemptId: string | null;
  studentId: string | null;
  missionCode: string | null;
  /** Grace period dalam detik untuk mencegah false positive (default 2 detik) */
  graceSeconds?: number;
  onViolationLogged: (
    response: LogProctoringEventResponse,
    meta: { eventType: ProctoringEventType; awayDurationSeconds: number },
  ) => void;
  onSoftNotice?: (message: string) => void;
}

export interface ProctoringDocumentTarget {
  readonly hidden: boolean;
  addEventListener: (type: string, listener: EventListener) => void;
  removeEventListener: (type: string, listener: EventListener) => void;
}

export interface ProctoringWindowTarget {
  addEventListener: (type: string, listener: EventListener) => void;
  removeEventListener: (type: string, listener: EventListener) => void;
}

export interface AttachMissionProctoringOptions {
  attemptId: string;
  studentId: string;
  missionCode: string;
  graceSeconds?: number;
  onViolationLogged: (
    response: LogProctoringEventResponse,
    meta: { eventType: ProctoringEventType; awayDurationSeconds: number },
  ) => void;
  onSoftNotice?: (message: string) => void;
  /** Dependency injection opsional untuk pengujian DOM event secara deterministik */
  doc?: ProctoringDocumentTarget;
  win?: ProctoringWindowTarget;
  nowFn?: () => number;
  logEventFn?: typeof gasApi.logProctoringEvent;
}

/**
 * Controller event DOM murni yang dipakai langsung oleh `useMissionProctoring`.
 * Mengembalikan fungsi cleanup untuk melepas seluruh listener (jeda otomatis saat baca pembahasan/review).
 */
export function attachMissionProctoringListeners({
  attemptId,
  studentId,
  missionCode,
  graceSeconds = 2,
  onViolationLogged,
  onSoftNotice,
  doc = document,
  win = window,
  nowFn = () => Date.now(),
  logEventFn = gasApi.logProctoringEvent,
}: AttachMissionProctoringOptions): () => void {
  let leaveStartedAt: number | null = null;
  let leaveEventType: 'TAB_SWITCH' | 'WINDOW_BLUR' = 'TAB_SWITCH';
  let lastCopyWarnAt = 0;

  const reportEvent = async (
    eventType: ProctoringEventType,
    awayDurationSeconds: number,
  ) => {
    const res = await logEventFn({
      attemptId,
      studentId,
      missionCode,
      eventType,
      awayDurationSeconds,
    });
    if (res.ok && res.data) {
      onViolationLogged(res.data, { eventType, awayDurationSeconds });
    }
  };

  const beginLeave = (type: 'TAB_SWITCH' | 'WINDOW_BLUR') => {
    if (leaveStartedAt === null) {
      leaveStartedAt = nowFn();
      leaveEventType = type;
    } else if (type === 'TAB_SWITCH') {
      // Prioritaskan TAB_SWITCH jika blur diikuti visibilitychange hidden
      leaveEventType = 'TAB_SWITCH';
    }
  };

  const finishLeave = () => {
    if (leaveStartedAt === null) return;
    const elapsedMs = Math.max(0, nowFn() - leaveStartedAt);
    const awayExactSec = elapsedMs / 1000;
    const eventType = leaveEventType;
    leaveStartedAt = null;

    if (awayExactSec < graceSeconds) {
      onSoftNotice?.(
        `Fokus sempat teralihkan (${awayExactSec.toFixed(1)}d < ${graceSeconds}d batas toleransi). Tetap berada di halaman misi.`,
      );
      // Catat soft event tanpa memotong poin/streak
      void reportEvent(eventType, Math.max(0, Math.floor(awayExactSec)));
      return;
    }

    const roundedAway = Math.max(graceSeconds, Math.round(awayExactSec));
    void reportEvent(eventType, roundedAway);
  };

  const handleVisibilityChange: EventListener = () => {
    if (doc.hidden) {
      beginLeave('TAB_SWITCH');
    } else {
      finishLeave();
    }
  };

  const handleWindowBlur: EventListener = () => {
    beginLeave('WINDOW_BLUR');
  };

  const handleWindowFocus: EventListener = () => {
    if (!doc.hidden) {
      finishLeave();
    }
  };

  const handleBlockedCopyAction: EventListener = (e) => {
    e.preventDefault();
    const now = nowFn();
    if (now - lastCopyWarnAt > 3000) {
      lastCopyWarnAt = now;
      onSoftNotice?.(
        'Menyalin teks soal atau klik kanan dinonaktifkan selama mengerjakan misi.',
      );
    }
  };

  const handleKeyDown: EventListener = (rawEvent) => {
    const e = rawEvent as KeyboardEvent;
    const key = (e.key ?? '').toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (key === 'c' || key === 'x')) {
      e.preventDefault();
      const now = nowFn();
      if (now - lastCopyWarnAt > 3000) {
        lastCopyWarnAt = now;
        onSoftNotice?.(
          'Shortcut salin (Ctrl/Cmd+C) diblokir saat soal aktif sedang dikerjakan.',
        );
      }
    }
  };

  doc.addEventListener('visibilitychange', handleVisibilityChange);
  win.addEventListener('blur', handleWindowBlur);
  win.addEventListener('focus', handleWindowFocus);
  doc.addEventListener('contextmenu', handleBlockedCopyAction);
  doc.addEventListener('copy', handleBlockedCopyAction);
  doc.addEventListener('cut', handleBlockedCopyAction);
  win.addEventListener('keydown', handleKeyDown);

  return () => {
    leaveStartedAt = null;
    doc.removeEventListener('visibilitychange', handleVisibilityChange);
    win.removeEventListener('blur', handleWindowBlur);
    win.removeEventListener('focus', handleWindowFocus);
    doc.removeEventListener('contextmenu', handleBlockedCopyAction);
    doc.removeEventListener('copy', handleBlockedCopyAction);
    doc.removeEventListener('cut', handleBlockedCopyAction);
    win.removeEventListener('keydown', handleKeyDown);
  };
}

/**
 * Hook Proctoring Browser (Fitur 6 Blueprint):
 * - Memantau `document.visibilitychange` (pindah tab / minimize di desktop & HP)
 * - Memantau `window.blur` / `window.focus` (pindah aplikasi / kalkulator / split-screen)
 * - Memblokir klik kanan (`contextmenu`), `copy`, `cut`, dan shortcut Ctrl+C / Cmd+C
 * - Menerapkan grace period 2 detik agar sentuhan notifikasi OS tidak langsung memotong streak
 * - Otomatis jeda saat `enabled === false` (membaca pembahasan / mode review)
 */
export function useMissionProctoring({
  enabled,
  attemptId,
  studentId,
  missionCode,
  graceSeconds = 2,
  onViolationLogged,
  onSoftNotice,
}: UseMissionProctoringOptions): void {
  const onViolationLoggedRef = useRef(onViolationLogged);
  const onSoftNoticeRef = useRef(onSoftNotice);
  onViolationLoggedRef.current = onViolationLogged;
  onSoftNoticeRef.current = onSoftNotice;

  const stableOnViolation = useCallback(
    (
      response: LogProctoringEventResponse,
      meta: { eventType: ProctoringEventType; awayDurationSeconds: number },
    ) => {
      onViolationLoggedRef.current(response, meta);
    },
    [],
  );

  const stableOnSoftNotice = useCallback((message: string) => {
    onSoftNoticeRef.current?.(message);
  }, []);

  useEffect(() => {
    if (!enabled || !attemptId || !studentId || !missionCode) return;
    return attachMissionProctoringListeners({
      attemptId,
      studentId,
      missionCode,
      graceSeconds,
      onViolationLogged: stableOnViolation,
      onSoftNotice: stableOnSoftNotice,
    });
  }, [enabled, attemptId, studentId, missionCode, graceSeconds, stableOnViolation, stableOnSoftNotice]);
}
