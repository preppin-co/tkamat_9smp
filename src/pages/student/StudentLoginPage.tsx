import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Delete,
  Flame,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { ModeBadge } from '@/components/common/ModeBadge';
import { useStudentAuth } from '@/context/StudentAuthContext';
import { gasApi } from '@/services/gasApi';
import { loadMockSheetsDb } from '@/services/mockSheetsDb';

interface LoginProfileOption {
  studentId: string;
  name: string;
  school: string;
  accentColor: string;
  demoPin?: string;
}

export const StudentLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { session, login } = useStudentAuth();
  const runtime = gasApi.getRuntimeConfig();
  const isMockMode = runtime.useMockGas;

  const profileOptions = useMemo<LoginProfileOption[]>(() => {
    if (isMockMode) {
      const db = loadMockSheetsDb();
      return db['2_Students']
        .filter((s) => s.active)
        .map((s) => ({
          studentId: s.studentId,
          name: s.name,
          school: s.school,
          accentColor: s.accentColor,
          demoPin: s.pinCode,
        }));
    }
    return [
      {
        studentId: 'student-1',
        name: 'Siswa 1',
        school: 'Program TKA SMP 15 Minggu',
        accentColor: '#4F46E5',
      },
      {
        studentId: 'student-2',
        name: 'Siswa 2',
        school: 'Program TKA SMP 15 Minggu',
        accentColor: '#0D9488',
      },
    ];
  }, [isMockMode]);

  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    profileOptions[0]?.studentId ?? 'student-1',
  );
  const [pinDigits, setPinDigits] = useState<string[]>(['', '', '', '']);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (session?.studentId) {
      navigate('/student', { replace: true });
    }
  }, [session, navigate]);

  const selectedProfile =
    profileOptions.find((p) => p.studentId === selectedStudentId) ?? profileOptions[0];

  const pinValue = pinDigits.join('');

  const submitPin = async (pinToVerify: string) => {
    if (pinToVerify.length < 4 || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    const res = await login(selectedStudentId, pinToVerify);
    setSubmitting(false);

    if (res.ok) {
      navigate('/student', { replace: true });
      return;
    }

    if (res.error === 'INVALID_PIN') {
      setErrorMsg('PIN 4 digit tidak cocok. Periksa kembali atau tanyakan PIN ke tutormu.');
    } else if (res.error === 'GAS_URL_NOT_CONFIGURED') {
      setErrorMsg('URL Google Apps Script belum dikonfigurasi pada file .env.');
    } else if (res.error === 'NETWORK_ERROR') {
      setErrorMsg('Koneksi ke server gagal. Periksa internetmu lalu coba lagi.');
    } else {
      setErrorMsg(`Gagal masuk (${res.error ?? 'Error tidak diketahui'}).`);
    }
    setPinDigits(['', '', '', '']);
    inputRefs.current[0]?.focus();
  };

  const handleDigitInput = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...pinDigits];
      next[index] = '';
      setPinDigits(next);
      return;
    }

    // Dukung paste 4 digit sekaligus
    if (cleaned.length >= 4) {
      const four = cleaned.slice(0, 4).split('');
      setPinDigits(four);
      setErrorMsg(null);
      void submitPin(four.join(''));
      return;
    }

    const next = [...pinDigits];
    next[index] = cleaned[cleaned.length - 1];
    setPinDigits(next);
    setErrorMsg(null);

    if (index < 3) {
      inputRefs.current[index + 1]?.focus();
    } else {
      const full = next.join('');
      if (full.length === 4) {
        void submitPin(full);
      }
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !pinDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'Enter' && pinValue.length === 4) {
      void submitPin(pinValue);
    }
  };

  const handleKeypadPress = (digit: string) => {
    const emptyIdx = pinDigits.findIndex((d) => d === '');
    if (emptyIdx === -1) return;
    const next = [...pinDigits];
    next[emptyIdx] = digit;
    setPinDigits(next);
    setErrorMsg(null);

    if (emptyIdx === 3) {
      void submitPin(next.join(''));
    } else {
      inputRefs.current[emptyIdx + 1]?.focus();
    }
  };

  const handleKeypadBackspace = () => {
    let lastFilled = -1;
    for (let i = 3; i >= 0; i -= 1) {
      if (pinDigits[i] !== '') {
        lastFilled = i;
        break;
      }
    }
    if (lastFilled === -1) return;
    const next = [...pinDigits];
    next[lastFilled] = '';
    setPinDigits(next);
    inputRefs.current[lastFilled]?.focus();
  };

  const handleKeypadClear = () => {
    setPinDigits(['', '', '', '']);
    setErrorMsg(null);
    inputRefs.current[0]?.focus();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-cyan-50 px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Pilih Portal
          </Link>
          <ModeBadge />
        </div>

        {/* Main Card */}
        <div className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-indigo-950/5">
          {/* Colorful Student-Friendly Hero Header */}
          <div className="bg-gradient-to-r from-brand-navy via-indigo-600 to-teal-600 px-6 py-6 text-white sm:px-8">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold backdrop-blur-xs">
              <Flame className="h-3.5 w-3.5 text-amber-300" />
              WEB MASTER MISI TKA MATEMATIKA SMP
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight">
              Siap Tuntaskan Misi Hari Ini?
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-indigo-100 sm:text-sm">
              Pilih namamu di bawah lalu masukkan PIN 4 digit untuk membuka 60 Misi Adaptif &amp;
              menjaga Streak Apimu tetap menyala!
            </p>
          </div>

          <div className="space-y-6 p-6 sm:p-8">
            {/* Step 1: Pilih Kartu Profil Siswa */}
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                1. Pilih Profil Kamu
              </p>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                {profileOptions.map((profile) => {
                  const isSelected = profile.studentId === selectedStudentId;
                  return (
                    <button
                      key={profile.studentId}
                      type="button"
                      onClick={() => {
                        setSelectedStudentId(profile.studentId);
                        setPinDigits(['', '', '', '']);
                        setErrorMsg(null);
                        setTimeout(() => inputRefs.current[0]?.focus(), 30);
                      }}
                      style={
                        isSelected
                          ? {
                              borderColor: profile.accentColor,
                              boxShadow: `0 0 0 3px ${profile.accentColor}22`,
                            }
                          : undefined
                      }
                      className={`relative flex items-center gap-3.5 rounded-2xl border-2 p-3.5 text-left transition ${
                        isSelected
                          ? 'bg-slate-50/70'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                      }`}
                    >
                      <div
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-base font-extrabold text-white shadow-sm"
                        style={{ backgroundColor: profile.accentColor }}
                      >
                        {profile.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-slate-900">
                          {profile.name}
                        </p>
                        <p className="truncate text-xs text-slate-500">{profile.school}</p>
                      </div>
                      {isSelected && (
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
                          style={{ backgroundColor: profile.accentColor }}
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Masukkan PIN 4 Digit */}
            <div>
              <div className="flex items-center justify-between">
                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                  2. Masukkan PIN 4 Digit —{' '}
                  <span style={{ color: selectedProfile?.accentColor }}>
                    {selectedProfile?.name}
                  </span>
                </p>
              </div>

              {/* 4 Digit Input Boxes */}
              <div className="mt-3 flex justify-center gap-3">
                {pinDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    aria-label={`Digit PIN ke-${idx + 1}`}
                    value={digit}
                    onChange={(e) => handleDigitInput(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    style={
                      digit && selectedProfile
                        ? { borderColor: selectedProfile.accentColor }
                        : undefined
                    }
                    className="h-14 w-14 rounded-2xl border-2 border-slate-300 bg-slate-50 text-center font-mono text-2xl font-extrabold text-slate-900 transition focus:border-indigo-500 focus:bg-white focus:outline-none sm:h-16 sm:w-16"
                  />
                ))}
              </div>

              {/* Error Banner */}
              {errorMsg && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Touch-Friendly Numeric Keypad */}
              <div className="mx-auto mt-4 grid max-w-[260px] grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleKeypadPress(n)}
                    className="flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-base font-extrabold text-slate-800 transition hover:bg-indigo-50 hover:border-indigo-200 active:scale-95 disabled:opacity-50"
                  >
                    {n}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleKeypadClear}
                  className="flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-500 transition hover:bg-slate-100 active:scale-95"
                >
                  Hapus
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleKeypadPress('0')}
                  className="flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-base font-extrabold text-slate-800 transition hover:bg-indigo-50 hover:border-indigo-200 active:scale-95 disabled:opacity-50"
                >
                  0
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleKeypadBackspace}
                  aria-label="Hapus satu digit"
                  className="flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 active:scale-95"
                >
                  <Delete className="h-4 w-4" />
                </button>
              </div>

              {/* Submit Button */}
              <button
                type="button"
                disabled={pinValue.length < 4 || submitting}
                onClick={() => void submitPin(pinValue)}
                style={
                  selectedProfile ? { backgroundColor: selectedProfile.accentColor } : undefined
                }
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Memverifikasi PIN...
                  </>
                ) : (
                  <>
                    Masuk ke Dashboard Misi
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>

            {/* Demo PIN Notice — HANYA TAMPIL SAAT VITE_USE_MOCK_GAS=true */}
            {isMockMode && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950">
                <p className="flex items-center gap-1.5 font-extrabold text-amber-900">
                  <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                  Catatan PIN Demo (Khusus MOCK_MODE Lokal)
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {profileOptions.map((p) => (
                    <button
                      key={`demo-${p.studentId}`}
                      type="button"
                      onClick={() => {
                        setSelectedStudentId(p.studentId);
                        const digits = (p.demoPin ?? '1111').slice(0, 4).split('');
                        setPinDigits([
                          digits[0] ?? '',
                          digits[1] ?? '',
                          digits[2] ?? '',
                          digits[3] ?? '',
                        ]);
                        setErrorMsg(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-800 transition hover:bg-amber-100/70"
                      title="Klik untuk mengisi PIN demo"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: p.accentColor }}
                      />
                      {p.name}: <code className="font-mono text-indigo-700">{p.demoPin}</code>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Anti-Cheat Reassurance Footer */}
            <div className="flex items-center justify-center gap-2 text-[11px] font-medium text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>Progres misi tersimpan otomatis &amp; aman lintas perangkat</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
