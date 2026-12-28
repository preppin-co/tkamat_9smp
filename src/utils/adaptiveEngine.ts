import type { AdaptiveLevel, QuestionBankItem } from '@/types';

const MAX_TIMELY_LEVEL_UP_SECONDS = 210;

/**
 * Menentukan level adaptif pembuka misi:
 * - Jika ada misi sebelumnya yang sudah selesai di minggu yang sama -> lanjut mulus dari endAdaptiveLevel
 * - Jika Misi 1 / pembuka minggu: Fase 1 (Minggu 1–7) mulai dari L1; Fase 2 (Minggu 8–15) mulai dari L2.
 */
export function getInitialAdaptiveLevel(
  weekNumber: number,
  previousMissionEndLevel?: AdaptiveLevel | null,
): AdaptiveLevel {
  if (previousMissionEndLevel) {
    return previousMissionEndLevel;
  }
  return weekNumber <= 7 ? 'L1' : 'L2';
}

export interface AdaptiveTransitionInput {
  currentLevel: AdaptiveLevel;
  consecutiveCorrect: number;
  consecutiveWrong: number;
  isCorrect: boolean;
  timeSpentSeconds: number;
}

export interface AdaptiveTransitionOutput {
  nextLevel: AdaptiveLevel;
  consecutiveCorrect: number;
  consecutiveWrong: number;
  direction: 'UP' | 'HOLD' | 'DOWN';
}

function stepUp(level: AdaptiveLevel): AdaptiveLevel {
  if (level === 'L1') return 'L2';
  return 'L3';
}

function stepDown(level: AdaptiveLevel): AdaptiveLevel {
  if (level === 'L3') return 'L2';
  return 'L1';
}

/**
 * Staircase Adaptive Engine (L1 <-> L2 <-> L3):
 * 1. NAIK LEVEL: 2x BENAR berturut-turut pada level saat ini DENGAN waktu <= 210 detik.
 * 2. BERTAHAN : selang-seling, benar 1x, atau benar namun terlalu lambat (> 210 detik).
 * 3. TURUN LEVEL: 2x SALAH berturut-turut pada level saat ini (Scaffolding Recovery).
 */
export function computeNextAdaptiveState(
  input: AdaptiveTransitionInput,
): AdaptiveTransitionOutput {
  const { currentLevel, isCorrect, timeSpentSeconds } = input;

  if (isCorrect) {
    const timely = timeSpentSeconds <= MAX_TIMELY_LEVEL_UP_SECONDS;
    const nextStreakCorrect = timely ? input.consecutiveCorrect + 1 : 0;

    if (nextStreakCorrect >= 2 && currentLevel !== 'L3') {
      return {
        nextLevel: stepUp(currentLevel),
        consecutiveCorrect: 0,
        consecutiveWrong: 0,
        direction: 'UP',
      };
    }

    return {
      nextLevel: currentLevel,
      consecutiveCorrect: nextStreakCorrect,
      consecutiveWrong: 0,
      direction: 'HOLD',
    };
  }

  // Salah
  const nextStreakWrong = input.consecutiveWrong + 1;
  if (nextStreakWrong >= 2 && currentLevel !== 'L1') {
    return {
      nextLevel: stepDown(currentLevel),
      consecutiveCorrect: 0,
      consecutiveWrong: 0,
      direction: 'DOWN',
    };
  }

  return {
    nextLevel: currentLevel,
    consecutiveCorrect: 0,
    consecutiveWrong: nextStreakWrong,
    direction: 'HOLD',
  };
}

const LEVEL_FALLBACK_ORDER: Record<AdaptiveLevel, AdaptiveLevel[]> = {
  L1: ['L1', 'L2', 'L3'],
  L2: ['L2', 'L1', 'L3'],
  L3: ['L3', 'L2', 'L1'],
};

const FORMAT_TIE_ORDER: Record<'PG' | 'MCMA' | 'KATEGORI', number> = {
  PG: 0,
  MCMA: 1,
  KATEGORI: 2,
};

function pickFormatBalancedQuestion(
  candidates: QuestionBankItem[],
  servedTypesInAttempt?: Array<'PG' | 'MCMA' | 'KATEGORI'>,
): QuestionBankItem | null {
  if (candidates.length === 0) return null;
  if (!servedTypesInAttempt || servedTypesInAttempt.length === 0) {
    // Soal pertama misi: pilih PG terlebih dahulu agar konsisten & ramah pembuka
    const sorted = [...candidates].sort(
      (a, b) =>
        FORMAT_TIE_ORDER[a.questionType] - FORMAT_TIE_ORDER[b.questionType] ||
        a.questionId.localeCompare(b.questionId),
    );
    return sorted[0];
  }

  const counts: Record<'PG' | 'MCMA' | 'KATEGORI', number> = { PG: 0, MCMA: 0, KATEGORI: 0 };
  for (const t of servedTypesInAttempt) {
    counts[t] = (counts[t] ?? 0) + 1;
  }

  const sorted = [...candidates].sort((a, b) => {
    const diffCount = counts[a.questionType] - counts[b.questionType];
    if (diffCount !== 0) return diffCount;
    const diffTie = FORMAT_TIE_ORDER[a.questionType] - FORMAT_TIE_ORDER[b.questionType];
    if (diffTie !== 0) return diffTie;
    return a.questionId.localeCompare(b.questionId);
  });
  return sorted[0];
}

/**
 * Memilih 1 soal aktif berikutnya dari Bank Soal sesuai level target dengan fallback kantong terdekat,
 * keseimbangan 3 format TKA (PG, MCMA, KATEGORI) per misi, dan jaminan tidak mengulang soal yang sudah dipakai.
 */
export function selectNextAdaptiveQuestion(params: {
  bank: QuestionBankItem[];
  weekNumber: number;
  targetLevel: AdaptiveLevel;
  excludeQuestionIds: Set<string>;
  servedTypesInAttempt?: Array<'PG' | 'MCMA' | 'KATEGORI'>;
}): QuestionBankItem | null {
  const { bank, weekNumber, targetLevel, excludeQuestionIds, servedTypesInAttempt } = params;
  const activeBank = bank.filter((q) => q.isActive);
  const weekPool = activeBank.filter(
    (q) => q.weekNumber === weekNumber && !excludeQuestionIds.has(q.questionId),
  );

  const fallbackLevels = LEVEL_FALLBACK_ORDER[targetLevel];

  // Prioritas 1: minggu yang sama sesuai urutan level target -> level terdekat
  for (const lvl of fallbackLevels) {
    const matches = weekPool.filter((q) => q.level === lvl);
    const chosen = pickFormatBalancedQuestion(matches, servedTypesInAttempt);
    if (chosen) return chosen;
  }

  // Prioritas 2 (fallback demo untuk minggu 3..15 bila bank soal minggu tsb belum diimpor):
  const otherWeeksPool = activeBank.filter((q) => !excludeQuestionIds.has(q.questionId));
  for (const lvl of fallbackLevels) {
    const matches = otherWeeksPool.filter((q) => q.level === lvl);
    const chosen = pickFormatBalancedQuestion(matches, servedTypesInAttempt);
    if (chosen) return chosen;
  }

  return null;
}
