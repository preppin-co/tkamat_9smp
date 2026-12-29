import { useEffect, useState } from 'react';
import type { MissionNumber, MissionTileSummary, MissionWindowStatus } from '@/types';

/**
 * Mengembalikan timestamp server-adjusted setiap 1 detik untuk live countdown misi (36 jam / 24 jam).
 */
export function useServerNowMs(serverTimeOffsetMs: number = 0): number {
  const [nowMs, setNowMs] = useState<number>(() => Date.now() + serverTimeOffsetMs);

  useEffect(() => {
    setNowMs(Date.now() + serverTimeOffsetMs);
    const id = window.setInterval(() => {
      setNowMs(Date.now() + serverTimeOffsetMs);
    }, 1000);
    return () => window.clearInterval(id);
  }, [serverTimeOffsetMs]);

  return nowMs;
}

/**
 * Format durasi tersisa menjadi HH:MM:SS (atau `Xj Ym Zd` ringkas) untuk jendela misi.
 */
export function formatCountdownHMS(diffMs: number, style: 'COLON' | 'ID_SHORT' = 'COLON'): string {
  const totalSec = Math.max(0, Math.floor(diffMs / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  if (style === 'ID_SHORT') {
    if (hours >= 48) {
      const days = Math.floor(hours / 24);
      const remHours = hours % 24;
      return `${days}h ${remHours}j`;
    }
    return `${String(hours).padStart(2, '0')}j ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}d`;
  }

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Menghitung durasi jendela On-Time aktual dalam jam dari timestamp open & deadline.
 */
export function getMissionWindowHours(
  openAtISO: string | undefined,
  deadlineAtISO: string | undefined,
  fallbackHours: number,
): number {
  const openMs = openAtISO ? new Date(openAtISO).getTime() : NaN;
  const deadlineMs = deadlineAtISO ? new Date(deadlineAtISO).getTime() : NaN;
  if (Number.isFinite(openMs) && Number.isFinite(deadlineMs) && deadlineMs > openMs) {
    return Math.max(1, Math.round((deadlineMs - openMs) / (60 * 60 * 1000)));
  }
  return fallbackHours;
}

/**
 * Menghitung status efektif tile misi secara live berdasarkan serverNowMs
 * agar transisi LOCKED -> OPEN_ON_TIME -> OPEN_LATE terlihat langsung tanpa perlu refresh manual.
 */
export function computeLiveMissionStatus(
  tile: MissionTileSummary,
  nowMs: number,
): MissionWindowStatus {
  if (
    tile.status === 'COMPLETED_ON_TIME' ||
    tile.status === 'COMPLETED_LATE' ||
    tile.status === 'IN_PROGRESS'
  ) {
    return tile.status;
  }

  const openMs = tile.openAtISO ? new Date(tile.openAtISO).getTime() : NaN;
  const deadlineMs = tile.deadlineAtISO ? new Date(tile.deadlineAtISO).getTime() : NaN;

  if (!Number.isFinite(openMs) || !Number.isFinite(deadlineMs)) {
    return 'UNSCHEDULED';
  }

  if (nowMs < openMs) return 'LOCKED';
  if (tile.questionsReady === false) return 'PREPARING';
  if (nowMs <= deadlineMs) return 'OPEN_ON_TIME';
  return 'OPEN_LATE';
}

export const MISSION_PEDAGOGICAL_ROLES: Record<1 | 2 | 3 | 4, { name: string; desc: string }> = {
  1: {
    name: 'Entry Calibration',
    desc: 'Memetakan posisi awal penguasaan konsep (L1/L2).',
  },
  2: {
    name: 'Adaptive Consolidation',
    desc: 'Menyesuaikan tingkat tantangan secara otomatis berdasarkan hasil Misi 1.',
  },
  3: {
    name: 'Challenge Escalation',
    desc: 'Mendorong peningkatan akurasi dan kecepatan ke level Aplikasi (L2) & Penalaran (L3).',
  },
  4: {
    name: 'Weekly Mastery Check',
    desc: 'Evaluasi mingguan penentu Level Penguasaan Materi (L1 Fondasi / L2 Aplikasi / L3 Penalaran).',
  },
};

export const W1_W2_PEDAGOGICAL_ROLES: Record<MissionNumber, { name: string; desc: string }> = {
  1: MISSION_PEDAGOGICAL_ROLES[1],
  2: MISSION_PEDAGOGICAL_ROLES[2],
  3: {
    name: 'Penguatan Aplikasi',
    desc: 'Mengasah ketepatan penyelesaian soal kontekstual pada level Aplikasi (L2).',
  },
  4: MISSION_PEDAGOGICAL_ROLES[3],
  5: {
    name: 'Latihan Penalaran HOTS',
    desc: 'Memperkuat ketelitian analisis & strategi pemecahan soal non-rutin (L2/L3).',
  },
  6: {
    name: 'Weekly Mastery Check',
    desc: 'Evaluasi akhir Minggu (Misi 6) penentu Level Penguasaan Materi & bonus Weekly Perfect Streak (6/6).',
  },
  7: {
    name: 'Pemantapan Ekstra',
    desc: 'Latihan tambahan untuk mengunci ketuntasan konsep sebelum topik berikutnya.',
  },
};

export const DAILY_MISSION_PEDAGOGICAL_ROLES: Record<
  MissionNumber,
  { name: string; desc: string }
> = {
  1: {
    name: 'Kalibrasi Hari 1',
    desc: '5 soal harian pembuka untuk memetakan posisi awal penguasaan konsep (L1/L2).',
  },
  2: {
    name: 'Konsolidasi Hari 2',
    desc: 'Latihan harian adaptif yang meneruskan level akhir dari Hari 1 secara berkesinambungan.',
  },
  3: {
    name: 'Penguatan Aplikasi',
    desc: 'Mengasah ketepatan pengerjaan soal kontekstual pada level Aplikasi (L2).',
  },
  4: {
    name: 'Eskalasi Tantangan',
    desc: 'Mendorong akurasi & kecepatan analisis menuju level Penalaran (L3).',
  },
  5: {
    name: 'Stamina & Penalaran',
    desc: 'Memperkuat konsistensi logika dan ketelitian pada variasi soal HOTS TKA.',
  },
  6: {
    name: 'Pemantapan Penalaran',
    desc: 'Menjaga ketajaman analisis HOTS & ritme kecepatan menuju evaluasi akhir minggu.',
  },
  7: {
    name: 'Evaluasi Mingguan (Hari 7)',
    desc: 'Penutup rangkaian 7 hari penuh penentu Level Penguasaan Materi & bonus Weekly Perfect Streak (7/7).',
  },
};

export function getMissionPedagogicalRole(
  weekNumber: number,
  missionNumber: MissionNumber,
  dailyModeStartWeek: number = 3,
): { name: string; desc: string } {
  if (weekNumber >= dailyModeStartWeek) {
    return DAILY_MISSION_PEDAGOGICAL_ROLES[missionNumber] ?? DAILY_MISSION_PEDAGOGICAL_ROLES[1];
  }
  return W1_W2_PEDAGOGICAL_ROLES[missionNumber] ?? MISSION_PEDAGOGICAL_ROLES[1];
}
