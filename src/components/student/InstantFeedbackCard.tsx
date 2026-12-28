import React from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  CheckCircle2,
  Cloud,
  Minus,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { MathRenderer } from '@/components/common/MathRenderer';
import { formatOfficialKeySummary } from '@/components/student/QuestionRenderer';
import type {
  AdaptiveLevel,
  SafeActiveQuestion,
  SubmitAnswerResponse,
} from '@/types';

interface InstantFeedbackCardProps {
  question: SafeActiveQuestion;
  feedback: SubmitAnswerResponse;
  onNext: () => void;
}

const LEVEL_RANK: Record<AdaptiveLevel, number> = { L1: 1, L2: 2, L3: 3 };

export const InstantFeedbackCard: React.FC<InstantFeedbackCardProps> = ({
  question,
  feedback,
  onNext,
}) => {
  const prevRank = LEVEL_RANK[feedback.previousAdaptiveLevel];
  const nextRank = LEVEL_RANK[feedback.nextAdaptiveLevel];
  const adaptiveDirection =
    nextRank > prevRank ? 'UP' : nextRank < prevRank ? 'DOWN' : 'HOLD';

  const officialKeyText = formatOfficialKeySummary(question, feedback.correctAnswer);

  return (
    <div
      className={`overflow-hidden rounded-3xl border-2 shadow-sm transition-all ${
        feedback.isCorrect
          ? 'border-emerald-300 bg-emerald-50/60'
          : 'border-rose-300 bg-rose-50/60'
      }`}
    >
      {/* Top Verdict Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-white ${
          feedback.isCorrect ? 'bg-emerald-600' : 'bg-rose-600'
        }`}
      >
        <div className="flex items-center gap-2.5">
          {feedback.isCorrect ? (
            <CheckCircle2 className="h-6 w-6 shrink-0" />
          ) : (
            <XCircle className="h-6 w-6 shrink-0" />
          )}
          <div>
            <p className="text-base font-extrabold tracking-tight">
              {feedback.isCorrect ? 'BENAR! Kerja Bagus!' : 'BELUM TEPAT — Pelajari Pembahasannya'}
            </p>
            <p className="text-xs text-white/90">
              Kunci Jawaban Resmi: <strong>{officialKeyText}</strong> · Waktu:{' '}
              {feedback.timeSpentSeconds} detik
              {feedback.isOvertime ? ' (Overtime)' : ''}
            </p>
          </div>
        </div>

        {/* Cloud Autosaved Badge */}
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-extrabold text-white backdrop-blur-xs">
          <Cloud className="h-3.5 w-3.5" />
          Progres Tersimpan Otomatis
        </span>
      </div>

      {/* Body: Step-by-Step KaTeX Explanation + Points & Adaptive Indicator */}
      <div className="space-y-4 bg-white p-5">
        {/* Points + Adaptive Movement Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-800">
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            {feedback.pointsDeltaForQuestion > 0
              ? `+${feedback.pointsDeltaForQuestion} Poin Soal`
              : '+0 Poin Soal'}
          </span>

          {!feedback.missionCompleted && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold ${
                adaptiveDirection === 'UP'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : adaptiveDirection === 'DOWN'
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              {adaptiveDirection === 'UP' && <ArrowUpRight className="h-4 w-4 text-emerald-600" />}
              {adaptiveDirection === 'DOWN' && (
                <ArrowDownRight className="h-4 w-4 text-amber-600" />
              )}
              {adaptiveDirection === 'HOLD' && <Minus className="h-4 w-4 text-slate-500" />}
              {adaptiveDirection === 'UP'
                ? `Naik Tantangan → Level ${feedback.nextAdaptiveLevel}`
                : adaptiveDirection === 'DOWN'
                  ? `Penguatan Fondasi → Turun ke Level ${feedback.nextAdaptiveLevel}`
                  : `Bertahan di Level ${feedback.nextAdaptiveLevel}`}
            </span>
          )}
        </div>

        {/* Kartu Pembahasan Langkah-demi-Langkah (KaTeX) */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-navy">
            <BookOpenCheck className="h-4 w-4 text-indigo-600" />
            Pembahasan Langkah-demi-Langkah
          </div>
          <div className="text-sm leading-relaxed text-slate-800">
            <MathRenderer text={feedback.explanationLatex} />
          </div>
        </div>

        {/* Action Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[11px] font-medium text-slate-500">
            Timer &amp; proctoring dijeda sementara. Pahami pembahasannya sebelum lanjut.
          </p>
          <button
            type="button"
            onClick={onNext}
            className={`inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-extrabold text-white shadow-sm transition ${
              feedback.missionCompleted
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-brand-navy hover:bg-brand-navyDark'
            }`}
          >
            {feedback.missionCompleted ? (
              <>
                <Trophy className="h-4 w-4" />
                Lihat Ringkasan Misi
              </>
            ) : (
              <>
                Lanjut Soal Berikutnya (Soal {feedback.nextQuestionOrder})
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
