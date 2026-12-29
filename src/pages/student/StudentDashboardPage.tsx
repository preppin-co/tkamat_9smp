import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  Play,
  RefreshCw,
  Target,
} from 'lucide-react';
import { MiniActivityGrid } from '@/components/student/MiniActivityGrid';
import { MissionDetailModal } from '@/components/student/MissionDetailModal';
import { WeeklyMasteryPanel } from '@/components/student/WeeklyMasteryPanel';
import { useStudentAuth } from '@/context/StudentAuthContext';
import {
  computeLiveMissionStatus,
  formatCountdownHMS,
  getMissionPedagogicalRole,
  getMissionWindowHours,
  useServerNowMs,
} from '@/hooks/useCountdownTimer';
import type { MissionNumber, MissionTileSummary } from '@/types';
import { formatMissionDisplayLabel, isDailyModeWeek } from '@/utils/scheduleGenerator';

export const StudentDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    session,
    dashboard,
    serverTimeOffsetMs,
    loadingDashboard,
    dashboardError,
    refreshDashboard,
  } = useStudentAuth();

  const nowMs = useServerNowMs(serverTimeOffsetMs);
  const [selectedTile, setSelectedTile] = useState<MissionTileSummary | null>(null);

  const missionGrid = dashboard?.missionGrid ?? [];
  const weeklySummaries = dashboard?.weeklySummaries ?? [];
  const dailyModeStartWeek = dashboard?.configSnapshot.dailyModeStartWeek ?? 3;
  const w1W2MissionsPerWeek = dashboard?.configSnapshot.w1W2MissionsPerWeek ?? 6;
  const w3PlusMissionsPerWeek = dashboard?.configSnapshot.w3PlusMissionsPerWeek ?? 7;
  const legacyDurationHours =
    dashboard?.configSnapshot.w1W2MissionDurationHours ??
    dashboard?.configSnapshot.missionDurationHours ??
    24;
  const w3PlusDurationHours = dashboard?.configSnapshot.w3PlusMissionDurationHours ?? 24;
  const questionsPerMission = dashboard?.configSnapshot.questionsPerMission ?? 5;

  // Pilih 1 misi prioritas tertinggi untuk Spotlight Card di atas dashboard
  const spotlight = useMemo(() => {
    if (missionGrid.length === 0) return null;
    const withStatus = missionGrid.map((tile) => ({
      tile,
      liveStatus: computeLiveMissionStatus(tile, nowMs),
    }));

    return (
      withStatus.find((x) => x.liveStatus === 'IN_PROGRESS') ??
      withStatus.find((x) => x.liveStatus === 'OPEN_ON_TIME') ??
      withStatus.find((x) => x.liveStatus === 'OPEN_LATE') ??
      withStatus.find((x) => x.liveStatus === 'LOCKED') ??
      withStatus.find((x) => x.liveStatus === 'PREPARING') ??
      withStatus.find((x) => x.liveStatus === 'UNSCHEDULED') ??
      withStatus[withStatus.length - 1]
    );
  }, [missionGrid, nowMs]);

  const progressStats = useMemo(() => {
    let completed = 0;
    let onTimeCompleted = 0;
    let inProgress = 0;
    let openActionable = 0;

    for (const tile of missionGrid) {
      const st = computeLiveMissionStatus(tile, nowMs);
      if (st === 'COMPLETED_ON_TIME') {
        completed += 1;
        onTimeCompleted += 1;
      } else if (st === 'COMPLETED_LATE') {
        completed += 1;
      } else if (st === 'IN_PROGRESS') {
        inProgress += 1;
        openActionable += 1;
      } else if (st === 'OPEN_ON_TIME' || st === 'OPEN_LATE') {
        openActionable += 1;
      }
    }

    const onTimeRate =
      completed > 0 ? Math.round((onTimeCompleted / completed) * 100) : 100;

    return { completed, onTimeCompleted, inProgress, openActionable, onTimeRate };
  }, [missionGrid, nowMs]);

  const handleStartOrResume = (weekNumber: number, missionNumber: MissionNumber) => {
    setSelectedTile(null);
    navigate(`/student/mission/${weekNumber}/${missionNumber}`);
  };

  const handleOpenReview = (weekNumber: number, missionNumber: MissionNumber) => {
    setSelectedTile(null);
    navigate(`/student/review/${weekNumber}/${missionNumber}`);
  };

  if (loadingDashboard && !dashboard) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-sm font-semibold">Memuat Jadwal Misi Adaptif &amp; Statistikmu...</p>
      </div>
    );
  }

  if (dashboardError && !dashboard) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-rose-600" />
        <p className="mt-2 text-sm font-extrabold text-rose-900">
          Gagal Memuat Dashboard Siswa ({dashboardError})
        </p>
        <button
          type="button"
          onClick={() => void refreshDashboard()}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
        >
          <RefreshCw className="h-4 w-4" />
          Coba Muat Ulang
        </button>
      </div>
    );
  }

  const spotlightRole = spotlight
    ? getMissionPedagogicalRole(
        spotlight.tile.weekNumber,
        spotlight.tile.missionNumber,
        dailyModeStartWeek,
      )
    : null;
  const spotlightLabel = spotlight
    ? formatMissionDisplayLabel(
        spotlight.tile.weekNumber,
        spotlight.tile.missionNumber,
        dailyModeStartWeek,
      )
    : '';
  const spotlightWindowHours = spotlight
    ? getMissionWindowHours(
        spotlight.tile.openAtISO,
        spotlight.tile.deadlineAtISO,
        isDailyModeWeek(spotlight.tile.weekNumber, dailyModeStartWeek)
          ? w3PlusDurationHours
          : legacyDurationHours,
      )
    : w3PlusDurationHours;
  const totalMissionCount = missionGrid.length > 0 ? missionGrid.length : 103;

  return (
    <div className="space-y-6">
      {/* SECTION 1: Priority Mission Hero Spotlight */}
      {spotlight && spotlightRole && (
        <section
          className="relative overflow-hidden rounded-3xl p-5 text-white shadow-lg sm:p-7"
          style={{
            background:
              spotlight.liveStatus === 'IN_PROGRESS'
                ? 'linear-gradient(135deg, #0E7490 0%, #0284C7 100%)'
                : spotlight.liveStatus === 'OPEN_LATE'
                  ? 'linear-gradient(135deg, #BE123C 0%, #E11D48 100%)'
                  : `linear-gradient(135deg, #1B365D 0%, ${session?.accentColor ?? '#4F46E5'} 100%)`,
          }}
        >
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
                  <Flame className="h-3.5 w-3.5 text-amber-300" />
                  {spotlight.liveStatus === 'IN_PROGRESS'
                    ? 'Lanjutkan Misi (Autosaved)'
                    : spotlight.liveStatus === 'OPEN_ON_TIME'
                      ? `Misi Aktif Sekarang (On-Time ${spotlightWindowHours} Jam)`
                      : spotlight.liveStatus === 'OPEN_LATE'
                        ? 'Misi Terlambat — Segera Tuntaskan!'
                        : spotlight.liveStatus === 'PREPARING'
                          ? 'Soal Sedang Disiapkan Tutor'
                          : spotlight.liveStatus === 'UNSCHEDULED'
                            ? 'Menunggu Jadwal Tutor'
                            : 'Misi Berikutnya'}
                </span>
                <span className="rounded-lg bg-black/20 px-2.5 py-0.5 font-mono text-xs font-bold">
                  {spotlight.tile.missionCode}
                </span>
              </div>

              <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                Week {spotlight.tile.weekNumber} · {spotlightLabel}:{' '}
                {spotlight.tile.topicTitle}
              </h1>
              <p className="max-w-xl text-xs leading-relaxed text-white/85 sm:text-sm">
                <strong>{spotlightRole.name}:</strong> {spotlightRole.desc}
              </p>
            </div>

            {/* Right CTA & Live Countdown */}
            <div className="flex shrink-0 flex-col items-stretch gap-3 sm:items-end">
              {spotlight.liveStatus === 'OPEN_ON_TIME' && (
                <div className="rounded-2xl bg-black/20 px-4 py-2.5 text-center backdrop-blur-xs">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/75">
                    Sisa Waktu On-Time
                  </p>
                  <p className="mt-0.5 font-mono text-xl font-extrabold tracking-wider">
                    {formatCountdownHMS(
                      new Date(spotlight.tile.deadlineAtISO).getTime() - nowMs,
                      'COLON',
                    )}
                  </p>
                </div>
              )}

              {spotlight.liveStatus === 'LOCKED' && (
                <div className="rounded-2xl bg-black/20 px-4 py-2.5 text-center">
                  <p className="text-[10px] font-bold uppercase text-white/75">Terbuka Dalam</p>
                  <p className="mt-0.5 font-mono text-lg font-extrabold">
                    {formatCountdownHMS(
                      new Date(spotlight.tile.openAtISO).getTime() - nowMs,
                      'ID_SHORT',
                    )}
                  </p>
                </div>
              )}

              {spotlight.liveStatus === 'IN_PROGRESS' ? (
                <button
                  type="button"
                  onClick={() =>
                    handleStartOrResume(
                      spotlight.tile.weekNumber,
                      spotlight.tile.missionNumber,
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-extrabold text-cyan-800 shadow-md transition hover:bg-cyan-50"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Lanjutkan Misi (Soal ke-
                  {Math.min(spotlight.tile.totalQuestions, spotlight.tile.answeredCount + 1)})
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : spotlight.liveStatus === 'OPEN_ON_TIME' ||
                spotlight.liveStatus === 'OPEN_LATE' ? (
                <button
                  type="button"
                  onClick={() =>
                    handleStartOrResume(
                      spotlight.tile.weekNumber,
                      spotlight.tile.missionNumber,
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-extrabold text-slate-900 shadow-md transition hover:bg-slate-50"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {spotlight.liveStatus === 'OPEN_ON_TIME'
                    ? 'Mulai Misi Sekarang'
                    : 'Kerjakan Misi Sekarang'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setSelectedTile(spotlight.tile)}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white/20 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-white/30"
                >
                  Lihat Detail Jadwal
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* SECTION 2: Compact Progress Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <p className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            Misi Tuntas
          </p>
          <p className="mt-1 text-xl font-extrabold text-slate-900">
            {progressStats.completed}
            <span className="text-xs font-semibold text-slate-400"> / {totalMissionCount}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <p className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
            <Clock className="h-3.5 w-3.5 text-indigo-600" />
            Ketepatan Waktu
          </p>
          <p className="mt-1 text-xl font-extrabold text-indigo-700">
            {progressStats.completed > 0 ? `${progressStats.onTimeRate}%` : '—'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <p className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
            <Target className="h-3.5 w-3.5 text-cyan-600" />
            Misi Siap Dikerjakan
          </p>
          <p className="mt-1 text-xl font-extrabold text-cyan-700">
            {progressStats.openActionable}
            <span className="ml-1 text-xs font-semibold text-slate-400">misi</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <p className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            Target Kecepatan
          </p>
          <p className="mt-1 text-xl font-extrabold text-slate-900">
            {dashboard?.configSnapshot.targetSecondsPerQuestion ?? 150}
            <span className="ml-1 text-xs font-semibold text-slate-400">dtk/soal</span>
          </p>
        </div>
      </section>

      {/* SECTION 3: Mini Activity Grid Dinamis (W1–2: 6 Misi; W3–15: Harian 7 Hari) */}
      <MiniActivityGrid
        missionGrid={missionGrid}
        nowMs={nowMs}
        onSelectTile={(tile) => setSelectedTile(tile)}
        dailyModeStartWeek={dailyModeStartWeek}
        w1W2MissionsPerWeek={w1W2MissionsPerWeek}
        w3PlusMissionsPerWeek={w3PlusMissionsPerWeek}
        legacyDurationHours={legacyDurationHours}
        w3PlusDurationHours={w3PlusDurationHours}
        questionsPerMission={questionsPerMission}
      />

      {/* SECTION 4: Panel Review Level Mingguan (L1–L3) */}
      <WeeklyMasteryPanel
        weeklySummaries={weeklySummaries}
        missionGrid={missionGrid}
        dailyModeStartWeek={dailyModeStartWeek}
        w1W2MissionsPerWeek={w1W2MissionsPerWeek}
        w3PlusMissionsPerWeek={w3PlusMissionsPerWeek}
        questionsPerMission={questionsPerMission}
      />

      {/* Detail Modal saat mengklik kotak misi */}
      <MissionDetailModal
        tile={selectedTile}
        nowMs={nowMs}
        onClose={() => setSelectedTile(null)}
        onStartOrResume={handleStartOrResume}
        onOpenReview={handleOpenReview}
        dailyModeStartWeek={dailyModeStartWeek}
        legacyDurationHours={legacyDurationHours}
        w3PlusDurationHours={w3PlusDurationHours}
      />
    </div>
  );
};
