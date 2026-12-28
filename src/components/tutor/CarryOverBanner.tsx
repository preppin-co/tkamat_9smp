import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, History, X } from 'lucide-react';
import type { CarryOverEntry } from '@/context/TutorContext';

interface CarryOverBannerProps {
  currentWeekNumber: number;
  entries: CarryOverEntry[];
  onResolve: (entry: CarryOverEntry, result: 'correct' | 'wrong_discussed') => void;
}

export const CarryOverBanner: React.FC<CarryOverBannerProps> = ({
  currentWeekNumber,
  entries,
  onResolve,
}) => {
  const [expanded, setExpanded] = useState(true);

  // Tampilkan soal carry-over dari minggu-minggu sebelumnya (atau minggu lain di luar minggu aktif)
  const previousEntries = entries.filter((e) => e.weekNumber !== currentWeekNumber);
  if (previousEntries.length === 0) return null;

  const setACount = previousEntries.filter((e) => e.setType === 'SET_A').length;
  const setBCount = previousEntries.filter((e) => e.setType === 'SET_B').length;

  return (
    <div className="overflow-hidden rounded-2xl border-2 border-purple-300 bg-purple-50/90 shadow-xs">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-purple-100/60"
      >
        <div className="flex items-start gap-2.5">
          <History className="mt-0.5 h-5 w-5 shrink-0 text-purple-700" />
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-purple-900">
              Antrean Utang Soal (Carry-Over) dari Minggu Sebelumnya
            </p>
            <p className="mt-0.5 text-xs text-purple-800">
              Ada <strong>{setACount} soal Set A</strong> dan{' '}
              <strong>{setBCount} soal Set B</strong> yang belum tuntas dibahas. Selesaikan di 15
              menit pertama sesi Minggu {currentWeekNumber} — skor minggu asal otomatis terkalkulasi
              ulang!
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-lg bg-purple-200/70 p-1 text-purple-800">
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-purple-200 bg-white/80 p-3 space-y-2 max-h-60 overflow-y-auto">
          {previousEntries.map((entry) => (
            <div
              key={`${entry.weekNumber}-${entry.setType}-${entry.questionNumber}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-100 bg-white px-3 py-2 text-xs"
            >
              <div>
                <span className="inline-flex items-center gap-1.5 font-extrabold text-purple-900">
                  Minggu {entry.weekNumber} · {entry.setType === 'SET_A' ? 'Set A' : 'Set B'} No.{' '}
                  {String(entry.questionNumber).padStart(2, '0')}
                </span>
                <span className="ml-2 text-[11px] text-slate-500">({entry.weekTitle})</span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onResolve(entry, 'correct')}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                  title={`Tuntaskan di Minggu ${currentWeekNumber} dengan hasil Benar`}
                >
                  <Check className="h-3.5 w-3.5" />
                  Tuntas Benar
                </button>
                <button
                  type="button"
                  onClick={() => onResolve(entry, 'wrong_discussed')}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
                  title={`Tuntaskan di Minggu ${currentWeekNumber} dengan hasil Salah-Terbahas`}
                >
                  <X className="h-3.5 w-3.5" />
                  Salah-Terbahas
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
