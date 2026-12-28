import type {
  DualMetricScore,
  IntegrityStatus,
  QuestionBankItem,
  QuestionRecord,
  SheetQuestionLogRow,
  StudentAnswerValue,
  TkaPredicate,
  WeeklyAdaptiveMastery,
} from '@/types';

/**
 * Predikat resmi TKA Kemendikdasmen skala 0-100:
 * - Kurang   : < 33.33
 * - Memadai  : 33.33 - 56.66
 * - Baik     : 56.67 - 94.99
 * - Istimewa : >= 95.00
 */
export function getTkaPredicate(score: number): TkaPredicate {
  if (score >= 95) return 'Istimewa';
  if (score >= 56.67) return 'Baik';
  if (score >= 33.33) return 'Memadai';
  return 'Kurang';
}

/**
 * Dual-Metric Scoring (Jujur & Adil untuk kondisi Carry-Over di lapangan):
 * 1. Coverage: berapa soal sudah terbahas (correct + wrong_discussed + resolved_later)
 * 2. Effective Accuracy: akurasi dari soal yang sudah terbahas saja
 * 3. Full Target Score: skor terhadap total target (30 Set A atau 20 Set B)
 */
export function calculateDualMetricScore(questions: QuestionRecord[]): DualMetricScore {
  const totalQuestions = questions.length;
  let attemptedCount = 0;
  let correctCount = 0;
  let carryOverCount = 0;
  let resolvedLaterCount = 0;

  for (const q of questions) {
    if (q.status === 'correct') {
      attemptedCount += 1;
      correctCount += 1;
    } else if (q.status === 'wrong_discussed') {
      attemptedCount += 1;
    } else if (q.status === 'carry_over') {
      carryOverCount += 1;
    } else if (q.status === 'resolved_later') {
      attemptedCount += 1;
      resolvedLaterCount += 1;
      if (q.resolvedResult === 'correct') {
        correctCount += 1;
      }
    }
  }

  const coveragePercent =
    totalQuestions > 0 ? Number(((attemptedCount / totalQuestions) * 100).toFixed(2)) : 0;
  const effectiveAccuracy =
    attemptedCount > 0 ? Number(((correctCount / attemptedCount) * 100).toFixed(2)) : null;
  const fullTargetScore =
    totalQuestions > 0 ? Number(((correctCount / totalQuestions) * 100).toFixed(2)) : 0;

  return {
    totalQuestions,
    attemptedCount,
    correctCount,
    carryOverCount,
    resolvedLaterCount,
    coveragePercent,
    effectiveAccuracy,
    fullTargetScore,
    effectivePredicate: effectiveAccuracy !== null ? getTkaPredicate(effectiveAccuracy) : null,
  };
}

/**
 * Validasi jawaban siswa di sisi server / mock engine untuk 3 format resmi TKA: PG, MCMA, KATEGORI.
 */
export function evaluateStudentAnswer(
  question: QuestionBankItem,
  studentAnswer: StudentAnswerValue,
): boolean {
  if (question.questionType === 'PG') {
    if (typeof studentAnswer !== 'string') return false;
    return studentAnswer.trim().toUpperCase() === question.correctAnswer.trim().toUpperCase();
  }

  if (question.questionType === 'MCMA') {
    if (!Array.isArray(studentAnswer)) return false;
    const normalizedStudent = Array.from(
      new Set(studentAnswer.map((s) => String(s).trim())),
    ).sort();
    const normalizedCorrect = Array.from(
      new Set(question.correctAnswer.map((s) => String(s).trim())),
    ).sort();
    if (normalizedStudent.length !== normalizedCorrect.length) return false;
    return normalizedStudent.every((val, idx) => val === normalizedCorrect[idx]);
  }

  // KATEGORI
  if (
    typeof studentAnswer !== 'object' ||
    studentAnswer === null ||
    Array.isArray(studentAnswer)
  ) {
    return false;
  }

  const correctEntries = Object.entries(question.correctAnswer);
  if (correctEntries.length === 0) return false;
  return correctEntries.every(([rowId, expectedLabel]) => {
    const actual = studentAnswer[rowId];
    return typeof actual === 'string' && actual.trim() === expectedLabel.trim();
  });
}

export function getIntegrityStatus(violationCount: number): IntegrityStatus {
  if (violationCount <= 0) return '100_FOKUS';
  if (violationCount <= 2) return 'PERLU_PERHATIAN';
  return 'FLAG_INTEGRITY';
}

export interface LevelAccuracyBreakdown {
  l1Accuracy: number | null;
  l2Accuracy: number | null;
  l3Accuracy: number | null;
  l1Total: number;
  l2Total: number;
  l3Total: number;
  weeklyAdaptiveLevel: WeeklyAdaptiveMastery;
}

/**
 * Menghitung Review Level Mingguan Siswa sesuai Spesifikasi Fitur 4C:
 * - L3_PENALARAN: akurasi L2 >= 75% (atau tidak ada L2 karena sudah melesat di L3) & akurasi L3 >= 65% & minimal 4 soal L3 terlewati
 * - L2_APLIKASI : akurasi L1 >= 75% (atau mulai di L2 pada Fase 2) & akurasi L2 >= 65%
 * - L1_FONDASI  : selain kondisi di atas
 */
export function calculateWeeklyAdaptiveMastery(
  logs: SheetQuestionLogRow[],
): LevelAccuracyBreakdown {
  const buckets = {
    L1: { total: 0, correct: 0 },
    L2: { total: 0, correct: 0 },
    L3: { total: 0, correct: 0 },
  };

  for (const log of logs) {
    buckets[log.levelServed].total += 1;
    if (log.isCorrect) {
      buckets[log.levelServed].correct += 1;
    }
  }

  const pct = (b: { total: number; correct: number }): number | null =>
    b.total > 0 ? Number(((b.correct / b.total) * 100).toFixed(1)) : null;

  const l1Accuracy = pct(buckets.L1);
  const l2Accuracy = pct(buckets.L2);
  const l3Accuracy = pct(buckets.L3);

  const l2MeetsL3 = l2Accuracy === null ? true : l2Accuracy >= 75;
  const l1MeetsL2 = l1Accuracy === null ? true : l1Accuracy >= 75;

  let weeklyAdaptiveLevel: WeeklyAdaptiveMastery = 'L1_FONDASI';
  if (buckets.L3.total >= 4 && (l3Accuracy ?? 0) >= 65 && l2MeetsL3) {
    weeklyAdaptiveLevel = 'L3_PENALARAN';
  } else if (buckets.L2.total > 0 && (l2Accuracy ?? 0) >= 65 && l1MeetsL2) {
    weeklyAdaptiveLevel = 'L2_APLIKASI';
  }

  return {
    l1Accuracy,
    l2Accuracy,
    l3Accuracy,
    l1Total: buckets.L1.total,
    l2Total: buckets.L2.total,
    l3Total: buckets.L3.total,
    weeklyAdaptiveLevel,
  };
}
