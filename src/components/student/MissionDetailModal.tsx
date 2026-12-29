import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import {
  computeLiveMissionStatus,
  formatCountdownHMS,
  getMissionPedagogicalRole,
  getMissionWindowHours,
} from '@/hooks/useCountdownTimer';
import {
  ADAPTIVE_LEVEL_LABELS,
  ELEMENT_LABELS,
  type IntegrityStatus,
  type MissionNumber,
  type MissionTileSummary,
} from '@/types';
import { formatMissionDisplayLabel, isDailyModeWeek } from '@/utils/scheduleGenerator';
import { formatIndonesianDate } from '@/utils/timeFormat';

interface MissionDetailModalProps {
  tile: MissionTileSummary | null;
  nowMs: number;
  onClose: () => void;
  onStartOrResume: (weekNumber: number, missionNumber: MissionNumber) => void;
  onOpenReview: (weekNumber: number, missionNumber: MissionNumber) => void;
  dailyModeStartWeek?: number;
  legacyDurationHours?: number;
  w3PlusDurationHours?: number;
}

const INTEGRITY_META: Record<IntegrityStatus, { label: string; cls: string }> = {
  '100_FOKUS': {
    label: '100% Fokus',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  PERLU_PERHATIAN: {
    label: 'Perlu Perhatian',
    cls: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  FLAG_INTEGRITY: {
    label: 'Terindikasi Pindah Tab',
    cls: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export const MissionDetailModal: React.FC<MissionDetailModalProps> = ({
  tile,
  nowMs,
  onClose,
  onStartOrResume,
  onOpenReview,
  dailyModeStartWeek = 3,
  legacyDurationHours = 24,
  w3PlusDurationHours = 24,
}) => {
  if (!tile) return null;

  const liveStatus = computeLiveMissionStatus(tile, nowMs);
  const openMs = tile.openAtISO ? new Date(tile.openAtISO).getTime() : NaN;
  const deadlineMs = tile.deadlineAtISO ? new Date(tile.deadlineAtISO).getTime() : NaN;
  const hasValidSchedule = Number.isFinite(openMs) && Number.isFinite(deadlineMs);
  const isDaily = isDailyModeWeek(tile.weekNumber, dailyModeStartWeek);
  const windowHours = getMissionWindowHours(
    tile.openAtISO,
    tile.deadlineAtISO,
    isDaily ? w3PlusDurationHours : legacyDurationHours,
  );
  const displayLabel = formatMissionDisplayLabel(
    tile.weekNumber,
    tile.missionNumber,
    dailyModeStartWeek,
  );
  const role = getMissionPedagogicalRole(
    tile.weekNumber,
    tile.missionNumber,
    dailyModeStartWeek,
  );

  const isCompleted =
    liveStatus === 'COMPLETED_ON_TIME' || liveStatus === 'COMPLETED_LATE';
  const isInProgress = liveStatus === 'IN_PROGRESS';
  const isLocked = liveStatus === 'LOCKED';
  const isUnscheduled = liveStatus === 'UNSCHEDULED';
  const isPreparing = liveStatus === 'PREPARING';
  const isOpenOnTime = liveStatus === 'OPEN_ON_TIME';
  const isOpenLate = liveStatus === 'OPEN_LATE';

  const nextQuestionNum = Math.min(tile.totalQuestions, tile.answeredCount + 1);
  const integrityInfo = tile.integrityStatus
    ? INTEGRITY_META[tile.integrityStatus]
    : INTEGRITY_META['100_FOKUS'];

  const headerTone =
    liveStatus === 'COMPLETED_ON_TIME'
      ? 'bg-emerald-600'
      : liveStatus === 'COMPLETED_LATE'
        ? 'bg-amber-600'
        : liveStatus === 'IN_PROGRESS'
          ? 'bg-cyan-600'
          : liveStatus === 'OPEN_ON_TIME'
            ? 'bg-indigo-600'
            : liveStatus === 'OPEN_LATE'
              ? 'bg-rose-600'
              : liveStatus === 'PREPARING'
                ? 'bg-amber-600'
                : liveStatus === 'UNSCHEDULED'
                  ? 'bg-slate-700'
                  : 'bg-slate-600';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Colored Header */}
        <div className={`px-6 py-5 text-white ${headerTone}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-white/20 px-2.5 py-0.5 font-mono text-xs font-extrabold">
                  {tile.missionCode}
                </span>
                <span className="rounded-lg bg-black/15 px-2.5 py-0.5 text-[11px] font-bold">
                  {ELEMENT_LABELS[tile.element]}
                </span>
                <span className="rounded-lg bg-black/15 px-2.5 py-0.5 text-[11px] font-bold">
                  {tile.totalQuestions} Soal Adaptif
                </span>
              </div>
              <h2 className="mt-2.5 text-lg font-extrabold leading-snug">
                Week {tile.weekNumber} · {displayLabel} — {role.name}
              </h2>
              <p className="mt-0.5 text-xs text-white/90">{tile.topicTitle}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup detail misi"
              className="rounded-xl p-1.5 text-white/85 transition hover:bg-white/15 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-4 p-6">
          <p className="text-xs leading-relaxed text-slate-600">{role.desc}</p>

          {/* Jendela Misi Dinamis (36 Jam W1-2 / 24 Jam W3+, atau sesuai override tutor) */}
          {hasValidSchedule && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div className="flex items-center gap-1.5 font-extrabold text-slate-800">
                <CalendarClock className="h-4 w-4 text-indigo-600" />
                Jendela {isDaily ? 'PR Harian' : 'Misi'} {windowHours} Jam
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Waktu Buka</p>
                  <p className="mt-0.5 font-bold text-slate-800">
                    {formatIndonesianDate(tile.openAtISO, 'EEE, d MMM · HH:mm')} WIB
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    Batas On-Time (+{windowHours} Jam)
                  </p>
                  <p className="mt-0.5 font-bold text-slate-800">
                    {formatIndonesianDate(tile.deadlineAtISO, 'EEE, d MMM · HH:mm')} WIB
                  </p>
                </div>
              </div>

              {/* Live Countdown inside modal */}
              {isOpenOnTime && (
                <div className="mt-2.5 flex items-center justify-between rounded-xl bg-indigo-600 px-3.5 py-2 text-white">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                    <Clock className="h-3.5 w-3.5" />
                    Sisa Waktu On-Time
                  </span>
                  <span className="font-mono text-sm font-extrabold tracking-wider">
                    {formatCountdownHMS(deadlineMs - nowMs, 'COLON')}
                  </span>
                </div>
              )}

              {isLocked && (
                <div className="mt-2.5 flex items-center justify-between rounded-xl bg-slate-200 px-3.5 py-2 text-slate-700">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                    <Lock className="h-3.5 w-3.5" />
                    Terbuka Dalam
                  </span>
                  <span className="font-mono text-xs font-extrabold">
                    {formatCountdownHMS(openMs - nowMs, 'ID_SHORT')}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Pesan Edukasi: Jadwal Belum Diatur Tutor */}
          {isUnscheduled && (
            <div className="space-y-2.5 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs text-slate-700">
              <div className="flex items-start gap-2.5">
                <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
                <div>
                  <p className="font-extrabold text-indigo-950">
                    Misi Ini Belum Dijadwalkan oleh Tutormu
                  </p>
                  <p className="mt-1 leading-relaxed text-slate-700">
                    Setiap misi TKA dibuka bertahap sesuai progres belajarmu agar pemahaman
                    materi terbangun runtut dari konsep dasar hingga penalaran. Tenang, misi ini
                    belum dihitung terlambat!
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-indigo-100 bg-white/90 p-3">
                <p className="font-extrabold text-indigo-900">
                  Tips belajar sambil menunggu jadwal dibuka:
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-slate-600">
                  <li>
                    Buka kembali <strong>Review Pembahasan</strong> pada misi yang sudah tuntas
                    untuk memperkuat pemahaman konsep sebelumnya.
                  </li>
                  <li>
                    Tinjau kembali soal yang sempat salah atau melewati target waktu 150 detik.
                  </li>
                  <li>
                    Kabari tutormu bila sesi tatap muka topik <strong>{tile.topicTitle}</strong>{' '}
                    sudah berlangsung agar jadwalnya segera diaktifkan.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* Pesan Edukasi: Jadwal Terbuka tapi Bank Soal Minggu Belum Diisi Tutor */}
          {isPreparing && (
            <div className="space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950">
              <div className="flex items-start gap-2.5">
                <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="font-extrabold text-amber-950">
                    Soal Materi Week {tile.weekNumber} Sedang Disiapkan Tutor
                  </p>
                  <p className="mt-1 leading-relaxed text-amber-900">
                    Paket soal adaptif khusus topik <strong>{tile.topicTitle}</strong> sedang
                    disusun oleh tutormu. Agar latihanmu tetap akurat sesuai materi minggu ini,
                    sistem tidak menampilkan soal dari minggu lain.
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-amber-200/80 bg-white/90 p-3 text-[11px] leading-relaxed text-slate-700">
                Manfaatkan waktu ini untuk merangkum konsep inti <strong>{tile.topicTitle}</strong>{' '}
                atau mengulang pembahasan misi sebelumnya, lalu konfirmasi ke tutormu agar bank
                soal segera diaktifkan.
              </div>
            </div>
          )}

          {/* Status-Specific Blocks */}
          {isInProgress && (
            <div className="rounded-2xl border border-cyan-200 bg-cyan-50 p-4">
              <div className="flex items-center justify-between text-xs font-extrabold text-cyan-950">
                <span>Progres Tersimpan Otomatis (Autosave)</span>
                <span>
                  {tile.answeredCount}/{tile.totalQuestions} Soal Terjawab
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-cyan-200/70">
                <div
                  className="h-full rounded-full bg-cyan-600"
                  style={{ width: `${(tile.answeredCount / tile.totalQuestions) * 100}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-cyan-900">
                Kamu akan langsung melanjutkan tepat dari <strong>Soal ke-{nextQuestionNum}</strong>{' '}
                tanpa mengulang soal yang sudah terkunci.
              </p>
            </div>
          )}

          {isOpenOnTime && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs text-indigo-950">
              <Flame className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <p>
                <strong>Bonus On-Time Aktif:</strong> Selesaikan sebelum batas {windowHours} jam
                untuk mendapatkan <strong>+100 Poin Dasar</strong>, +20 poin/benar, bonus 5/5
                (+50), dan <strong>Streak Api +1</strong>!
              </p>
            </div>
          )}

          {isOpenLate && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <p>
                <strong>Melewati Batas {windowHours} Jam (Terlambat):</strong> Misi tetap terbuka
                agar kamu tidak tertinggal materi &amp; pembahasan LaTeX. Segera kerjakan sekarang!
              </p>
            </div>
          )}

          {isCompleted && (
            <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Skor Akhir</p>
                  <p className="mt-0.5 flex items-center justify-center gap-1 text-base font-extrabold text-emerald-700">
                    {(tile.scorePercent ?? 0) >= 80 && (
                      <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                    )}
                    {tile.scorePercent ?? 0}%
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {tile.correctCount ?? 0}/{tile.totalQuestions} Benar
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Poin</p>
                  <p className="mt-0.5 flex items-center justify-center gap-1 text-base font-extrabold text-indigo-700">
                    <Sparkles className="h-3.5 w-3.5" />+{tile.pointsEarned ?? 0}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {liveStatus === 'COMPLETED_ON_TIME' ? 'Tepat Waktu' : 'Terlambat'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Level Akhir</p>
                  <p className="mt-0.5 flex items-center justify-center gap-1 text-base font-extrabold text-slate-900">
                    <Award className="h-3.5 w-3.5 text-brand-navy" />
                    {tile.endAdaptiveLevel ?? 'L1'}
                  </p>
                  <p className="truncate text-[10px] text-slate-500">
                    {tile.endAdaptiveLevel
                      ? ADAPTIVE_LEVEL_LABELS[tile.endAdaptiveLevel].split(' ')[2]?.replace(/[()]/g, '') ?? ''
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Integritas Proctoring:
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${integrityInfo.cls}`}
                >
                  {integrityInfo.label} ({tile.violationCount ?? 0} pelanggaran)
                </span>
              </div>
            </div>
          )}

          {/* Action CTA */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Tutup
            </button>

            {isUnscheduled && (
              <button
                type="button"
                disabled
                className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl bg-slate-200 px-5 py-2.5 text-xs font-bold text-slate-500"
              >
                <CalendarClock className="h-4 w-4" />
                Menunggu Jadwal Tutor
              </button>
            )}

            {isPreparing && (
              <button
                type="button"
                disabled
                className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl bg-amber-100 px-5 py-2.5 text-xs font-bold text-amber-800"
              >
                <BookOpen className="h-4 w-4" />
                Soal Sedang Disiapkan
              </button>
            )}

            {isLocked && (
              <button
                type="button"
                disabled
                className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl bg-slate-200 px-5 py-2.5 text-xs font-bold text-slate-500"
              >
                <Lock className="h-4 w-4" />
                Belum Terbuka
              </button>
            )}

            {isInProgress && (
              <button
                type="button"
                onClick={() => onStartOrResume(tile.weekNumber, tile.missionNumber)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-cyan-700"
              >
                <Play className="h-4 w-4" />
                Lanjutkan Misi (Soal ke-{nextQuestionNum})
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            {(isOpenOnTime || isOpenLate) && (
              <button
                type="button"
                onClick={() => onStartOrResume(tile.weekNumber, tile.missionNumber)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition ${
                  isOpenOnTime
                    ? 'bg-indigo-600 hover:bg-indigo-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                <Play className="h-4 w-4" />
                {isOpenOnTime ? 'Mulai Misi Sekarang' : 'Kerjakan Misi (Terlambat)'}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            {isCompleted && (
              <button
                type="button"
                onClick={() => onOpenReview(tile.weekNumber, tile.missionNumber)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <BookOpen className="h-4 w-4" />
                Review Pembahasan (Read-Only)
                <CheckCircle2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
