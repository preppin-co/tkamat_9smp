export type PhaseType = 'FASE_1_KONSEP' | 'FASE_2_DRILLING';

export type ElementType = 'BILANGAN' | 'ALJABAR' | 'GEOMETRI' | 'DATA_PELUANG';

export type QuestionType = 'PG' | 'MCMA' | 'KATEGORI';

export type AdaptiveLevel = 'L1' | 'L2' | 'L3';

export type WeeklyAdaptiveMastery = 'L1_FONDASI' | 'L2_APLIKASI' | 'L3_PENALARAN';

/** Kode kesalahan dominan sesi: Konsep, Prosedur, Ketelitian, Salah Baca PGK */
export type ErrorCode = 'K' | 'P' | 'T' | 'B';

/** Predikat resmi TKA Kemendikdasmen skala 0-100 */
export type TkaPredicate = 'Kurang' | 'Memadai' | 'Baik' | 'Istimewa';

export type IntegrityStatus = '100_FOKUS' | 'PERLU_PERHATIAN' | 'FLAG_INTEGRITY';

export type ApiMode = 'MOCK' | 'GAS_LIVE';

export const ELEMENT_LABELS: Record<ElementType, string> = {
  BILANGAN: 'Bilangan',
  ALJABAR: 'Aljabar',
  GEOMETRI: 'Geometri & Pengukuran',
  DATA_PELUANG: 'Data & Peluang',
};

export const ADAPTIVE_LEVEL_LABELS: Record<AdaptiveLevel, string> = {
  L1: 'Level 1 (Pemahaman)',
  L2: 'Level 2 (Aplikasi)',
  L3: 'Level 3 (Penalaran HOTS)',
};

export const WEEKLY_MASTERY_LABELS: Record<WeeklyAdaptiveMastery, string> = {
  L1_FONDASI: 'Level 1 — Tahap Fondasi (Emerging)',
  L2_APLIKASI: 'Level 2 — Tahap Aplikasi (Proficient)',
  L3_PENALARAN: 'Level 3 — Tahap Penalaran (TKA HOTS Ready)',
};

export const ERROR_CODE_LABELS: Record<ErrorCode, string> = {
  K: 'Konsep (K)',
  P: 'Prosedur (P)',
  T: 'Ketelitian (T)',
  B: 'Salah Baca PGK (B)',
};
