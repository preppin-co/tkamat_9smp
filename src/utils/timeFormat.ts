import { format, parseISO } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import type { AttendanceStatus, TkaPredicate } from '@/types';

export const DAY_OF_WEEK_LABELS: Record<number, string> = {
  0: 'Minggu',
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
};

export function formatIndonesianDate(isoDate: string | null | undefined, pattern: string = 'd MMM yyyy'): string {
  if (!isoDate) return '—';
  try {
    const normalized = isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate;
    return format(parseISO(normalized), pattern, { locale: idLocale });
  } catch {
    return isoDate;
  }
}

export function formatIndonesianDayDate(isoDate: string | null | undefined): string {
  return formatIndonesianDate(isoDate, 'EEEE, d MMM yyyy');
}

export const ATTENDANCE_STATUS_META: Record<
  AttendanceStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  scheduled: {
    label: 'Terjadwal',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-400',
  },
  hadir: {
    label: 'Hadir',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  hadir_terlambat: {
    label: 'Hadir Terlambat',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  reschedule: {
    label: 'Reschedule',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    dotClass: 'bg-blue-500',
  },
  izin_sakit: {
    label: 'Izin / Sakit',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-rose-500',
  },
  sesi_susulan: {
    label: 'Sesi Susulan',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    dotClass: 'bg-purple-500',
  },
};

export const TKA_PREDICATE_BADGE_CLASS: Record<TkaPredicate, string> = {
  Istimewa: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  Baik: 'bg-indigo-100 text-indigo-800 border-indigo-300',
  Memadai: 'bg-amber-100 text-amber-800 border-amber-300',
  Kurang: 'bg-rose-100 text-rose-800 border-rose-300',
};
