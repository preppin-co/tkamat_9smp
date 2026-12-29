import type { ConfigRulesMap, LateStreakAction, SheetConfigRuleRow } from '@/types';

export const DEFAULT_CONFIG_RULE_ROWS: SheetConfigRuleRow[] = [
  {
    configKey: 'MISSION_DURATION_HOURS',
    configValue: '24',
    description: 'Durasi jendela On-Time default per misi (24 jam)',
  },
  {
    configKey: 'QUESTIONS_PER_MISSION',
    configValue: '5',
    description: 'Jumlah soal per misi (W1-2: 6x5=30 soal; W3-15: 7x5=35 soal)',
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
    description: 'Poin dasar selesai sangat terlambat (> 24 jam lewat deadline)',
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
    description: 'Bonus setiap kelipatan 4 misi berturut-turut',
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
  {
    configKey: 'DAILY_MODE_START_WEEK',
    configValue: '3',
    description: 'Minggu dimulainya mode PR harian 7 hari penuh (Hari 1 s.d. Hari 7)',
  },
  {
    configKey: 'W1_W2_MISSIONS_PER_WEEK',
    configValue: '6',
    description: 'Jumlah misi untuk Minggu 1 dan Minggu 2 (total 30 soal/minggu)',
  },
  {
    configKey: 'W1_W2_MISSION_DURATION_HOURS',
    configValue: '24',
    description: 'Durasi jendela On-Time per misi untuk Minggu 1–2 (24 jam x 6 = 144 jam + 24 jam buffer)',
  },
  {
    configKey: 'W3_PLUS_MISSIONS_PER_WEEK',
    configValue: '7',
    description: 'Jumlah misi harian per minggu mulai Minggu 3 s.d. 15 (7 hari x 5 soal = 35 soal/minggu)',
  },
  {
    configKey: 'W3_PLUS_MISSION_DURATION_HOURS',
    configValue: '24',
    description: 'Durasi jendela On-Time per misi mulai Minggu 3 (24 jam/hari x 7 = 168 jam penuh)',
  },
  {
    configKey: 'STREAK_WEEKLY_BONUS_POINTS',
    configValue: '120',
    description: 'Bonus poin jika seluruh misi dalam 1 minggu tuntas On-Time (6/6 di W1–2; 7/7 di W3–15)',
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

  const rawW1W2Missions = num('W1_W2_MISSIONS_PER_WEEK', 6);
  const clampedW1W2Missions = Math.max(4, Math.min(7, Math.round(rawW1W2Missions)));
  const rawW3Missions = num('W3_PLUS_MISSIONS_PER_WEEK', 7);
  const clampedW3Missions = Math.max(4, Math.min(7, Math.round(rawW3Missions)));

  return {
    MISSION_DURATION_HOURS: num('MISSION_DURATION_HOURS', 24),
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
    DAILY_MODE_START_WEEK: Math.max(1, Math.min(16, Math.round(num('DAILY_MODE_START_WEEK', 3)))),
    W1_W2_MISSIONS_PER_WEEK: clampedW1W2Missions,
    W1_W2_MISSION_DURATION_HOURS: Math.max(1, num('W1_W2_MISSION_DURATION_HOURS', 24)),
    W3_PLUS_MISSIONS_PER_WEEK: clampedW3Missions,
    W3_PLUS_MISSION_DURATION_HOURS: Math.max(1, num('W3_PLUS_MISSION_DURATION_HOURS', 24)),
    STREAK_WEEKLY_BONUS_POINTS: Math.max(0, num('STREAK_WEEKLY_BONUS_POINTS', 120)),
  };
}
