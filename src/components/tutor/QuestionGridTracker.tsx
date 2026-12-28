import React, { useMemo, useState } from 'react';
import { ArrowRightCircle, Check, FastForward, HelpCircle, Paintbrush } from 'lucide-react';
import type { QuestionRecord, QuestionStatus, RppScaffoldingCounts } from '@/types';
import { calculateDualMetricScore } from '@/utils/scoring';
import { TKA_PREDICATE_BADGE_CLASS } from '@/utils/timeFormat';

interface QuestionGridTrackerProps {
  setType: 'SET_A' | 'SET_B';
  title: string;
  weekNumber: number;
  questions: QuestionRecord[];
  scaffolding: RppScaffoldingCounts;
  onUpdateQuestion: (params: {
    questionNumber: number;
    status: QuestionStatus;
    resolvedResult?: 'correct' | 'wrong_discussed';
    resolvedInWeek?: number;
  }) => void;
  onBulkCarryOver: (fromNumber?: number) => void;
}

type PaintMode =
  | 'CYCLE'
  | 'correct'
  | 'wrong_discussed'
  | 'carry_over'
  | 'resolved_correct'
  | 'resolved_wrong'
  | 'not_started';

const PAINT_OPTIONS: { id: PaintMode; label: string; dotClass: string }[] = [
  { id: 'CYCLE', label: 'Klik Putar Status', dotClass: 'bg-brand-navy' },
  { id: 'correct', label: 'Benar', dotClass: 'bg-emerald-500' },
  { id: 'wrong_discussed', label: 'Salah (Terbahas)', dotClass: 'bg-amber-500' },
  { id: 'carry_over', label: 'Carry-Over', dotClass: 'bg-purple-600' },
  { id: 'resolved_correct', label: 'Susulan Benar', dotClass: 'bg-cyan-500' },
  { id: 'resolved_wrong', label: 'Susulan Salah', dotClass: 'bg-sky-700' },
  { id: 'not_started', label: 'Reset Belum', dotClass: 'bg-slate-300' },
];

const CYCLE_ORDER: QuestionStatus[] = [
  'not_started',
  'correct',
  'wrong_discussed',
  'carry_over',
  'resolved_later',
];

function getCognitiveLabel(num: number, scaffolding: RppScaffoldingCounts): 'L1' | 'L2' | 'L3' {
  if (num <= scaffolding.L1) return 'L1';
  if (num <= scaffolding.L1 + scaffolding.L2) return 'L2';
  return 'L3';
}

function getTileClasses(q: QuestionRecord): string {
  switch (q.status) {
    case 'correct':
      return 'border-emerald-500 bg-emerald-500 text-white shadow-xs';
    case 'wrong_discussed':
      return 'border-amber-500 bg-amber-500 text-white shadow-xs';
    case 'carry_over':
      return 'border-purple-600 bg-purple-600 text-white shadow-xs ring-1 ring-purple-300';
    case 'resolved_later':
      return q.resolvedResult === 'wrong_discussed'
        ? 'border-cyan-600 bg-cyan-600 text-white shadow-xs'
        : 'border-cyan-500 bg-cyan-500 text-white shadow-xs';
    default:
      return 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white';
  }
}

function getTileTooltip(q: QuestionRecord): string {
  switch (q.status) {
    case 'correct':
      return `No. ${q.number}: Benar & Tuntas`;
    case 'wrong_discussed':
      return `No. ${q.number}: Salah, Sudah Dibahas`;
    case 'carry_over':
      return `No. ${q.number}: Carry-Over (Belum Sempat Dibahas — Masuk Antrean)`;
    case 'resolved_later':
      return `No. ${q.number}: Eks Carry-Over Dituntaskan (${
        q.resolvedResult === 'wrong_discussed' ? 'Salah-Terbahas' : 'Benar'
      })${q.resolvedInWeek ? ` di Mgg ${q.resolvedInWeek}` : ''}${
        q.resolvedDate ? ` pada ${q.resolvedDate}` : ''
      }`;
    default:
      return `No. ${q.number}: Belum Dikerjakan`;
  }
}

export const QuestionGridTracker: React.FC<QuestionGridTrackerProps> = ({
  setType,
  title,
  weekNumber,
  questions,
  scaffolding,
  onUpdateQuestion,
  onBulkCarryOver,
}) => {
  const [paintMode, setPaintMode] = useState<PaintMode>('CYCLE');
  const [stoppedAtNumber, setStoppedAtNumber] = useState<string>('');

  const metrics = useMemo(() => calculateDualMetricScore(questions), [questions]);
  const notStartedCount = questions.filter((q) => q.status === 'not_started').length;

  const handleTileClick = (q: QuestionRecord) => {
    if (paintMode === 'CYCLE') {
      const idx = CYCLE_ORDER.indexOf(q.status);
      const nextStatus = CYCLE_ORDER[(idx + 1) % CYCLE_ORDER.length];
      onUpdateQuestion({
        questionNumber: q.number,
        status: nextStatus,
        resolvedResult: nextStatus === 'resolved_later' ? 'correct' : undefined,
        resolvedInWeek: nextStatus === 'resolved_later' ? weekNumber : undefined,
      });
      return;
    }

    if (paintMode === 'resolved_correct') {
      onUpdateQuestion({
        questionNumber: q.number,
        status: 'resolved_later',
        resolvedResult: 'correct',
        resolvedInWeek: weekNumber,
      });
      return;
    }

    if (paintMode === 'resolved_wrong') {
      onUpdateQuestion({
        questionNumber: q.number,
        status: 'resolved_later',
        resolvedResult: 'wrong_discussed',
        resolvedInWeek: weekNumber,
      });
      return;
    }

    onUpdateQuestion({
      questionNumber: q.number,
      status: paintMode,
    });
  };

  const handleRangeCarryOver = () => {
    const num = Number(stoppedAtNumber);
    if (!Number.isFinite(num) || num < 0 || num >= questions.length) return;
    onBulkCarryOver(num + 1);
    setStoppedAtNumber('');
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-4">
      {/* Header & Dual-Metric Scoring Display */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
          <p className="text-[11px] text-slate-500">
            Blok Kognitif: L1 (No. 1–{scaffolding.L1}), L2 (No. {scaffolding.L1 + 1}–
            {scaffolding.L1 + scaffolding.L2}), L3 (No. {scaffolding.L1 + scaffolding.L2 + 1}–
            {questions.length})
          </p>
        </div>
        {metrics.effectivePredicate && (
          <span
            className={`rounded-full border px-3 py-0.5 text-xs font-extrabold ${
              TKA_PREDICATE_BADGE_CLASS[metrics.effectivePredicate]
            }`}
          >
            Predikat Efektif: {metrics.effectivePredicate}
          </span>
        )}
      </div>

      {/* Dual-Metric Cards (Coverage vs Effective Accuracy) */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-600">1. Ketercapaian (Coverage)</span>
            <span className="font-extrabold text-slate-900">
              {metrics.attemptedCount}/{metrics.totalQuestions} Terbahas
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div className="flex h-full">
              <div
                className="bg-emerald-500 transition-all"
                style={{ width: `${metrics.coveragePercent}%` }}
              />
              <div
                className="bg-purple-500 transition-all"
                style={{
                  width: `${(metrics.carryOverCount / metrics.totalQuestions) * 100}%`,
                }}
              />
            </div>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-600">
            Benar: <strong className="text-emerald-700">{metrics.correctCount}</strong> ·
            Carry-Over:{' '}
            <strong className={metrics.carryOverCount > 0 ? 'text-purple-700' : 'text-slate-700'}>
              {metrics.carryOverCount}
            </strong>
            {metrics.resolvedLaterCount > 0 && (
              <>
                {' '}
                · Susulan Tuntas:{' '}
                <strong className="text-cyan-700">{metrics.resolvedLaterCount}</strong>
              </>
            )}
          </p>
        </div>

        <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-indigo-900">2. Akurasi Riil (Soal Terbahas)</span>
            <span className="text-base font-extrabold text-indigo-700">
              {metrics.effectiveAccuracy !== null ? `${metrics.effectiveAccuracy}%` : '—'}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-600">
            Skor Penuh Target ({metrics.totalQuestions} soal):{' '}
            <strong className="text-slate-900">{metrics.fullTargetScore}%</strong>
          </p>
          {metrics.carryOverCount > 0 && (
            <p className="mt-0.5 text-[10px] font-semibold text-purple-700">
              *Menunggu penyelesaian {metrics.carryOverCount} soal carry-over — skor tetap adil
              berdasarkan {metrics.attemptedCount} soal terbahas.
            </p>
          )}
        </div>
      </div>

      {/* Mode Kuas / Click Behavior Selector */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/80 p-2">
        <span className="inline-flex items-center gap-1 px-1.5 text-[11px] font-bold text-slate-500">
          <Paintbrush className="h-3.5 w-3.5" />
          Mode Klik:
        </span>
        {PAINT_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setPaintMode(opt.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
              paintMode === opt.id
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${opt.dotClass}`} />
            {opt.label}
          </button>
        ))}
      </div>

      {/* Interactive Number Grid */}
      <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 md:grid-cols-10">
        {questions.map((q) => {
          const cog = getCognitiveLabel(q.number, scaffolding);
          return (
            <button
              key={`${setType}-${q.number}`}
              type="button"
              onClick={() => handleTileClick(q)}
              title={getTileTooltip(q)}
              className={`relative flex flex-col items-center justify-center rounded-xl border py-2 px-1 transition hover:scale-[1.03] active:scale-95 ${getTileClasses(
                q,
              )}`}
            >
              <span className="text-[9px] font-bold opacity-75 leading-none">{cog}</span>
              <span className="mt-0.5 font-mono text-sm font-extrabold leading-tight">
                {String(q.number).padStart(2, '0')}
              </span>
              {q.status === 'resolved_later' && (
                <span className="mt-0.5 inline-flex items-center text-[9px] font-extrabold leading-none">
                  {q.resolvedResult === 'wrong_discussed' ? 'S·OK' : <Check className="h-2.5 w-2.5" />}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bulk Action Bar (Carry-Over Cepat Saat Waktu Habis) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          disabled={notStartedCount === 0}
          onClick={() => onBulkCarryOver()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-purple-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-purple-800 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <FastForward className="h-4 w-4" />
          Tandai Sisa Soal Belum Terbahas sebagai Carry-Over ({notStartedCount})
        </button>

        {/* Optional Range Helper */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-[11px] font-semibold text-slate-500">Sampai No:</span>
          <input
            type="number"
            min={1}
            max={questions.length - 1}
            placeholder="22"
            value={stoppedAtNumber}
            onChange={(e) => setStoppedAtNumber(e.target.value)}
            className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold text-slate-800"
          />
          <button
            type="button"
            onClick={handleRangeCarryOver}
            disabled={!stoppedAtNumber}
            className="inline-flex items-center gap-1 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1.5 text-[11px] font-bold text-purple-800 hover:bg-purple-100 disabled:opacity-40"
          >
            <ArrowRightCircle className="h-3.5 w-3.5" />
            Carry-Over Sisa
          </button>
        </div>
      </div>

      {/* Compact 5-Status Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <HelpCircle className="h-3.5 w-3.5" />
          Legenda:
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded bg-slate-200 border border-slate-300" /> Belum
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded bg-emerald-500" /> Benar
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded bg-amber-500" /> Salah (Terbahas)
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded bg-purple-600" /> Carry-Over
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded bg-cyan-500" /> Eks Carry-Over Tuntas
        </span>
      </div>
    </div>
  );
};
