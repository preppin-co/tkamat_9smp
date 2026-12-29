import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Grid2x2,
  LayoutGrid,
  Lock,
  PlayCircle,
  Star,
} from 'lucide-react';
import { RPP_WEEK_TEMPLATES } from '@/data/rppSeed';
import {
  computeLiveMissionStatus,
  formatCountdownHMS,
  getMissionWindowHours,
} from '@/hooks/useCountdownTimer';
import type { MissionTileSummary, MissionWindowStatus } from '@/types';
import {
  formatMissionDisplayLabel,
  getMissionsPerWeek,
  isDailyModeWeek,
} from '@/utils/scheduleGenerator';
import { formatIndonesianDate } from '@/utils/timeFormat';

interface MiniActivityGridProps {
  missionGrid: MissionTileSummary[];
  nowMs: number;
  onSelectTile: (tile: MissionTileSummary) => void;
  dailyModeStartWeek?: number;
  w1W2MissionsPerWeek?: number;
  w3PlusMissionsPerWeek?: number;
  legacyDurationHours?: number;
  w3PlusDurationHours?: number;
  questionsPerMission?: number;
}

type WeekFilter = 'ALL' | 'FASE_1' | 'FASE_2' | 'ACTIONABLE';
type GridLayoutMode = 'DETAILED' | 'HEATMAP';

function getTileVisualStyle(
  status: MissionWindowStatus,
  scorePercent?: number,
): {
  containerClass: string;
  badgeText: string;
  compactBgClass: string;
} {
  switch (status) {
    case 'COMPLETED_ON_TIME': {
      const highScore = (scorePercent ?? 0) >= 80;
      return {
        containerClass: highScore
          ? 'border-emerald-600 bg-emerald-500 text-white shadow-xs hover:bg-emerald-600'
          : 'border-emerald-400 bg-emerald-300/90 text-emerald-950 hover:bg-emerald-300',
        badgeText: `${scorePercent ?? 100}%`,
        compactBgClass: highScore
          ? 'bg-emerald-500 border-emerald-600 text-white'
          : 'bg-emerald-300 border-emerald-400 text-emerald-950',
      };
    }
    case 'COMPLETED_LATE':
      return {
        containerClass:
          'border-amber-500 bg-amber-400/90 text-amber-950 shadow-xs hover:bg-amber-400',
        badgeText: `${scorePercent ?? 0}%`,
        compactBgClass: 'bg-amber-400 border-amber-500 text-amber-950',
      };
    case 'IN_PROGRESS':
      return {
        containerClass:
          'border-cyan-400 bg-cyan-50 text-cyan-950 ring-2 ring-cyan-300/60 hover:bg-cyan-100/70',
        badgeText: 'Lanjutkan',
        compactBgClass: 'bg-cyan-400 border-cyan-500 text-white',
      };
    case 'OPEN_ON_TIME':
      return {
        containerClass:
          'border-indigo-400 bg-indigo-50 text-indigo-950 ring-2 ring-indigo-400/60 hover:bg-indigo-100/70',
        badgeText: 'Aktif On-Time',
        compactBgClass: 'bg-indigo-500 border-indigo-600 text-white ring-2 ring-indigo-300',
      };
    case 'OPEN_LATE':
      return {
        containerClass:
          'border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100/70',
        badgeText: 'Terlambat!',
        compactBgClass: 'bg-rose-400 border-rose-500 text-white',
      };
    case 'PREPARING':
      return {
        containerClass:
          'border-dashed border-amber-300 bg-amber-50/70 text-amber-900 hover:border-amber-400 hover:bg-amber-50',
        badgeText: 'Disiapkan',
        compactBgClass: 'bg-amber-100 border-amber-300 text-amber-800',
      };
    case 'UNSCHEDULED':
      return {
        containerClass:
          'border-dashed border-slate-300 bg-slate-50/90 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/40',
        badgeText: 'Belum Dijadwalkan',
        compactBgClass: 'bg-slate-100 border-dashed border-slate-300 text-slate-500',
      };
    default:
      return {
        containerClass:
          'border-slate-200 bg-slate-100/80 text-slate-400 hover:border-slate-300 hover:bg-slate-100',
        badgeText: 'Terkunci',
        compactBgClass: 'bg-slate-200 border-slate-300 text-slate-500',
      };
  }
}

export const MiniActivityGrid: React.FC<MiniActivityGridProps> = ({
  missionGrid,
  nowMs,
  onSelectTile,
  dailyModeStartWeek = 3,
  w1W2MissionsPerWeek = 6,
  w3PlusMissionsPerWeek = 7,
  legacyDurationHours = 24,
  w3PlusDurationHours = 24,
  questionsPerMission = 5,
}) => {
  const [filter, setFilter] = useState<WeekFilter>('ALL');
  const [layoutMode, setLayoutMode] = useState<GridLayoutMode>('DETAILED');

  const weekGroups = useMemo(() => {
    const byWeek = new Map<number, MissionTileSummary[]>();
    for (const tile of missionGrid) {
      const list = byWeek.get(tile.weekNumber) ?? [];
      list.push(tile);
      byWeek.set(tile.weekNumber, list);
    }

    return RPP_WEEK_TEMPLATES.map((rpp) => {
      const tiles = (byWeek.get(rpp.weekNumber) ?? []).sort(
        (a, b) => a.missionNumber - b.missionNumber,
      );
      return { rpp, tiles };
    }).filter(({ rpp, tiles }) => {
      if (filter === 'FASE_1') return rpp.weekNumber <= 7;
      if (filter === 'FASE_2') return rpp.weekNumber >= 8;
      if (filter === 'ACTIONABLE') {
        return tiles.some((t) => {
          const st = computeLiveMissionStatus(t, nowMs);
          return st === 'IN_PROGRESS' || st === 'OPEN_ON_TIME' || st === 'OPEN_LATE';
        });
      }
      return true;
    });
  }, [missionGrid, filter, nowMs]);

  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-4 py-4 sm:px-6">
        <div>
          <h2 className="text-base font-extrabold tracking-tight text-slate-900">
            Mini Activity Grid 
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Klik kotak mana saja untuk mulai, lanjutkan, atau review pembahasan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Filter Pills */}
          <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 text-[11px] font-bold">
            {(
              [
                ['ALL', '15 Minggu'],
                ['ACTIONABLE', 'Aktif / Susulan'],
                ['FASE_1', 'Fase 1 (1–7)'],
                ['FASE_2', 'Fase 2 (8–15)'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-lg px-2.5 py-1 transition ${
                  filter === key
                    ? 'bg-brand-navy text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Detailed vs Compact Heatmap Toggle */}
          <div className="hidden md:inline-flex rounded-xl border border-slate-200 bg-white p-1 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setLayoutMode('DETAILED')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${
                layoutMode === 'DETAILED'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Matriks
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('HEATMAP')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${
                layoutMode === 'HEATMAP'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Grid2x2 className="h-3.5 w-3.5" />
              Heatmap 15 Col
            </button>
          </div>
        </div>
      </div>

      {/* Color Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-slate-100 bg-white px-4 py-2.5 text-[11px] font-semibold text-slate-600 sm:px-6">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-emerald-500" />
          Tuntas On-Time (&ge;80% ★)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-emerald-300" />
          Tuntas On-Time (&lt;80%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-amber-400" />
          Tuntas Terlambat
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-cyan-400" />
          In Progress (X/5)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-indigo-600" />
          </span>
          Aktif On-Time
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-rose-400" />
          Terlambat (Kerjakan!)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-slate-300 bg-slate-200" />
          Terkunci
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-dashed border-amber-400 bg-amber-50" />
          Soal Disiapkan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-dashed border-slate-300 bg-slate-50" />
          Belum Dijadwalkan
        </span>
      </div>

      {/* Body */}
      <div className="p-4 sm:p-6">
        {weekGroups.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center text-xs font-semibold text-slate-500">
            Tidak ada misi yang cocok dengan filter ini. Pilih <strong>15 Minggu</strong> untuk
            melihat seluruh jadwal misi.
          </div>
        ) : layoutMode === 'HEATMAP' ? (
          /* COMPACT 15-COLUMN HORIZONTAL HEATMAP (DESKTOP) */
          <div className="overflow-x-auto pb-2">
            <div className="grid min-w-[780px] grid-cols-15 gap-2" style={{ gridTemplateColumns: `repeat(${weekGroups.length}, minmax(44px, 1fr))` }}>
              {weekGroups.map(({ rpp, tiles }) => (
                <div key={`hm-w${rpp.weekNumber}`} className="flex flex-col items-center gap-1.5">
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                      rpp.phase === 'FASE_1_KONSEP'
                        ? 'bg-brand-navy/10 text-brand-navy'
                        : 'bg-amber-100 text-brand-amber'
                    }`}
                    title={`Minggu ${rpp.weekNumber}: ${rpp.title}`}
                  >
                    W{String(rpp.weekNumber).padStart(2, '0')}
                  </span>

                  {tiles.map((tile) => {
                    const liveStatus = computeLiveMissionStatus(tile, nowMs);
                    const style = getTileVisualStyle(liveStatus, tile.scorePercent);
                    const shortLabel = formatMissionDisplayLabel(
                      tile.weekNumber,
                      tile.missionNumber,
                      dailyModeStartWeek,
                      'SHORT',
                    );
                    return (
                      <button
                        key={tile.missionCode}
                        type="button"
                        onClick={() => onSelectTile(tile)}
                        title={`${tile.missionCode} (${shortLabel}) — ${tile.topicTitle} (${style.badgeText})`}
                        className={`relative flex h-11 w-full flex-col items-center justify-center rounded-xl border text-[10px] font-extrabold transition hover:scale-105 ${style.compactBgClass}`}
                      >
                        {liveStatus === 'OPEN_ON_TIME' && (
                          <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-75" />
                            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-indigo-600" />
                          </span>
                        )}
                        <span>{shortLabel}</span>
                        {liveStatus === 'IN_PROGRESS' && (
                          <span className="font-mono text-[9px]">
                            {tile.answeredCount}/{tile.totalQuestions}
                          </span>
                        )}
                        {liveStatus === 'COMPLETED_ON_TIME' && (tile.scorePercent ?? 0) >= 80 && (
                          <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-200" />
                        )}
                        {liveStatus === 'LOCKED' && <Lock className="h-2.5 w-2.5 opacity-60" />}
                        {liveStatus === 'PREPARING' && <BookOpen className="h-2.5 w-2.5 opacity-75" />}
                        {liveStatus === 'UNSCHEDULED' && (
                          <CalendarClock className="h-2.5 w-2.5 opacity-65" />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* DETAILED 15-ROW DYNAMIC MATRIX (W1–2: 6 Misi; W3–15: Harian 7 Hari) */
          <div className="space-y-3">
            {weekGroups.map(({ rpp, tiles }) => {
              const isPhase1 = rpp.phase === 'FASE_1_KONSEP';
              const isDaily = isDailyModeWeek(rpp.weekNumber, dailyModeStartWeek);
              const expectedInWeek =
                tiles.length > 0
                  ? tiles.length
                  : getMissionsPerWeek(
                      rpp.weekNumber,
                      dailyModeStartWeek,
                      w3PlusMissionsPerWeek,
                      w1W2MissionsPerWeek,
                    );
              const doneInWeek = tiles.filter((t) => {
                const st = computeLiveMissionStatus(t, nowMs);
                return st === 'COMPLETED_ON_TIME' || st === 'COMPLETED_LATE';
              }).length;

              const gridColsClass =
                expectedInWeek >= 7
                  ? 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-7'
                  : expectedInWeek >= 5
                    ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
                    : 'grid-cols-2 sm:grid-cols-4';

              const modeBadgeText = isDaily
                ? `Harian ${expectedInWeek} Hari • ${w3PlusDurationHours}j • ${questionsPerMission} soal/hari`
                : `${expectedInWeek} Misi • ${expectedInWeek * questionsPerMission} Soal`;

              return (
                <div
                  key={`row-w${rpp.weekNumber}`}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3 transition hover:border-slate-300 sm:p-3.5"
                >
                  {/* Week Row Header */}
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold text-white ${
                          isPhase1 ? 'bg-brand-navy' : 'bg-brand-amber'
                        }`}
                      >
                        Week {rpp.weekNumber}
                      </span>
                      <h3 className="text-xs font-extrabold text-slate-900 sm:text-sm">
                        {rpp.title}
                      </h3>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          isDaily
                            ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        {modeBadgeText}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500">
                      {doneInWeek}/{expectedInWeek} {isDaily ? 'Hari' : 'Misi'} Tuntas
                    </span>
                  </div>

                  {/* Dynamic Mission Tiles (4 cols for W1–2; 6/7 cols for W3–15) */}
                  <div className={`grid gap-2 sm:gap-2.5 ${gridColsClass}`}>
                    {tiles.map((tile) => {
                      const liveStatus = computeLiveMissionStatus(tile, nowMs);
                      const style = getTileVisualStyle(liveStatus, tile.scorePercent);
                      const deadlineMs = tile.deadlineAtISO
                        ? new Date(tile.deadlineAtISO).getTime()
                        : NaN;
                      const nextQ = Math.min(tile.totalQuestions, tile.answeredCount + 1);
                      const tileLabel = formatMissionDisplayLabel(
                        tile.weekNumber,
                        tile.missionNumber,
                        dailyModeStartWeek,
                      );
                      const windowHours = getMissionWindowHours(
                        tile.openAtISO,
                        tile.deadlineAtISO,
                        isDaily ? w3PlusDurationHours : legacyDurationHours,
                      );

                      return (
                        <button
                          key={tile.missionCode}
                          type="button"
                          onClick={() => onSelectTile(tile)}
                          className={`relative flex flex-col justify-between rounded-xl border p-2.5 text-left transition hover:-translate-y-0.5 active:scale-[0.98] sm:p-3 ${style.containerClass}`}
                        >
                          {/* Pulse Ring Indicator for OPEN_ON_TIME */}
                          {liveStatus === 'OPEN_ON_TIME' && (
                            <span className="absolute right-2.5 top-2.5 flex h-2.5 w-2.5">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-500 opacity-75" />
                              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-indigo-600" />
                            </span>
                          )}

                          {/* Top Row */}
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-xs font-extrabold">
                              {tileLabel}
                            </span>

                            {liveStatus === 'COMPLETED_ON_TIME' &&
                              ((tile.scorePercent ?? 0) >= 80 ? (
                                <Star className="h-4 w-4 fill-amber-300 text-amber-200" />
                              ) : (
                                <CheckCircle2 className="h-4 w-4" />
                              ))}
                            {liveStatus === 'COMPLETED_LATE' && <Clock className="h-3.5 w-3.5" />}
                            {liveStatus === 'IN_PROGRESS' && (
                              <span className="rounded-md bg-cyan-600 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white">
                                {tile.answeredCount}/{tile.totalQuestions}
                              </span>
                            )}
                            {liveStatus === 'OPEN_LATE' && (
                              <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                            )}
                            {liveStatus === 'LOCKED' && <Lock className="h-3.5 w-3.5 opacity-70" />}
                            {liveStatus === 'PREPARING' && (
                              <BookOpen className="h-3.5 w-3.5 text-amber-700" />
                            )}
                            {liveStatus === 'UNSCHEDULED' && (
                              <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                            )}
                          </div>

                          {/* Middle / Bottom Status Content */}
                          <div className="mt-2">
                            {liveStatus === 'OPEN_ON_TIME' && (
                              <>
                                <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-700">
                                  Aktif · Sisa {windowHours}j
                                </p>
                                <p className="mt-0.5 font-mono text-xs font-extrabold text-indigo-950">
                                  {formatCountdownHMS(deadlineMs - nowMs, 'COLON')}
                                </p>
                              </>
                            )}

                            {liveStatus === 'IN_PROGRESS' && (
                              <>
                                <p className="inline-flex items-center gap-1 text-[11px] font-extrabold text-cyan-900">
                                  <PlayCircle className="h-3.5 w-3.5 text-cyan-600" />
                                  Lanjutkan (Soal {nextQ})
                                </p>
                                <p className="mt-0.5 text-[10px] font-medium text-cyan-800">
                                  Tersimpan otomatis
                                </p>
                              </>
                            )}

                            {liveStatus === 'OPEN_LATE' && (
                              <>
                                <p className="text-[11px] font-extrabold text-rose-800">
                                  Terlambat!
                                </p>
                                <p className="mt-0.5 text-[10px] font-semibold text-rose-700">
                                  Tetap Kerjakan →
                                </p>
                              </>
                            )}

                            {liveStatus === 'COMPLETED_ON_TIME' && (
                              <>
                                <p className="text-xs font-extrabold">
                                  Skor {tile.scorePercent ?? 0}%
                                </p>
                                <p className="mt-0.5 text-[10px] font-semibold opacity-90">
                                  On-Time · {tile.endAdaptiveLevel ?? 'L1'}
                                </p>
                              </>
                            )}

                            {liveStatus === 'COMPLETED_LATE' && (
                              <>
                                <p className="text-xs font-extrabold">
                                  Skor {tile.scorePercent ?? 0}%
                                </p>
                                <p className="mt-0.5 text-[10px] font-semibold opacity-85">
                                  Selesai Terlambat
                                </p>
                              </>
                            )}

                            {liveStatus === 'LOCKED' && (
                              <>
                                <p className="text-[10px] font-bold text-slate-400">Terkunci</p>
                                <p className="mt-0.5 truncate text-[10px] font-medium text-slate-500">
                                  Buka {formatIndonesianDate(tile.openAtISO, 'EEE HH:mm')}
                                </p>
                              </>
                            )}

                            {liveStatus === 'PREPARING' && (
                              <>
                                <p className="text-[10px] font-extrabold text-amber-800">
                                  Soal Disiapkan
                                </p>
                                <p className="mt-0.5 truncate text-[10px] font-medium text-amber-700">
                                  Sedang disusun tutor
                                </p>
                              </>
                            )}

                            {liveStatus === 'UNSCHEDULED' && (
                              <>
                                <p className="text-[10px] font-bold text-slate-600">
                                  Belum Dijadwalkan
                                </p>
                                <p className="mt-0.5 truncate text-[10px] font-medium text-slate-500">
                                  Menunggu jadwal tutor
                                </p>
                              </>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
