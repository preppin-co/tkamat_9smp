import type { ConfigRulesMap, LateStreakAction, SheetConfigRuleRow } from '@/types';

export const DEFAULT_CONFIG_RULE_ROWS: SheetConfigRuleRow[] = [
  {
    configKey: 'MISSION_DURATION_HOURS',
    configValue: '36',
    description: 'Durasi jendela On-Time per misi (jam)',
  },
  {
    configKey: 'QUESTIONS_PER_MISSION',
    configValue: '5',
    description: 'Jumlah soal per misi (4 misi = 20 soal/minggu)',
  },
  {
    configKey: 'TARGET_SECONDS_PER_QUESTION',
    configValue: '150',
    description: 'Target kecepatan TKA (2,5 menit/soal)',
  },
  {
    configKey: 'POINTS_ONTIME_BASE',
    configValue: '100',
    description: 'Poin dasar selesai tepat waktu',
  },
  {
    configKey: 'POINTS_ONTIME_PER_CORRECT',
    configValue: '20',
    description: 'Poin per jawaban benar saat On-Time',
  },
  {
    configKey: 'POINTS_LATE_BASE',
    configValue: '50',
    description: 'Poin dasar selesai terlambat (<= 24 jam lewat deadline)',
  },
  {
    configKey: 'POINTS_LATE_PER_CORRECT',
    configValue: '15',
    description: 'Poin per jawaban benar saat terlambat',
  },
  {
    configKey: 'POINTS_VERY_LATE_BASE',
    configValue: '20',
    description: 'Poin dasar selesai sangat terlambat (> 60 jam dari buka)',
  },
  {
    configKey: 'POINTS_VERY_LATE_PER_CORRECT',
    configValue: '10',
    description: 'Poin per jawaban benar saat sangat terlambat',
  },
  {
    configKey: 'POINTS_PERFECT_BONUS',
    configValue: '50',
    description: 'Bonus 5/5 benar + 0 pelanggaran',
  },
  {
    configKey: 'POINTS_STREAK_MILESTONE_BONUS',
    configValue: '100',
    description: 'Bonus mingguan setiap kelipatan 4 misi berturut-turut',
  },
  {
    configKey: 'LATE_STREAK_ACTION',
    configValue: 'FREEZE',
    description: 'Pilihan: FREEZE, MINUS_1, atau RESET',
  },
  {
    configKey: 'PROCTOR_GRACE_SECONDS',
    configValue: '2',
    description: 'Toleransi pindah fokus sebelum dihitung pelanggaran',
  },
  {
    configKey: 'PROCTOR_STREAK_PENALTY_START',
    configValue: '2',
    description: 'Pelanggaran ke-berapa mulai memotong streak',
  },
  {
    configKey: 'PROCTOR_STREAK_DEDUCTION',
    configValue: '1',
    description: 'Jumlah streak dikurangi per pelanggaran',
  },
  {
    configKey: 'PROCTOR_POINT_DEDUCTION',
    configValue: '15',
    description: 'Jumlah poin dikurangi per pelanggaran',
  },
  {
    configKey: 'FLAG_RELOAD_AS_INTERRUPT',
    configValue: 'TRUE',
    description: 'Catat SESSION_INTERRUPTED bila siswa refresh/tutup tab saat soal aktif belum dijawab',
  },
  {
    configKey: 'API_SECRET_KEY',
    configValue: 'DEMO-LOCAL-SECRET',
    description: 'Kunci pengaman komunikasi Frontend <-> GAS',
  },
  {
    configKey: 'TUTOR_PIN',
    configValue: 'DEMO-TUTOR-PIN',
    description: 'PIN / sandi akses Portal Tutor (/#/tutor) — ubah bebas lalu Refresh Cache',
  },
];

export function parseConfigRulesRows(rows: SheetConfigRuleRow[]): ConfigRulesMap {
  const map = new Map<string, string>();
  for (const row of rows) {
    map.set(row.configKey, String(row.configValue));
  }

  const num = (key: keyof ConfigRulesMap, fallback: number): number => {
    const parsed = Number(map.get(key));
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const lateActionRaw = (map.get('LATE_STREAK_ACTION') ?? 'FREEZE').toUpperCase();
  const lateStreakAction: LateStreakAction =
    lateActionRaw === 'MINUS_1' || lateActionRaw === 'RESET' ? lateActionRaw : 'FREEZE';

  return {
    MISSION_DURATION_HOURS: num('MISSION_DURATION_HOURS', 36),
    QUESTIONS_PER_MISSION: num('QUESTIONS_PER_MISSION', 5),
    TARGET_SECONDS_PER_QUESTION: num('TARGET_SECONDS_PER_QUESTION', 150),
    POINTS_ONTIME_BASE: num('POINTS_ONTIME_BASE', 100),
    POINTS_ONTIME_PER_CORRECT: num('POINTS_ONTIME_PER_CORRECT', 20),
    POINTS_LATE_BASE: num('POINTS_LATE_BASE', 50),
    POINTS_LATE_PER_CORRECT: num('POINTS_LATE_PER_CORRECT', 15),
    POINTS_VERY_LATE_BASE: num('POINTS_VERY_LATE_BASE', 20),
    POINTS_VERY_LATE_PER_CORRECT: num('POINTS_VERY_LATE_PER_CORRECT', 10),
    POINTS_PERFECT_BONUS: num('POINTS_PERFECT_BONUS', 50),
    POINTS_STREAK_MILESTONE_BONUS: num('POINTS_STREAK_MILESTONE_BONUS', 100),
    LATE_STREAK_ACTION: lateStreakAction,
    PROCTOR_GRACE_SECONDS: num('PROCTOR_GRACE_SECONDS', 2),
    PROCTOR_STREAK_PENALTY_START: num('PROCTOR_STREAK_PENALTY_START', 2),
    PROCTOR_STREAK_DEDUCTION: num('PROCTOR_STREAK_DEDUCTION', 1),
    PROCTOR_POINT_DEDUCTION: num('PROCTOR_POINT_DEDUCTION', 15),
    FLAG_RELOAD_AS_INTERRUPT: (map.get('FLAG_RELOAD_AS_INTERRUPT') ?? 'TRUE').toUpperCase() === 'TRUE',
    API_SECRET_KEY: map.get('API_SECRET_KEY') ?? 'DEMO-LOCAL-SECRET',
    TUTOR_PIN: String(map.get('TUTOR_PIN') ?? 'DEMO-TUTOR-PIN').trim() || 'DEMO-TUTOR-PIN',
  };
}
