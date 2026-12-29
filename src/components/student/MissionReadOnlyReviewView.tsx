import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { MathRenderer } from '@/components/common/MathRenderer';
import {
  formatOfficialKeySummary,
  QuestionRenderer,
} from '@/components/student/QuestionRenderer';
import type {
  AnsweredQuestionReviewItem,
  IntegrityStatus,
  MissionCompletionSummary,
  MissionNumber,
} from '@/types';
import { formatMissionDisplayLabel } from '@/utils/scheduleGenerator';

interface MissionReadOnlyReviewViewProps {
  missionCode: string;
  weekNumber: number;
  missionNumber: number;
  topicTitle: string;
  summary?: MissionCompletionSummary;
  items: AnsweredQuestionReviewItem[];
  dailyModeStartWeek?: number;
}

const INTEGRITY_BADGE: Record<IntegrityStatus, { label: string; cls: string }> = {
  '100_FOKUS': {
    label: '100% Fokus',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  PERLU_PERHATIAN: {
    label: 'Perlu Perhatian',
    cls: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  FLAG_INTEGRITY: {
    label: 'FLAG_INTEGRITY',
    cls: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export const MissionReadOnlyReviewView: React.FC<MissionReadOnlyReviewViewProps> = ({
  missionCode,
  weekNumber,
  missionNumber,
  topicTitle,
  summary,
  items,
  dailyModeStartWeek = 3,
}) => {
  const integrity = summary
    ? INTEGRITY_BADGE[summary.integrityStatus]
    : INTEGRITY_BADGE['100_FOKUS'];
  const missionDisplayLabel = formatMissionDisplayLabel(
    weekNumber,
    Math.min(7, Math.max(1, missionNumber)) as MissionNumber,
    dailyModeStartWeek,
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/student"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Dashboard
        </Link>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800">
          <Lock className="h-3.5 w-3.5" />
          Mode Review Pembahasan (Read-Only · Terkunci Permanen)
        </span>
      </div>

      {/* Summary Header Card */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
        <div className="bg-brand-navy px-6 py-5 text-white">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-white/15 px-2.5 py-0.5 font-mono text-xs font-extrabold">
              {missionCode}
            </span>
            {summary && (
              <span
                className={`rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold ${
                  summary.submissionStatus === 'COMPLETED_ON_TIME'
                    ? 'bg-emerald-500 text-white'
                    : 'bg-amber-400 text-amber-950'
                }`}
              >
                {summary.submissionStatus === 'COMPLETED_ON_TIME'
                  ? 'Selesai On-Time'
                  : 'Selesai Terlambat'}
              </span>
            )}
          </div>
          <h1 className="mt-2 text-xl font-extrabold tracking-tight">
            Review Pembahasan — Week {weekNumber} · {missionDisplayLabel}
          </h1>
          <p className="mt-0.5 text-xs text-slate-200">{topicTitle}</p>
        </div>

        {summary && (
          <div className="grid grid-cols-2 gap-3 bg-slate-50/70 p-4 sm:grid-cols-4 sm:px-6">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400">Skor Akhir</p>
              <p className="mt-0.5 text-lg font-extrabold text-emerald-700">
                {summary.scorePercent}% ({summary.correctCount}/{summary.totalQuestions})
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400">Poin &amp; Level</p>
              <p className="mt-0.5 flex items-center gap-1 text-lg font-extrabold text-indigo-700">
                <Sparkles className="h-4 w-4" />+{summary.pointsEarned}
                <span className="ml-1 text-xs font-bold text-slate-500">
                  ({summary.startAdaptiveLevel}&rarr;{summary.endAdaptiveLevel})
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400">Rata-Rata Waktu</p>
              <p className="mt-0.5 flex items-center gap-1 text-lg font-extrabold text-slate-900">
                <Clock className="h-4 w-4 text-indigo-500" />
                {summary.avgTimeSec}d
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400">Integritas</p>
              <span
                className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-extrabold ${integrity.cls}`}
              >
                <ShieldCheck className="h-3 w-3" />
                {integrity.label}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* All 5 Locked Questions & Explanations */}
      <div className="space-y-5">
        {items.map((item) => (
          <article
            key={`review-q${item.questionOrder}-${item.question.questionId}`}
            className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs"
          >
            {/* Question Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-5 py-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-navy font-mono text-xs font-extrabold text-white">
                  {item.questionOrder}
                </span>
                <span className="text-xs font-extrabold text-slate-800">
                  Soal ke-{item.questionOrder} · Level {item.levelServed}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    item.isOvertime
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                  }`}
                >
                  <Clock className="h-3 w-3" />
                  {item.timeSpentSeconds}d{item.isOvertime ? ' (Overtime)' : ''}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${
                    item.isCorrect
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  {item.isCorrect ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      BENAR
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3.5 w-3.5" />
                      BELUM TEPAT
                    </>
                  )}
                </span>
              </div>
            </div>

            {/* Question Body (Read-Only with official key highlighted) */}
            <div className="space-y-4 p-5">
              <QuestionRenderer
                question={item.question}
                value={item.studentAnswer}
                readOnly
                revealedCorrectAnswer={item.correctAnswer}
              />

              {/* Official Explanation Card */}
              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-navy">
                    <BookOpenCheck className="h-4 w-4 text-indigo-600" />
                    Pembahasan Resmi
                  </span>
                  <span className="text-[11px] font-bold text-emerald-700">
                    Kunci: {formatOfficialKeySummary(item.question, item.correctAnswer)}
                  </span>
                </div>
                <div className="text-sm leading-relaxed text-slate-800">
                  <MathRenderer text={item.explanationLatex} />
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
