import React from 'react';
import { Clock, PauseCircle } from 'lucide-react';

interface QuestionTimerBarProps {
  elapsedSeconds: number;
  targetSeconds?: number;
  paused: boolean;
}

export function formatStopwatch(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getPaceZone(elapsedSeconds: number): {
  zone: 'IDEAL' | 'WARNING' | 'OVERTIME';
  label: string;
  barClass: string;
  badgeClass: string;
  textClass: string;
} {
  if (elapsedSeconds <= 120) {
    return {
      zone: 'IDEAL',
      label: 'Ritme Ideal',
      barClass: 'bg-gradient-to-r from-emerald-500 to-sky-500',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      textClass: 'text-slate-900',
    };
  }
  if (elapsedSeconds <= 180) {
    return {
      zone: 'WARNING',
      label: 'Mendekati Batas TKA',
      barClass: 'bg-amber-500',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      textClass: 'text-amber-700',
    };
  }
  return {
    zone: 'OVERTIME',
    label: 'Overtime (>180d)',
    barClass: 'bg-rose-400',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    textClass: 'text-rose-700',
  };
}

export const QuestionTimerBar: React.FC<QuestionTimerBarProps> = ({
  elapsedSeconds,
  targetSeconds = 150,
  paused,
}) => {
  const pace = getPaceZone(elapsedSeconds);
  // Skala bar visual 0..240 detik (dengan marker target 150d = 62.5%, batas 180d = 75%)
  const barMaxSeconds = 240;
  const fillPercent = Math.min(100, (elapsedSeconds / barMaxSeconds) * 100);
  const targetMarkerPercent = Math.min(100, (targetSeconds / barMaxSeconds) * 100);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {paused ? (
            <PauseCircle className="h-4 w-4 text-emerald-600" />
          ) : (
            <Clock className={`h-4 w-4 ${pace.zone === 'OVERTIME' ? 'text-rose-600' : 'text-indigo-600'}`} />
          )}
          <span className="text-xs font-bold text-slate-600">
            {paused ? 'Timer Berhenti (Baca Pembahasan)' : 'Timer Soal Aktif'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${pace.badgeClass}`}
          >
            {pace.label}
          </span>
          <span className={`font-mono text-lg font-extrabold tracking-tight ${pace.textClass}`}>
            {formatStopwatch(elapsedSeconds)}
          </span>
        </div>
      </div>

      {/* Visual Pace Bar */}
      <div className="relative mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ${pace.barClass}`}
          style={{ width: `${fillPercent}%` }}
        />
        {/* Target TKA Marker (150 detik) */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-slate-800/70"
          style={{ left: `${targetMarkerPercent}%` }}
          title={`Target Kecepatan TKA: ${targetSeconds} detik`}
        />
      </div>

      <div className="mt-1 flex items-center justify-between text-[10px] font-semibold text-slate-400">
        <span>0:00</span>
        <span>2:00 (Ideal)</span>
        <span className="font-bold text-slate-600">Target {targetSeconds}d</span>
        <span>3:00 (Overtime)</span>
      </div>
    </div>
  );
};
