import Papa from 'papaparse';
import type {
  AdaptiveLevel,
  ElementType,
  KategoriOptions,
  McmaOption,
  PgOption,
  QuestionBankItem,
  QuestionType,
  SafeActiveQuestion,
  SheetQuestionBankRow,
} from '@/types';

interface RawCsvQuestionRow {
  questionId: string;
  weekNumber: string;
  element: string;
  level: string;
  questionType: string;
  stimulusText: string;
  questionTextLatex: string;
  optionsJson: string;
  correctAnswerJson: string;
  explanationLatex: string;
  targetSeconds: string;
  isActive: string;
}

/**
 * Mengurai string CSV berformat Tab 4_Question_Bank menggunakan PapaParse
 * menjadi array SheetQuestionBankRow yang tervalidasi.
 */
export function parseQuestionBankCsv(csvText: string): SheetQuestionBankRow[] {
  const parsed = Papa.parse<RawCsvQuestionRow>(csvText.trim(), {
    header: true,
    skipEmptyLines: true,
  });

  if (parsed.errors.length > 0) {
    const fatal = parsed.errors[0];
    throw new Error(`CSV parse error di baris ${fatal.row ?? '?'}: ${fatal.message}`);
  }

  return parsed.data.map((row) => ({
    questionId: (row.questionId ?? '').trim(),
    weekNumber: Number(row.weekNumber),
    element: (row.element ?? 'BILANGAN').trim() as ElementType,
    level: (row.level ?? 'L1').trim() as AdaptiveLevel,
    questionType: (row.questionType ?? 'PG').trim().toUpperCase() as QuestionType,
    stimulusText: row.stimulusText ?? '',
    questionTextLatex: row.questionTextLatex ?? '',
    optionsJson: row.optionsJson ?? '[]',
    correctAnswerJson: row.correctAnswerJson ?? '""',
    explanationLatex: row.explanationLatex ?? '',
    targetSeconds: Number(row.targetSeconds) || 150,
    isActive: String(row.isActive ?? 'TRUE').trim().toUpperCase() === 'TRUE',
  }));
}

/**
 * Mengonversi SheetQuestionBankRow (dengan kolom JSON string) menjadi typed QuestionBankItem.
 */
export function hydrateQuestionRow(row: SheetQuestionBankRow): QuestionBankItem {
  const base = {
    questionId: row.questionId,
    weekNumber: Number(row.weekNumber),
    element: row.element,
    level: row.level,
    stimulusText: row.stimulusText ?? '',
    questionTextLatex: row.questionTextLatex ?? '',
    targetSeconds: Number(row.targetSeconds) || 150,
    isActive: Boolean(row.isActive),
  };

  if (row.questionType === 'PG') {
    const options = JSON.parse(row.optionsJson) as PgOption[];
    const correctAnswer = JSON.parse(row.correctAnswerJson) as string;
    return {
      ...base,
      questionType: 'PG',
      options,
      correctAnswer,
      explanationLatex: row.explanationLatex,
    };
  }

  if (row.questionType === 'MCMA') {
    const options = JSON.parse(row.optionsJson) as McmaOption[];
    const correctAnswer = JSON.parse(row.correctAnswerJson) as string[];
    return {
      ...base,
      questionType: 'MCMA',
      options,
      correctAnswer,
      explanationLatex: row.explanationLatex,
    };
  }

  const options = JSON.parse(row.optionsJson) as KategoriOptions;
  const correctAnswer = JSON.parse(row.correctAnswerJson) as Record<string, string>;
  return {
    ...base,
    questionType: 'KATEGORI',
    options,
    correctAnswer,
    explanationLatex: row.explanationLatex,
  };
}

/**
 * Mengonversi typed QuestionBankItem kembali ke SheetQuestionBankRow (untuk 4_Question_Bank).
 */
export function serializeQuestionToRow(item: QuestionBankItem): SheetQuestionBankRow {
  return {
    questionId: item.questionId,
    weekNumber: item.weekNumber,
    element: item.element,
    level: item.level,
    questionType: item.questionType,
    stimulusText: item.stimulusText,
    questionTextLatex: item.questionTextLatex,
    optionsJson: JSON.stringify(item.options),
    correctAnswerJson: JSON.stringify(item.correctAnswer),
    explanationLatex: item.explanationLatex,
    targetSeconds: item.targetSeconds,
    isActive: item.isActive,
  };
}

/**
 * ANTI-CHEAT STRICT STRIP:
 * Menghapus `correctAnswer` dan `explanationLatex` sebelum soal aktif dikirim ke browser siswa.
 */
export function toSafeActiveQuestion(item: QuestionBankItem): SafeActiveQuestion {
  const base = {
    questionId: item.questionId,
    weekNumber: item.weekNumber,
    element: item.element,
    level: item.level,
    stimulusText: item.stimulusText,
    questionTextLatex: item.questionTextLatex,
    targetSeconds: item.targetSeconds,
    isActive: item.isActive,
  };

  if (item.questionType === 'PG') {
    return { ...base, questionType: 'PG', options: item.options };
  }
  if (item.questionType === 'MCMA') {
    return { ...base, questionType: 'MCMA', options: item.options };
  }
  return { ...base, questionType: 'KATEGORI', options: item.options };
}
