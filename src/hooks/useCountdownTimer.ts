import { useEffect, useState } from 'react';
import type { MissionTileSummary, MissionWindowStatus } from '@/types';

/**
 * Mengembalikan timestamp server-adjusted setiap 1 detik untuk live countdown 36 jam.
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
 * Format durasi tersisa menjadi HH:MM:SS (atau `Xj Ym Zd` ringkas) untuk jendela 36 jam.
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
    desc: 'Evaluasi akhir mingguan penentu Level Penguasaan Materi (L1 Fondasi / L2 Aplikasi / L3 Penalaran).',
  },
};
