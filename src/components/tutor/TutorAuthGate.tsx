import React, { createContext, useCallback, useContext, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ModeBadge } from '@/components/common/ModeBadge';
import { useTutor } from '@/context/TutorContext';
import { gasApi } from '@/services/gasApi';

const TUTOR_SESSION_KEY = 'tka_tutor_session_v1';

interface StoredTutorSession {
  sessionToken: string;
  authenticatedAtISO: string;
}

interface TutorAuthContextValue {
  isAuthenticated: boolean;
  syncingSheets: boolean;
  lastSyncedAtISO: string | null;
  lockTutor: () => void;
  syncStudentsFromSheets: () => Promise<boolean>;
}

const TutorAuthContext = createContext<TutorAuthContextValue | null>(null);

function loadStoredTutorSession(): StoredTutorSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(TUTOR_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredTutorSession;
    return parsed?.sessionToken ? parsed : null;
  } catch {
    return null;
  }
}

function saveStoredTutorSession(session: StoredTutorSession | null): void {
  if (typeof window === 'undefined') return;
  if (!session) {
    window.sessionStorage.removeItem(TUTOR_SESSION_KEY);
  } else {
    window.sessionStorage.setItem(TUTOR_SESSION_KEY, JSON.stringify(session));
  }
}

export const TutorAuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { syncStudentsFromSheet } = useTutor();
  const runtime = gasApi.getRuntimeConfig();
  const isMockMode = runtime.useMockGas;

  const [tutorSession, setTutorSession] = useState<StoredTutorSession | null>(() =>
    loadStoredTutorSession(),
  );
  // Simpan PIN di memori tab aktif saja agar tombol "Sinkron Sheets" dapat menarik ulang nama siswa dari 2_Students
  const [inMemoryPin, setInMemoryPin] = useState<string>('');
  const [pinInput, setPinInput] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [syncingSheets, setSyncingSheets] = useState<boolean>(false);
  const [lastSyncedAtISO, setLastSyncedAtISO] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const lockTutor = useCallback(() => {
    saveStoredTutorSession(null);
    setTutorSession(null);
    setInMemoryPin('');
    setPinInput('');
    setErrorMsg(null);
  }, []);

  const verifyAndUnlock = useCallback(
    async (pinToCheck: string): Promise<boolean> => {
      const cleaned = pinToCheck.trim();
      if (!cleaned) return false;
      setSubmitting(true);
      setErrorMsg(null);

      const res = await gasApi.loginTutor({ tutorPin: cleaned });
      setSubmitting(false);

      if (!res.ok || !res.data?.authenticated) {
        if (res.error === 'INVALID_TUTOR_PIN') {
          setErrorMsg(
            'PIN Tutor tidak cocok. Periksa baris TUTOR_PIN pada Tab 1_Config_Rules di Google Sheets (lalu klik Refresh Cache jika baru diubah).',
          );
        } else if (res.error === 'UNKNOWN_ACTION') {
          setErrorMsg(
            'Endpoint loginTutor belum aktif di Apps Script. Salin ulang Code.gs terbaru lalu klik Deploy → Manage deployments → Edit → New version.',
          );
        } else if (res.error === 'NETWORK_ERROR') {
          setErrorMsg('Koneksi ke Google Apps Script gagal. Periksa internet lalu coba lagi.');
        } else {
          setErrorMsg(`Gagal memverifikasi PIN Tutor (${res.error ?? 'Error tidak diketahui'}).`);
        }
        return false;
      }

      syncStudentsFromSheet(res.data.students);
      const nextSession: StoredTutorSession = {
        sessionToken: res.data.sessionToken,
        authenticatedAtISO: res.serverNowISO,
      };
      saveStoredTutorSession(nextSession);
      setTutorSession(nextSession);
      setInMemoryPin(cleaned);
      setLastSyncedAtISO(res.serverNowISO);
      setPinInput('');
      return true;
    },
    [syncStudentsFromSheet],
  );

  const syncStudentsFromSheets = useCallback(async (): Promise<boolean> => {
    if (!inMemoryPin) {
      // Jika tab habis di-reload, kunci agar tutor memasukkan PIN untuk verifikasi ulang server
      lockTutor();
      return false;
    }
    setSyncingSheets(true);
    const res = await gasApi.loginTutor({ tutorPin: inMemoryPin });
    setSyncingSheets(false);
    if (res.ok && res.data?.authenticated) {
      syncStudentsFromSheet(res.data.students);
      setLastSyncedAtISO(res.serverNowISO);
      return true;
    }
    return false;
  }, [inMemoryPin, lockTutor, syncStudentsFromSheet]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void verifyAndUnlock(pinInput);
  };

  if (!tutorSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-brand-navy to-slate-900 px-4 py-8 text-slate-900">
        <div className="w-full max-w-md">
          <div className="mb-4 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-xs">
              <Lock className="h-3.5 w-3.5 text-amber-300" />
              Portal Privat Tutor
            </span>
            <ModeBadge />
          </div>

          <div className="overflow-hidden rounded-3xl border border-white/15 bg-white shadow-2xl">
            <div className="bg-brand-navy px-6 py-6 text-white sm:px-8">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-amber-300">
                  <GraduationCap className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    Area Terkunci
                  </p>
                  <h1 className="text-xl font-extrabold tracking-tight">
                    Masuk Portal Tutor
                  </h1>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-200">
                Masukkan <strong>PIN / Sandi Tutor</strong> (diatur pada baris{' '}
                <code className="rounded bg-white/15 px-1 py-0.5 font-mono text-[11px]">
                  TUTOR_PIN
                </code>{' '}
                di Tab <code className="font-mono text-[11px]">1_Config_Rules</code> Google Sheets)
                untuk membuka Tracker RPP, Absensi, &amp; Laporan Orang Tua.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-6 sm:p-8">
              <div>
                <label
                  htmlFor="tutor-pin-input"
                  className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500"
                >
                  <KeyRound className="h-3.5 w-3.5 text-brand-navy" />
                  PIN / Sandi Tutor
                </label>
                <div className="relative mt-2">
                  <input
                    id="tutor-pin-input"
                    type={showPin ? 'text' : 'password'}
                    autoFocus
                    autoComplete="current-password"
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="Masukkan PIN Tutor..."
                    className="w-full rounded-2xl border-2 border-slate-300 bg-slate-50 py-3.5 pl-4 pr-11 font-mono text-base font-bold text-slate-900 transition focus:border-brand-navy focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
                  >
                    {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={!pinInput.trim() || submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-navy px-5 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-brand-navyDark disabled:cursor-not-allowed disabled:opacity-45"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Memverifikasi &amp; Sinkronisasi Sheets...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    Buka Portal Tutor
                  </>
                )}
              </button>

              {isMockMode && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-950">
                  <p className="flex items-center gap-1.5 font-extrabold text-amber-900">
                    <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                    Mode Lokal (MOCK_MODE)
                  </p>
                  <p className="mt-1 text-[11px]">
                    PIN Demo Tutor bawaan:{' '}
                    <button
                      type="button"
                      onClick={() => setPinInput('DEMO-TUTOR-PIN')}
                      className="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-brand-navy underline"
                    >
                      DEMO-TUTOR-PIN
                    </button>
                  </p>
                </div>
              )}
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <TutorAuthContext.Provider
      value={{
        isAuthenticated: true,
        syncingSheets,
        lastSyncedAtISO,
        lockTutor,
        syncStudentsFromSheets,
      }}
    >
      {children}
    </TutorAuthContext.Provider>
  );
};

export function useTutorAuth(): TutorAuthContextValue {
  const ctx = useContext(TutorAuthContext);
  if (!ctx) {
    throw new Error('useTutorAuth harus dipanggil di dalam <TutorAuthGate>');
  }
  return ctx;
}
