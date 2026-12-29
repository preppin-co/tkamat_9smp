import React, { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Flame,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { prefersReducedMotion } from '@/utils/celebrationEffects';

export interface StreakCelebrationData {
  missionCode: string;
  weekNumber: number;
  missionLabel: string;
  previousStreak: number;
  newStreak: number;
  pointsEarned: number;
  totalPointsAfter: number;
  perfectBonusEarned: number;
  streakMilestoneBonusEarned: number;
  weeklyBonusEarned: number;
  isPerfectScore: boolean;
  isWeeklyStreakMilestone: boolean;
  scorePercent: number;
}

interface StreakCelebrationOverlayProps {
  data: StreakCelebrationData | null;
  onClose: () => void;
}

/**
 * Overlay selebrasi Streak Api naik (`oldStreak -> newStreak`) & total poin
 * setelah siswa menyelesaikan misi secara On-Time (atau meraih Grand Finale).
 * Menggunakan elemen `<dialog>` native dan menghormati `prefers-reduced-motion`.
 */
export const StreakCelebrationOverlay: React.FC<StreakCelebrationOverlayProps> = ({
  data,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const closingProgrammaticallyRef = useRef<boolean>(false);
  const titleId = useId();
  const [displayedStreak, setDisplayedStreak] = useState<number>(data?.previousStreak ?? 0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (data) {
      closingProgrammaticallyRef.current = false;
      if (!dialog.open && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
    } else if (dialog.open && typeof dialog.close === 'function') {
      closingProgrammaticallyRef.current = true;
      dialog.close();
    }

    return () => {
      if (dialog.open && typeof dialog.close === 'function') {
        closingProgrammaticallyRef.current = true;
        dialog.close();
      }
    };
  }, [data]);

  // Transisi lembut angka streak dari oldStreak -> newStreak (langsung tampil akhir bila reduced-motion aktif)
  useEffect(() => {
    if (!data) return;
    if (prefersReducedMotion() || data.previousStreak === data.newStreak) {
      setDisplayedStreak(data.newStreak);
      return;
    }
    setDisplayedStreak(data.previousStreak);
    const id = window.setTimeout(() => {
      setDisplayedStreak(data.newStreak);
    }, 360);
    return () => window.clearTimeout(id);
  }, [data]);

  if (!data) return null;

  const isGrandFinale = data.isPerfectScore || data.isWeeklyStreakMilestone;
  const streakUp = data.newStreak > data.previousStreak;

  const handleNativeDialogClose = () => {
    if (closingProgrammaticallyRef.current) {
      closingProgrammaticallyRef.current = false;
      return;
    }
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleNativeDialogClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="m-auto w-full max-w-md bg-transparent p-4 backdrop:bg-slate-950/70 backdrop:backdrop-blur-xs"
    >
      <div
        className={`relative overflow-hidden rounded-3xl border-2 bg-white shadow-2xl ${
          isGrandFinale ? 'border-amber-400' : 'border-indigo-300'
        }`}
      >
        {/* Top Celebratory Banner */}
        <div
          className={`relative px-6 py-7 text-center text-white ${
            isGrandFinale
              ? 'bg-gradient-to-br from-amber-500 via-violet-600 to-cyan-600'
              : 'bg-gradient-to-br from-indigo-600 via-teal-600 to-emerald-600'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup selebrasi streak"
            className="absolute right-3.5 top-3.5 rounded-xl p-1.5 text-white/85 transition hover:bg-white/20 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>

          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 shadow-lg ring-4 ring-white/25 ${
              isGrandFinale ? 'motion-safe:animate-bounce' : ''
            }`}
          >
            {isGrandFinale ? (
              <Trophy className="h-9 w-9 text-amber-200" />
            ) : (
              <Flame className="h-9 w-9 text-amber-300" />
            )}
          </div>

          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1 font-mono text-[11px] font-extrabold tracking-wider">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            {data.missionCode} · Week {data.weekNumber} · {data.missionLabel}
          </p>

          <h1 id={titleId} className="mt-2.5 text-2xl font-extrabold tracking-tight">
            {data.isWeeklyStreakMilestone
              ? 'Weekly Perfect Streak!'
              : data.isPerfectScore
                ? 'Sempurna 5/5 · Grand Finale!'
                : 'Streak Api Menyala Naik!'}
          </h1>
          <p className="mt-1 text-xs font-medium text-white/90">
            {data.isWeeklyStreakMilestone
              ? `Seluruh target Week ${data.weekNumber} tuntas On-Time! Luar biasa konsisten!`
              : data.isPerfectScore
                ? 'Akurasi 100% tanpa pelanggaran fokus. Pertahankan ritme juaramu!'
                : 'Tepat waktu & konsisten! Terus jaga api belajarmu setiap sesi.'}
          </p>
        </div>

        {/* Body: Streak Counter Transition + Points Earned */}
        <div className="space-y-4 p-6">
          {/* Animated Streak Counter Card */}
          <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 p-4 text-center">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
              Streak Api Aktif
            </p>
            <div className="mt-2 flex items-center justify-center gap-3">
              {streakUp && (
                <>
                  <span className="inline-flex items-center gap-1 rounded-xl bg-white/80 px-3 py-1.5 text-lg font-extrabold text-amber-700/75 line-through decoration-amber-400/80">
                    <Flame className="h-4 w-4 text-amber-400" />
                    {data.previousStreak}
                  </span>
                  <ArrowRight className="h-5 w-5 text-amber-600" />
                </>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-500 px-4 py-2 text-2xl font-black text-white shadow-md transition-transform duration-300 motion-safe:scale-105">
                <Flame className="h-6 w-6 fill-amber-200 text-white" />
                {displayedStreak}
              </span>
            </div>
          </div>

          {/* Points & Score Strip */}
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3">
              <p className="text-[10px] font-bold uppercase text-indigo-700">Poin Misi Ini</p>
              <p className="mt-0.5 text-xl font-extrabold text-indigo-950">
                +{data.pointsEarned} <span className="text-xs font-bold text-indigo-600">pts</span>
              </p>
              <p className="text-[10px] font-semibold text-indigo-700">
                Total: {data.totalPointsAfter.toLocaleString('id-ID')} pts
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
              <p className="text-[10px] font-bold uppercase text-emerald-700">Skor Akhir</p>
              <p className="mt-0.5 flex items-center justify-center gap-1 text-xl font-extrabold text-emerald-950">
                {data.scorePercent >= 80 && (
                  <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                )}
                {data.scorePercent}%
              </p>
              <p className="text-[10px] font-semibold text-emerald-700">Status On-Time</p>
            </div>
          </div>

          {/* Bonus Chips */}
          {(data.perfectBonusEarned > 0 ||
            data.weeklyBonusEarned > 0 ||
            data.streakMilestoneBonusEarned > 0) && (
            <div className="flex flex-wrap justify-center gap-2">
              {data.perfectBonusEarned > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-emerald-800">
                  <Award className="h-3.5 w-3.5 text-emerald-600" />
                  Flawless 5/5 (+{data.perfectBonusEarned} pts)
                </span>
              )}
              {data.weeklyBonusEarned > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-[11px] font-extrabold text-violet-800">
                  <Trophy className="h-3.5 w-3.5 text-violet-600" />
                  Weekly Perfect Streak (+{data.weeklyBonusEarned} pts)
                </span>
              )}
              {data.streakMilestoneBonusEarned > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-extrabold text-amber-900">
                  <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                  Milestone Streak (+{data.streakMilestoneBonusEarned} pts)
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            autoFocus
            onClick={onClose}
            className={`w-full rounded-2xl px-5 py-3 text-sm font-extrabold text-white shadow-sm transition ${
              isGrandFinale
                ? 'bg-gradient-to-r from-amber-500 to-violet-600 hover:opacity-95'
                : 'bg-brand-navy hover:bg-brand-navyDark'
            }`}
          >
            Lanjut ke Ringkasan Misi
          </button>
        </div>
      </div>
    </dialog>
  );
};
