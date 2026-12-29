import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Clock,
  Flame,
  PartyPopper,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import type { IntegrityStatus, MissionCompletionSummary } from '@/types';
import { formatMissionDisplayLabel } from '@/utils/scheduleGenerator';

interface MissionSummaryCardProps {
  topicTitle: string;
  summary: MissionCompletionSummary;
  onOpenFullReview: () => void;
  onBackToDashboard: () => void;
  dailyModeStartWeek?: number;
  onReplayCelebration?: () => void;
}

const INTEGRITY_LABEL: Record<IntegrityStatus, { text: string; cls: string }> = {
  '100_FOKUS': {
    text: '100% Fokus (0 Pelanggaran)',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  PERLU_PERHATIAN: {
    text: 'Perlu Perhatian',
    cls: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  FLAG_INTEGRITY: {
    text: 'FLAG_INTEGRITY (Terindikasi Pindah Tab)',
    cls: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export const MissionSummaryCard: React.FC<MissionSummaryCardProps> = ({
  topicTitle,
  summary,
  onOpenFullReview,
  onBackToDashboard,
  dailyModeStartWeek = 3,
  onReplayCelebration,
}) => {
  const isOnTime = summary.submissionStatus === 'COMPLETED_ON_TIME';
  const integrity = INTEGRITY_LABEL[summary.integrityStatus];
  const displayLabel = formatMissionDisplayLabel(
    summary.weekNumber,
    summary.missionNumber,
    dailyModeStartWeek,
  );
  const weeklyBonus = summary.weeklyBonusEarned ?? 0;

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg">
      {/* Celebratory Header */}
      <div
        className={`px-6 py-7 text-center text-white sm:px-8 ${
          isOnTime
            ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600'
            : 'bg-gradient-to-r from-amber-600 to-orange-600'
        }`}
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-xs">
          {summary.scorePercent >= 80 ? (
            <Trophy className="h-8 w-8 text-amber-300" />
          ) : (
            <Star className="h-8 w-8 text-white" />
          )}
        </div>
        <span className="mt-3 inline-block rounded-full bg-black/20 px-3 py-1 font-mono text-xs font-extrabold">
          {summary.missionCode} · {isOnTime ? 'TUNTAS ON-TIME' : 'TUNTAS TERLAMBAT'}
        </span>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight">
          {displayLabel} Selesai &amp; Terkunci!
        </h1>
        <p className="mt-1 text-xs text-white/90 sm:text-sm">
          Week {summary.weekNumber} — {topicTitle}
        </p>
      </div>

      {/* Metrics Grid */}
      <div className="space-y-5 p-6 sm:p-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-center">
            <p className="text-[10px] font-bold uppercase text-emerald-700">Skor Akhir</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-900">
              {summary.scorePercent}%
            </p>
            <p className="text-[11px] font-semibold text-emerald-700">
              {summary.correctCount}/{summary.totalQuestions} Benar
            </p>
          </div>

          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-center">
            <p className="text-[10px] font-bold uppercase text-indigo-700">Poin Misi</p>
            <p className="mt-1 flex items-center justify-center gap-1 text-2xl font-extrabold text-indigo-900">
              <Sparkles className="h-4 w-4 text-indigo-600" />+{summary.pointsEarned}
            </p>
            <p className="text-[11px] font-semibold text-indigo-700">
              Total: {summary.totalPointsAfter.toLocaleString('id-ID')}
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-center">
            <p className="text-[10px] font-bold uppercase text-amber-800">Streak Api</p>
            <p className="mt-1 flex items-center justify-center gap-1 text-2xl font-extrabold text-amber-950">
              <Flame className="h-5 w-5 text-amber-500" />
              {summary.streakAfter}
            </p>
            <p className="text-[11px] font-semibold text-amber-800">
              Best: {summary.bestStreakAfter}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-center">
            <p className="text-[10px] font-bold uppercase text-slate-500">Adaptif</p>
            <p className="mt-1 flex items-center justify-center gap-1 text-xl font-extrabold text-slate-900">
              {summary.startAdaptiveLevel}
              <ArrowRight className="h-4 w-4 text-indigo-500" />
              {summary.endAdaptiveLevel}
            </p>
            <p className="text-[11px] font-semibold text-slate-500">
              {summary.avgTimeSec}d / soal
            </p>
          </div>
        </div>

        {/* Bonus Badges */}
        {(summary.perfectBonusEarned > 0 ||
          summary.streakMilestoneBonusEarned > 0 ||
          weeklyBonus > 0 ||
          summary.isWeeklyStreakMilestone) && (
          <div className="flex flex-wrap gap-2">
            {summary.perfectBonusEarned > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-800">
                <Award className="h-4 w-4 text-emerald-600" />
                Badge Flawless (5/5 Benar &amp; 0 Pelanggaran): +{summary.perfectBonusEarned} Poin
              </span>
            )}
            {(weeklyBonus > 0 || summary.isWeeklyStreakMilestone) && (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-900">
                <PartyPopper className="h-4 w-4 text-indigo-600" />
                Weekly Perfect Streak (1 Minggu Penuh On-Time)
                {weeklyBonus > 0 ? `: +${weeklyBonus} Poin` : '!'}
              </span>
            )}
            {summary.streakMilestoneBonusEarned > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-900">
                <Trophy className="h-4 w-4 text-amber-600" />
                Streak Champion (Kelipatan 4 Streak): +{summary.streakMilestoneBonusEarned} Poin
              </span>
            )}
          </div>
        )}

        {/* Integrity & Speed Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Integritas Proctoring:
          </span>
          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${integrity.cls}`}>
            {integrity.text} ({summary.violationCount} pelanggaran)
          </span>
        </div>

        <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500">
          <Clock className="h-3.5 w-3.5" />
          <span>
            Misi ini telah terkunci permanen. Kamu dapat membuka pembahasan kapan saja dalam mode
            Read-Only.
          </span>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-center gap-3 border-t border-slate-100 pt-4">
          {isOnTime && onReplayCelebration && (
            <button
              type="button"
              onClick={onReplayCelebration}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-extrabold text-amber-900 transition hover:bg-amber-100"
            >
              <PartyPopper className="h-4 w-4 text-amber-600" />
              Rayakan Lagi
            </button>
          )}
          <button
            type="button"
            onClick={onOpenFullReview}
            className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 px-5 py-3 text-xs font-extrabold text-indigo-800 transition hover:bg-indigo-100"
          >
            <BookOpen className="h-4 w-4" />
            Review Semua 5 Pembahasan (Read-Only)
          </button>
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center gap-2 rounded-2xl bg-brand-navy px-6 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-brand-navyDark"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Dashboard Misi
          </button>
        </div>
      </div>
    </div>
  );
};
