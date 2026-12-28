export interface RoutineSchedule {
  /** 0 (Minggu) .. 6 (Sabtu); default Siswa 1 = 2 (Selasa), Siswa 2 = 4 (Kamis) */
  dayOfWeek: number;
  /** Format "HH:mm", misal "16:00" */
  startTime: string;
  /** Durasi sesi standar dalam menit (default 120) */
  durationMinutes: number;
  /** Tanggal mulai Minggu 1 dalam format ISO "YYYY-MM-DD" */
  programStartDate: string;
}

export interface StudentGamificationStats {
  currentStreak: number;
  bestStreak: number;
  totalPoints: number;
  lastCompletedMissionId: string | null;
}

export interface StudentProfile {
  /** Primary key kanonis tunggal di Portal Tutor, Portal Siswa, dan Tab 2_Students */
  studentId: string;
  name: string;
  school: string;
  /** Warna identitas UI (Siswa 1: #4F46E5 Indigo, Siswa 2: #0D9488 Teal) */
  accentColor: string;
  targetScore: number;
  /** Hanya dipakai di konfigurasi tutor/mock; tidak diekspos pada respons publik GAS_LIVE */
  pinCode?: string;
  routineSchedule: RoutineSchedule;
  gamification: StudentGamificationStats;
  active: boolean;
  createdAt: string;
}
