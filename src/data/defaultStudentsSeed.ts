import { addDays, format, subDays } from 'date-fns';
import type { SheetStudentRow, StudentProfile } from '@/types';

/**
 * Menghitung tanggal program mulai relatif terhadap hari ini agar saat MOCK_MODE dibuka pertama kali,
 * Minggu 1 langsung memiliki jendela misi yang aktif (OPEN_ON_TIME / OPEN_LATE) dan misi berikutnya LOCKED.
 */
export function computeDefaultProgramStartDate(targetDayOfWeek: number, now: Date = new Date()): string {
  // Cari hari yang sama dengan targetDayOfWeek dalam 1–7 hari ke belakang (agar M1/M2 langsung terbuka untuk uji coba)
  const currentDow = now.getDay();
  let diff = (currentDow - targetDayOfWeek + 7) % 7;
  if (diff === 0) {
    diff = 2; // jika kebetulan hari yang sama, mundurkan sedikit agar M1 sudah terbuka
  }
  const base = subDays(now, diff);
  // Kembalikan tanggal ISO "YYYY-MM-DD"
  return format(base, 'yyyy-MM-dd');
}

export function createDefaultStudents(now: Date = new Date()): StudentProfile[] {
  const s1Start = computeDefaultProgramStartDate(2, now); // Selasa
  const s2Start = format(addDays(new Date(`${s1Start}T00:00:00`), 2), 'yyyy-MM-dd'); // Kamis (+2 hari dari Selasa)
  const createdAt = now.toISOString();

  return [
    {
      studentId: 'student-1',
      name: 'Siswa 1',
      school: 'SMPN 1 (Kelas IX)',
      accentColor: '#4F46E5', // Indigo
      targetScore: 90,
      pinCode: '1111',
      routineSchedule: {
        dayOfWeek: 2, // Selasa
        startTime: '16:00',
        durationMinutes: 120,
        programStartDate: s1Start,
      },
      gamification: {
        currentStreak: 0,
        bestStreak: 0,
        totalPoints: 0,
        lastCompletedMissionId: null,
      },
      active: true,
      createdAt,
    },
    {
      studentId: 'student-2',
      name: 'Siswa 2',
      school: 'SMPN 2 (Kelas IX)',
      accentColor: '#0D9488', // Teal
      targetScore: 90,
      pinCode: '2222',
      routineSchedule: {
        dayOfWeek: 4, // Kamis
        startTime: '16:00',
        durationMinutes: 120,
        programStartDate: s2Start,
      },
      gamification: {
        currentStreak: 0,
        bestStreak: 0,
        totalPoints: 0,
        lastCompletedMissionId: null,
      },
      active: true,
      createdAt,
    },
  ];
}

export function studentProfileToSheetRow(student: StudentProfile): SheetStudentRow {
  const startIso = `${student.routineSchedule.programStartDate}T${student.routineSchedule.startTime}:00`;
  return {
    studentId: student.studentId,
    name: student.name,
    school: student.school,
    pinCode: student.pinCode ?? '1111',
    accentColor: student.accentColor,
    routineDayOfWeek: student.routineSchedule.dayOfWeek,
    programStartISO: startIso,
    currentStreak: student.gamification.currentStreak,
    bestStreak: student.gamification.bestStreak,
    totalPoints: student.gamification.totalPoints,
    lastCompletedMissionId: student.gamification.lastCompletedMissionId ?? '',
    active: student.active,
  };
}
