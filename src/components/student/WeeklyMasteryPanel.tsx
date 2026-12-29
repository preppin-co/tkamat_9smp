import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Clock, ShieldCheck, TrendingUp } from 'lucide-react';
import { RPP_WEEK_TEMPLATES } from '@/data/rppSeed';
import type {
  MissionTileSummary,
  WeeklyAdaptiveMastery,
  WeeklyReviewSummary,
} from '@/types';
import { getMissionsPerWeek, isDailyModeWeek } from '@/utils/scheduleGenerator';

interface WeeklyMasteryPanelProps {
  weeklySummaries: WeeklyReviewSummary[];
  missionGrid: MissionTileSummary[];
  dailyModeStartWeek?: number;
  w1W2MissionsPerWeek?: number;
  w3PlusMissionsPerWeek?: number;
  questionsPerMission?: number;
}

const LEVEL_UI: Record<
  WeeklyAdaptiveMastery,
  {
    shortLabel: string;
    tierLabel: string;
    badgeClass: string;
    barWidth: string;
    barClass: string;
    recommendation: string;
  }
> = {
  L1_FONDASI: {
    shortLabel: 'L1 Fondasi',
    tierLabel: 'Tahap Fondasi (Emerging)',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    barWidth: '34%',
    barClass: 'bg-sky-500',
    recommendation: 'Perkuat kembali konsep dasar & contoh rutin sebelum naik ke soal aplikasi.',
  },
  L2_APLIKASI: {
    shortLabel: 'L2 Aplikasi',
    tierLabel: 'Tahap Aplikasi (Proficient)',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    barWidth: '67%',
    barClass: 'bg-indigo-600',
    recommendation: 'Fondasi solid! Fokus latihan pemodelan soal non-rutin & PGK untuk tembus L3.',
  },
  L3_PENALARAN: {
    shortLabel: 'L3 Penalaran',
    tierLabel: 'Tahap Penalaran (TKA HOTS Ready)',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    barWidth: '100%',
    barClass: 'bg-emerald-500',
    recommendation: 'Luar biasa! Siap akselerasi kecepatan menuju target 150 detik/soal TKA.',
  },
};

export const WeeklyMasteryPanel: React.FC<WeeklyMasteryPanelProps> = ({
  weeklySummaries,
  missionGrid,
  dailyModeStartWeek = 3,
  w1W2MissionsPerWeek = 6,
  w3PlusMissionsPerWeek = 7,
  questionsPerMission = 5,
}) => {
  const [showOnlyStarted, setShowOnlyStarted] = useState<boolean>(false);

  const summaryByWeek = useMemo(() => {
    const map = new Map<number, WeeklyReviewSummary>();
    for (const s of weeklySummaries) {
      map.set(s.weekNumber, s);
    }
    return map;
  }, [weeklySummaries]);

  const completedCountByWeek = useMemo(() => {
    const map = new Map<number, number>();
    for (const tile of missionGrid) {
      if (tile.status === 'COMPLETED_ON_TIME' || tile.status === 'COMPLETED_LATE') {
        map.set(tile.weekNumber, (map.get(tile.weekNumber) ?? 0) + 1);
      }
    }
    return map;
  }, [missionGrid]);

  const scheduledCountByWeek = useMemo(() => {
    const map = new Map<number, number>();
    for (const tile of missionGrid) {
      map.set(tile.weekNumber, (map.get(tile.weekNumber) ?? 0) + 1);
    }
    return map;
  }, [missionGrid]);

  const levelCounts = useMemo(() => {
    let l1 = 0;
    let l2 = 0;
    let l3 = 0;
    for (const s of weeklySummaries) {
      if (s.missionsCompleted === 0) continue;
      if (s.weeklyAdaptiveLevel === 'L3_PENALARAN') l3 += 1;
      else if (s.weeklyAdaptiveLevel === 'L2_APLIKASI') l2 += 1;
      else l1 += 1;
    }
    return { l1, l2, l3 };
  }, [weeklySummaries]);

  const rows = useMemo(() => {
    return RPP_WEEK_TEMPLATES.map((rpp) => {
      const summary = summaryByWeek.get(rpp.weekNumber) ?? null;
      const done = summary?.missionsCompleted ?? completedCountByWeek.get(rpp.weekNumber) ?? 0;
      const scheduledCount = scheduledCountByWeek.get(rpp.weekNumber) ?? 0;
      const expectedMissions =
        summary?.missionsExpected ??
        (scheduledCount > 0
          ? scheduledCount
          : getMissionsPerWeek(
              rpp.weekNumber,
              dailyModeStartWeek,
              w3PlusMissionsPerWeek,
              w1W2MissionsPerWeek,
            ));
      const totalQuestionsExpected =
        summary?.totalQuestionsExpected ?? expectedMissions * questionsPerMission;
      const isDaily = isDailyModeWeek(rpp.weekNumber, dailyModeStartWeek);
      return { rpp, summary, done, expectedMissions, totalQuestionsExpected, isDaily };
    }).filter((row) => (!showOnlyStarted ? true : row.done > 0));
  }, [
    summaryByWeek,
    completedCountByWeek,
    scheduledCountByWeek,
    showOnlyStarted,
    dailyModeStartWeek,
    w1W2MissionsPerWeek,
    w3PlusMissionsPerWeek,
    questionsPerMission,
  ]);

  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-4 py-4 sm:px-6">
        <div className="flex items-start gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-navy text-white">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold tracking-tight text-slate-900">
              Review Level Penguasaan Mingguan (L1 &rarr; L2 &rarr; L3)
            </h2>
            <p className="text-xs text-slate-500">
              Peta perkembangan level adaptif ({w1W2MissionsPerWeek} misi/minggu di W1–2, PR harian{' '}
              {w3PlusMissionsPerWeek} hari/minggu mulai W{dailyModeStartWeek}).
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setShowOnlyStarted(false)}
            className={`rounded-lg px-3 py-1 transition ${
              !showOnlyStarted ? 'bg-brand-navy text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Semua 15 Minggu
          </button>
          <button
            type="button"
            onClick={() => setShowOnlyStarted(true)}
            className={`rounded-lg px-3 py-1 transition ${
              showOnlyStarted ? 'bg-brand-navy text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Sudah Dikerjakan ({weeklySummaries.length})
          </button>
        </div>
      </div>

      {/* Summary Distribution Strip */}
      <div className="grid grid-cols-3 gap-2 border-b border-slate-100 bg-white px-4 py-3 sm:gap-3 sm:px-6">
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-center sm:text-left">
          <p className="text-[10px] font-bold uppercase text-sky-700">L1 Fondasi</p>
          <p className="text-sm font-extrabold text-sky-950 sm:text-base">{levelCounts.l1} Minggu</p>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-center sm:text-left">
          <p className="text-[10px] font-bold uppercase text-indigo-700">L2 Aplikasi</p>
          <p className="text-sm font-extrabold text-indigo-950 sm:text-base">
            {levelCounts.l2} Minggu
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-center sm:text-left">
          <p className="text-[10px] font-bold uppercase text-emerald-700">L3 Penalaran</p>
          <p className="text-sm font-extrabold text-emerald-950 sm:text-base">
            {levelCounts.l3} Minggu
          </p>
        </div>
      </div>

      {/* Weekly Progression List */}
      <div className="p-4 sm:p-6">
        {rows.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
            Belum ada minggu yang selesai dikerjakan. Selesaikan <strong>Misi 1</strong> untuk
            mulai melihat peta level adaptif L1–L3 kamu di sini!
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {rows.map(({ rpp, summary, done, expectedMissions, totalQuestionsExpected, isDaily }) => {
              const ui = summary ? LEVEL_UI[summary.weeklyAdaptiveLevel] : null;
              const isPhase1 = rpp.phase === 'FASE_1_KONSEP';

              return (
                <div
                  key={`mastery-w${rpp.weekNumber}`}
                  className={`flex flex-col justify-between rounded-2xl border p-3.5 transition ${
                    summary
                      ? 'border-slate-200 bg-white shadow-2xs'
                      : 'border-slate-200/80 bg-slate-50/60'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold text-white ${
                              isPhase1 ? 'bg-brand-navy' : 'bg-brand-amber'
                            }`}
                          >
                            Week {rpp.weekNumber}
                          </span>
                          <span className="text-[11px] font-bold text-slate-500">
                            {done}/{expectedMissions} {isDaily ? 'Hari' : 'Misi'}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs font-extrabold text-slate-900">
                          {rpp.title}
                        </p>
                      </div>

                      {ui ? (
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${ui.badgeClass}`}
                        >
                          {ui.shortLabel}
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-400">
                          Belum Dinilai
                        </span>
                      )}
                    </div>

                    {/* Visual Staircase Level Bar */}
                    <div className="mt-3">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                        <div
                          className={`h-full rounded-full transition-all ${
                            ui ? ui.barClass : 'bg-slate-300'
                          }`}
                          style={{ width: ui ? ui.barWidth : '0%' }}
                        />
                      </div>
                      <div className="mt-1 flex justify-between text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        <span>L1 Fondasi</span>
                        <span>L2 Aplikasi</span>
                        <span>L3 Penalaran</span>
                      </div>
                    </div>

                    {/* Breakdown Metrics if started */}
                    {summary ? (
                      <div className="mt-3 space-y-2">
                        <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                          <div className="rounded-lg border border-slate-100 bg-slate-50 py-1">
                            <span className="block text-slate-400">Akurasi L1</span>
                            <strong className="text-slate-800">
                              {summary.l1Accuracy !== null ? `${summary.l1Accuracy}%` : '—'}
                            </strong>
                          </div>
                          <div className="rounded-lg border border-slate-100 bg-slate-50 py-1">
                            <span className="block text-slate-400">Akurasi L2</span>
                            <strong className="text-slate-800">
                              {summary.l2Accuracy !== null ? `${summary.l2Accuracy}%` : '—'}
                            </strong>
                          </div>
                          <div className="rounded-lg border border-slate-100 bg-slate-50 py-1">
                            <span className="block text-slate-400">Akurasi L3</span>
                            <strong className="text-slate-800">
                              {summary.l3Accuracy !== null ? `${summary.l3Accuracy}%` : '—'}
                            </strong>
                          </div>
                        </div>
                        <p className="text-[11px] leading-snug text-slate-600">
                          {ui?.recommendation}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-3 text-[11px] text-slate-400">
                        Selesaikan minimal 1 {isDaily ? 'hari' : 'misi'} pada Week {rpp.weekNumber}{' '}
                        untuk mulai merekam level adaptif topik ini.
                      </p>
                    )}
                  </div>

                  {summary && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[10px] font-semibold text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        {summary.totalCorrectOf20}/{totalQuestionsExpected} benar
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-indigo-500" />
                        {summary.avgSecondsPerQuestion}d/soal
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Award className="h-3 w-3 text-amber-500" />+{summary.weeklyPoints} pts
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="h-3 w-3 text-emerald-600" />
                        {summary.totalViolations} pelang.
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
