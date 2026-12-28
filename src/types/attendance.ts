export type AttendanceStatus =
  | 'scheduled'
  | 'hadir'
  | 'hadir_terlambat'
  | 'reschedule'
  | 'izin_sakit'
  | 'sesi_susulan';

export interface AttendanceRecord {
  id: string;
  studentId: string;
  /** 1..15 — relasi 1-to-Many (1 Minggu RPP bisa punya sesi reguler + sesi susulan) */
  linkedWeekNumber: number;
  sessionType: 'REGULER' | 'SUSULAN_CARRY_OVER';
  scheduledDate: string; // "YYYY-MM-DD"
  scheduledStartTime: string; // "HH:mm"
  actualDate?: string; // "YYYY-MM-DD"
  actualStartTime?: string; // "HH:mm"
  actualEndTime?: string; // "HH:mm"
  actualDurationMinutes?: number;
  lateMinutes?: number;
  status: AttendanceStatus;
  rescheduledFromDate?: string;
  reasonOrNote?: string;
  updatedAt: string;
}

export interface ScheduleConflict {
  date: string;
  recordA: AttendanceRecord;
  recordB: AttendanceRecord;
  overlapMinutes: number;
  message: string;
}
