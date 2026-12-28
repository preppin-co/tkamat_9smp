import type { StudentAnswerValue, SubmitAnswerPayload } from '@/types';

/**
 * Key persis sesuai blueprint: `draft_{attemptId}_q{order}`
 */
const DRAFT_PREFIX = 'draft_';
const OFFLINE_QUEUE_KEY = 'tka_offline_submit_queue_v1';

export interface SavedLocalDraft {
  attemptId: string;
  questionOrder: number;
  answer: StudentAnswerValue;
  updatedAtISO: string;
}

export interface QueuedSubmissionItem {
  idempotencyKey: string; // `${attemptId}:${questionOrder}`
  payload: SubmitAnswerPayload;
  queuedAtISO: string;
  retryCount: number;
}

const memoryFallback = new Map<string, string>();

function getStorageSafe(): {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
} {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return window.localStorage;
  }
  return {
    getItem: (k) => memoryFallback.get(k) ?? null,
    setItem: (k, v) => {
      memoryFallback.set(k, v);
    },
    removeItem: (k) => {
      memoryFallback.delete(k);
    },
  };
}

export function makeDraftStorageKey(attemptId: string, questionOrder: number): string {
  return `${DRAFT_PREFIX}${attemptId}_q${questionOrder}`;
}

export function saveLocalDraft(
  attemptId: string,
  questionOrder: number,
  answer: StudentAnswerValue,
): void {
  const storage = getStorageSafe();
  const payload: SavedLocalDraft = {
    attemptId,
    questionOrder,
    answer,
    updatedAtISO: new Date().toISOString(),
  };
  storage.setItem(makeDraftStorageKey(attemptId, questionOrder), JSON.stringify(payload));
}

export function loadLocalDraft(attemptId: string, questionOrder: number): SavedLocalDraft | null {
  const storage = getStorageSafe();
  const raw = storage.getItem(makeDraftStorageKey(attemptId, questionOrder));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SavedLocalDraft;
  } catch {
    return null;
  }
}

export function clearLocalDraft(attemptId: string, questionOrder: number): void {
  const storage = getStorageSafe();
  storage.removeItem(makeDraftStorageKey(attemptId, questionOrder));
}

export function loadOfflineSubmitQueue(): QueuedSubmissionItem[] {
  const storage = getStorageSafe();
  const raw = storage.getItem(OFFLINE_QUEUE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedSubmissionItem[]) : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineSubmission(payload: SubmitAnswerPayload): QueuedSubmissionItem[] {
  const storage = getStorageSafe();
  const key = `${payload.attemptId}:${payload.questionOrder}`;
  const existing = loadOfflineSubmitQueue();
  const prev = existing.find((item) => item.idempotencyKey === key);
  const filtered = existing.filter((item) => item.idempotencyKey !== key);
  const next: QueuedSubmissionItem[] = [
    ...filtered,
    {
      idempotencyKey: key,
      payload,
      queuedAtISO: prev?.queuedAtISO ?? new Date().toISOString(),
      retryCount: (prev?.retryCount ?? 0) + 1,
    },
  ];
  storage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(next));
  return next;
}

export function removeOfflineSubmission(attemptId: string, questionOrder: number): void {
  const storage = getStorageSafe();
  const key = `${attemptId}:${questionOrder}`;
  const filtered = loadOfflineSubmitQueue().filter((item) => item.idempotencyKey !== key);
  storage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(filtered));
}

export function findQueuedSubmission(
  attemptId: string,
  questionOrder: number,
): QueuedSubmissionItem | null {
  const key = `${attemptId}:${questionOrder}`;
  return loadOfflineSubmitQueue().find((item) => item.idempotencyKey === key) ?? null;
}

export function clearAllLocalDraftsAndQueue(): void {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && (key.startsWith(DRAFT_PREFIX) || key === OFFLINE_QUEUE_KEY)) {
        toRemove.push(key);
      }
    }
    for (const k of toRemove) {
      window.localStorage.removeItem(k);
    }
    return;
  }

  for (const key of Array.from(memoryFallback.keys())) {
    if (key.startsWith(DRAFT_PREFIX) || key === OFFLINE_QUEUE_KEY) {
      memoryFallback.delete(key);
    }
  }
}
