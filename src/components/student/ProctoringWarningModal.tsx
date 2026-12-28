import React from 'react';
import { AlertOctagon, AlertTriangle, Flame, ShieldAlert, Sparkles } from 'lucide-react';
import type { LogProctoringEventResponse, ProctoringEventType } from '@/types';

export interface ActiveProctoringAlert {
  response: LogProctoringEventResponse;
  eventType: ProctoringEventType;
  awayDurationSeconds: number;
}

interface ProctoringWarningModalProps {
  alert: ActiveProctoringAlert | null;
  onAcknowledge: () => void;
}

export const ProctoringWarningModal: React.FC<ProctoringWarningModalProps> = ({
  alert,
  onAcknowledge,
}) => {
  if (!alert || alert.response.warningLevel === 'SOFT') return null;

  const { response, eventType, awayDurationSeconds } = alert;
  const level = response.warningLevel;

  const isYellow = level === 'YELLOW_WARNING';
  const isRed = level === 'RED_PENALTY';

  const eventLabel =
    eventType === 'TAB_SWITCH'
      ? 'berpindah tab / meminimalkan browser'
      : eventType === 'WINDOW_BLUR'
        ? 'berpindah ke jendela atau aplikasi lain'
        : 'mencoba menyalin konten soal';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div
        className={`w-full max-w-lg overflow-hidden rounded-3xl border-2 bg-white shadow-2xl ${
          isYellow
            ? 'border-amber-400'
            : isRed
              ? 'border-rose-500'
              : 'border-red-700'
        }`}
      >
        {/* Escalation Header */}
        <div
          className={`px-6 py-5 text-white ${
            isYellow
              ? 'bg-amber-500'
              : isRed
                ? 'bg-rose-600'
                : 'bg-red-800'
          }`}
        >
          <div className="flex items-center gap-3">
            {isYellow ? (
              <AlertTriangle className="h-8 w-8 shrink-0" />
            ) : isRed ? (
              <ShieldAlert className="h-8 w-8 shrink-0" />
            ) : (
              <AlertOctagon className="h-8 w-8 shrink-0" />
            )}
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-white/90">
                {isYellow
                  ? `Peringatan Proctoring (${response.violationCount}/3)`
                  : isRed
                    ? `Penalti Proctoring Aktif (${response.violationCount}/3)`
                    : `Pelanggaran Kritis (${response.violationCount}x) · FLAG_INTEGRITY`}
              </p>
              <h2 className="mt-0.5 text-lg font-extrabold leading-tight">
                {isYellow
                  ? 'Kamu Terdeteksi Meninggalkan Halaman Misi!'
                  : isRed
                    ? 'Poin & Streak Dikurangi Secara Otomatis!'
                    : 'Sesi Ditandai FLAG_INTEGRITY untuk Tutor & Orang Tua'}
              </h2>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-4 p-6">
          <p className="text-sm leading-relaxed text-slate-700">
            Sistem mendeteksi kamu <strong>{eventLabel}</strong> selama{' '}
            <strong>{awayDurationSeconds} detik</strong> saat soal aktif sedang berjalan.
            {isYellow
              ? ' Ini adalah peringatan pertama (belum ada pengurangan poin/streak). Tetap berada di tab ini! Pelanggaran berikutnya akan memotong Poin dan Streak secara langsung.'
              : isRed
                ? ' Sesuai aturan misi, pelanggaran ke-2 langsung mengurangi poin dan streak aktifmu di server.'
                : ' Karena pelanggaran terjadi 3 kali atau lebih, misi ini diberi penanda khusus FLAG_INTEGRITY pada Dashboard Tutor dan Laporan Orang Tua.'}
          </p>

          {/* Real-time Penalty Summary */}
          {(response.pointsDeducted > 0 || response.streakDeducted > 0) && (
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-rose-600" />
                <div>
                  <p className="text-[10px] font-bold uppercase text-rose-700">Potongan Poin</p>
                  <p className="text-sm font-extrabold text-rose-950">
                    -{response.pointsDeducted} pts (Sisa {response.updatedTotalPoints})
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-amber-600" />
                <div>
                  <p className="text-[10px] font-bold uppercase text-rose-700">Potongan Streak</p>
                  <p className="text-sm font-extrabold text-rose-950">
                    -{response.streakDeducted} (Streak: {response.updatedStreak})
                  </p>
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onAcknowledge}
            className={`w-full rounded-2xl px-5 py-3 text-sm font-extrabold text-white shadow-sm transition ${
              isYellow
                ? 'bg-amber-600 hover:bg-amber-700'
                : isRed
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-red-800 hover:bg-red-900'
            }`}
          >
            Saya Mengerti &amp; Kembali Fokus Mengerjakan
          </button>
        </div>
      </div>
    </div>
  );
};
