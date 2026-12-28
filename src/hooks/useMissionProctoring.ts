import { useCallback, useEffect, useRef } from 'react';
import { gasApi } from '@/services/gasApi';
import type { LogProctoringEventResponse, ProctoringEventType } from '@/types';

export interface ImmediateProctoringEvent {
  clientEventId: string;
  eventType: ProctoringEventType;
  awayDurationSeconds: number;
}

export interface ProctoringViolationMeta {
  eventType: ProctoringEventType;
  awayDurationSeconds: number;
  clientEventId?: string;
}

export interface UseMissionProctoringOptions {
  /** Aktif HANYA saat soal aktif sedang dikerjakan (jeda otomatis saat baca pembahasan atau mode review) */
  enabled: boolean;
  attemptId: string | null;
  studentId: string | null;
  missionCode: string | null;
  /** Grace period dalam detik untuk mencegah false positive (default 2 detik) */
  graceSeconds?: number;
  /** Dipanggil SEKETIKA (0 ms, sinkron) saat siswa kembali dari pindah tab/jendela >= graceSeconds sebelum server selesai merespons */
  onImmediateViolation?: (event: ImmediateProctoringEvent) => void;
  onViolationLogged: (
    response: LogProctoringEventResponse,
    meta: ProctoringViolationMeta,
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
  onImmediateViolation?: (event: ImmediateProctoringEvent) => void;
  onViolationLogged: (
    response: LogProctoringEventResponse,
    meta: ProctoringViolationMeta,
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
  onImmediateViolation,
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
  let eventSeq = 0;

  const reportEvent = async (
    eventType: ProctoringEventType,
    awayDurationSeconds: number,
    clientEventId?: string,
  ) => {
    const res = await logEventFn({
      attemptId,
      studentId,
      missionCode,
      eventType,
      awayDurationSeconds,
    });
    if (res.ok && res.data) {
      onViolationLogged(res.data, { eventType, awayDurationSeconds, clientEventId });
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
    const now = nowFn();
    const elapsedMs = Math.max(0, now - leaveStartedAt);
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
    const clientEventId = `local-proc-${now}-${++eventSeq}`;

    // Tampilkan peringatan proctoring secara INSTAN (0 ms) tepat saat siswa kembali fokus,
    // sementara pencatatan resmi ke server GAS berjalan di latar belakang.
    onImmediateViolation?.({
      clientEventId,
      eventType,
      awayDurationSeconds: roundedAway,
    });

    void reportEvent(eventType, roundedAway, clientEventId);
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

  const handleReturnInteraction: EventListener = () => {
    if (leaveStartedAt !== null && !doc.hidden) {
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
    if (leaveStartedAt !== null && !doc.hidden) {
      finishLeave();
    }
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
  doc.addEventListener('pointerdown', handleReturnInteraction);
  doc.addEventListener('contextmenu', handleBlockedCopyAction);
  doc.addEventListener('copy', handleBlockedCopyAction);
  doc.addEventListener('cut', handleBlockedCopyAction);
  win.addEventListener('keydown', handleKeyDown);

  return () => {
    leaveStartedAt = null;
    doc.removeEventListener('visibilitychange', handleVisibilityChange);
    win.removeEventListener('blur', handleWindowBlur);
    win.removeEventListener('focus', handleWindowFocus);
    doc.removeEventListener('pointerdown', handleReturnInteraction);
    doc.removeEventListener('contextmenu', handleBlockedCopyAction);
    doc.removeEventListener('copy', handleBlockedCopyAction);
    doc.removeEventListener('cut', handleBlockedCopyAction);
    win.removeEventListener('keydown', handleKeyDown);
  };
}

/**
 * Hook Proctoring Browser (Fitur 6 Blueprint):
 * - Memantau `document.visibilitychange` (pindah tab / minimize di desktop & HP)
 * - Memantau `window.blur` / `window.focus` + interaksi kembali (pindah aplikasi / kalkulator / split-screen)
 * - Memblokir klik kanan (`contextmenu`), `copy`, `cut`, dan shortcut Ctrl+C / Cmd+C
 * - Menerapkan grace period 2 detik agar sentuhan notifikasi OS tidak langsung memotong streak
 * - Memicu peringatan secara instan (0 ms) via `onImmediateViolation` lalu menyinkronkan ke server GAS
 * - Otomatis jeda saat `enabled === false` (membaca pembahasan / mode review)
 */
export function useMissionProctoring({
  enabled,
  attemptId,
  studentId,
  missionCode,
  graceSeconds = 2,
  onImmediateViolation,
  onViolationLogged,
  onSoftNotice,
}: UseMissionProctoringOptions): void {
  const onImmediateViolationRef = useRef(onImmediateViolation);
  const onViolationLoggedRef = useRef(onViolationLogged);
  const onSoftNoticeRef = useRef(onSoftNotice);
  onImmediateViolationRef.current = onImmediateViolation;
  onViolationLoggedRef.current = onViolationLogged;
  onSoftNoticeRef.current = onSoftNotice;

  const stableOnImmediate = useCallback((event: ImmediateProctoringEvent) => {
    onImmediateViolationRef.current?.(event);
  }, []);

  const stableOnViolation = useCallback(
    (response: LogProctoringEventResponse, meta: ProctoringViolationMeta) => {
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
      onImmediateViolation: stableOnImmediate,
      onViolationLogged: stableOnViolation,
      onSoftNotice: stableOnSoftNotice,
    });
  }, [
    enabled,
    attemptId,
    studentId,
    missionCode,
    graceSeconds,
    stableOnImmediate,
    stableOnViolation,
    stableOnSoftNotice,
  ]);
}
