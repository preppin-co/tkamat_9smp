import type { QuestionBankItem, SheetQuestionBankRow } from '@/types';
import { serializeQuestionToRow } from '@/utils/csvQuestionParser';

/**
 * Bank soal produksi TIDAK disimpan di repositori publik.
 * Pada mode GAS_LIVE_MODE (VITE_USE_MOCK_GAS=false), seluruh soal, kunci jawaban,
 * dan pembahasan dilayani secara server-authoritative dari Google Sheets (Tab 4_Question_Bank)
 * melalui Google Apps Script.
 */
export const QUESTION_BANK_SEED: QuestionBankItem[] = [];

export const QUESTION_BANK_SHEET_ROWS_SEED: SheetQuestionBankRow[] =
  QUESTION_BANK_SEED.map(serializeQuestionToRow);

export const QUESTION_BANK_STATS = {
  total: QUESTION_BANK_SEED.length,
  week1Count: QUESTION_BANK_SEED.filter((q) => q.weekNumber === 1).length,
  week2Count: QUESTION_BANK_SEED.filter((q) => q.weekNumber === 2).length,
  week3Count: QUESTION_BANK_SEED.filter((q) => q.weekNumber === 3).length,
  byLevel: {
    L1: QUESTION_BANK_SEED.filter((q) => q.level === 'L1').length,
    L2: QUESTION_BANK_SEED.filter((q) => q.level === 'L2').length,
    L3: QUESTION_BANK_SEED.filter((q) => q.level === 'L3').length,
  },
} as const;
