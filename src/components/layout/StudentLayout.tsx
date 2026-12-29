import React, { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useNavigate } from 'react-router-dom';
import {
  Award,
  Flame,
  LogOut,
  RefreshCw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ModeBadge } from '@/components/common/ModeBadge';
import { useStudentAuth } from '@/context/StudentAuthContext';
import type { WeeklyAdaptiveMastery } from '@/types';
import {
  isSoundEnabled,
  playCorrectChime,
  setSoundEnabled,
  unlockAudio,
} from '@/utils/soundEngine';

const MASTERY_BADGE_META: Record<
  WeeklyAdaptiveMastery,
  { short: string; badgeClass: string }
> = {
  L1_FONDASI: {
    short: 'L1 Fondasi',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  L2_APLIKASI: {
    short: 'L2 Aplikasi',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  L3_PENALARAN: {
    short: 'L3 Penalaran',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
};

export const StudentLayout: React.FC = () => {
  const navigate = useNavigate();
  const { session, dashboard, loadingDashboard, refreshDashboard, logout } = useStudentAuth();
  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());

  // Buka kunci Web Audio API pada interaksi pertama siswa di Portal Siswa
  useEffect(() => {
    const handleFirstGesture = () => {
      unlockAudio();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { once: true, passive: true });
    window.addEventListener('keydown', handleFirstGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, []);

  if (!session) {
    return <Navigate to="/" replace />;
  }

  const gamification = dashboard?.gamification ?? session.gamification;
  const currentWeek = dashboard?.currentWeekNumber ?? 1;
  const currentMastery = dashboard?.currentWeeklyMastery ?? null;
  const masteryMeta = currentMastery ? MASTERY_BADGE_META[currentMastery] : null;

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
    if (next) {
      unlockAudio();
      playCorrectChime();
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-indigo-50/40 text-slate-900">
      {/* Persistent Gamified Student HUD Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
          {/* Row 1: Identity + Quick Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link to="/student" className="flex items-center gap-3 group">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-2xl text-sm font-extrabold text-white shadow-sm transition group-hover:scale-105"
                style={{ backgroundColor: session.accentColor }}
              >
                {session.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
                    {session.name}
                  </p>
                  <span className="hidden sm:inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                    Web Master Siswa
                  </span>
                </div>
                <p className="text-[11px] font-medium text-slate-500">{session.school}</p>
              </div>
            </Link>

            <div className="flex items-center gap-2">
              <div className="hidden md:block">
                <ModeBadge />
              </div>
              <button
                type="button"
                onClick={handleToggleSound}
                aria-pressed={soundOn}
                aria-label="Efek suara"
                title={soundOn ? 'Efek Suara Aktif (klik untuk bisukan)' : 'Efek Suara Dibisukan (klik untuk aktifkan)'}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                  soundOn
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                    : 'border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200/80'
                }`}
              >
                {soundOn ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">{soundOn ? 'Suara' : 'Senyap'}</span>
              </button>
              <button
                type="button"
                onClick={() => void refreshDashboard()}
                disabled={loadingDashboard}
                title="Sinkronkan progres terbaru"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingDashboard ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sinkron</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </div>
          </div>

          {/* Row 2: Gamified HUD Badges (Streak Api + Best Streak, Total Poin, Level Adaptif Minggu Berjalan) */}
          <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
            {/* 1. Streak Api Aktif + Best Streak */}
            <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50/70 px-3 py-2 sm:px-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-xs sm:h-9 sm:w-9">
                <Flame className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800/80">
                  Streak Api
                </p>
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-sm font-extrabold text-amber-950 sm:text-base">
                    {gamification.currentStreak}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700">
                    <Trophy className="h-2.5 w-2.5" />
                    Best {gamification.bestStreak}
                  </span>
                </div>
              </div>
            </div>

            {/* 2. Total Poin */}
            <div className="flex items-center gap-2.5 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-violet-50/70 px-3 py-2 sm:px-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs sm:h-9 sm:w-9">
                <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700/80">
                  Total Poin
                </p>
                <p className="truncate text-sm font-extrabold text-indigo-950 sm:text-base">
                  {gamification.totalPoints.toLocaleString('id-ID')}{' '}
                  <span className="hidden text-[11px] font-semibold text-indigo-600 sm:inline">
                    pts
                  </span>
                </p>
              </div>
            </div>

            {/* 3. Review Level Adaptif Minggu Berjalan */}
            <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 sm:px-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-navy text-white shadow-xs sm:h-9 sm:w-9">
                <Award className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Level Week {currentWeek}
                </p>
                {masteryMeta ? (
                  <span
                    className={`mt-0.5 inline-block truncate rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold sm:text-xs ${masteryMeta.badgeClass}`}
                  >
                    {masteryMeta.short}
                  </span>
                ) : (
                  <span className="mt-0.5 inline-block truncate text-xs font-extrabold text-slate-700">
                    {currentWeek <= 7 ? 'L1 Fondasi' : 'L2 Aplikasi'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Thin Student Identity Accent Stripe */}
        <div
          className="h-1 w-full"
          style={{ backgroundColor: session.accentColor }}
        />
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
};
