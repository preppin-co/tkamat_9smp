import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  BookOpen,
  Clock,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Save,
  ShieldAlert,
  Target,
  Timer,
} from 'lucide-react';
import { MathRenderer } from '@/components/common/MathRenderer';
import { ELEMENT_LABELS, type RppWeekTemplate } from '@/types';

interface RppReferencePanelProps {
  template: RppWeekTemplate;
  onRecordSimulationDuration: (minutes: number) => void;
}

const SIMULATION_TOTAL_SECONDS = 75 * 60; // 75 menit ketat Fase 2

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const RppReferencePanel: React.FC<RppReferencePanelProps> = ({
  template,
  onRecordSimulationDuration,
}) => {
  const isPhase1 = template.phase === 'FASE_1_KONSEP';

  // Built-in 75-minute Countdown Timer (khusus Fase 2: Minggu 8–15)
  const [remainingSeconds, setRemainingSeconds] = useState<number>(SIMULATION_TOTAL_SECONDS);
  const [running, setRunning] = useState<boolean>(false);

  // Reset timer saat berpindah minggu
  useEffect(() => {
    setRunning(false);
    setRemainingSeconds(SIMULATION_TOTAL_SECONDS);
  }, [template.weekNumber]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const elapsedMinutes = Math.max(
    1,
    Math.round((SIMULATION_TOTAL_SECONDS - remainingSeconds) / 60),
  );
  const progressPercent =
    ((SIMULATION_TOTAL_SECONDS - remainingSeconds) / SIMULATION_TOTAL_SECONDS) * 100;

  const konsepItems = template.checklistItems.filter((c) => c.category === 'KONSEP');
  const miskonsepsiItems = template.checklistItems.filter((c) => c.category === 'MISKONSEPSI');
  const debriefingItems = template.checklistItems.filter((c) => c.category === 'DEBRIEFING');

  return (
    <aside className="space-y-4 lg:sticky lg:top-32">
      {/* Main RPP Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {/* Phase Header */}
        <div
          className={`px-5 py-4 text-white ${
            isPhase1 ? 'bg-brand-navy' : 'bg-brand-amber'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
              <BookOpen className="h-3.5 w-3.5" />
              {isPhase1
                ? 'FASE 1 · PENGUATAN FONDASI (MGG 1–7)'
                : 'FASE 2 · PURE DRILLING (MGG 8–15)'}
            </span>
            <span className="rounded-lg bg-black/20 px-2.5 py-0.5 text-xs font-extrabold">
              Minggu {template.weekNumber} / 15
            </span>
          </div>

          <h2 className="mt-3 text-lg font-extrabold leading-snug">{template.title}</h2>
          {template.focusSubtitle && (
            <p className="mt-1 text-xs text-white/85">{template.focusSubtitle}</p>
          )}
        </div>

        <div className="space-y-5 p-5">
          {/* Phase 2 Bold Banner + 75-Min Countdown Timer */}
          {!isPhase1 && (
            <div className="space-y-3 rounded-xl border-2 border-amber-300 bg-amber-50 p-4">
              <div className="flex items-start gap-2.5">
                <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-brand-amber" />
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-amber-950">
                    0 MENIT MATERI KONSEP — SIMULASI BERWAKTU 75 MENIT
                  </p>
                  <p className="mt-0.5 text-[11px] text-amber-900">
                    Siswa mengerjakan 30 soal Set A tanpa interupsi, dilanjutkan debriefing taktis
                    &amp; audit PR Set B.
                  </p>
                </div>
              </div>

              {/* Built-in Countdown Timer */}
              <div className="rounded-xl border border-amber-200 bg-white p-3.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase text-slate-500">
                    <Timer className="h-4 w-4 text-brand-amber" />
                    Countdown Simulasi Set A
                  </span>
                  <span
                    className={`font-mono text-2xl font-extrabold ${
                      remainingSeconds <= 300
                        ? 'text-rose-600'
                        : remainingSeconds <= 900
                          ? 'text-amber-600'
                          : 'text-slate-900'
                    }`}
                  >
                    {formatClock(remainingSeconds)}
                  </span>
                </div>

                {/* Progress Bar + Checkpoints */}
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-brand-amber transition-all"
                    style={{ width: `${Math.min(100, progressPercent)}%` }}
                  />
                </div>
                <div className="mt-1 flex justify-between text-[10px] font-semibold text-slate-400">
                  <span>0&apos;</span>
                  <span>CP1: 25&apos;</span>
                  <span>CP2: 50&apos;</span>
                  <span>CP3: 70&apos;</span>
                  <span>75&apos;</span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRunning((r) => !r)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white ${
                      running
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : 'bg-brand-navy hover:bg-brand-navyDark'
                    }`}
                  >
                    {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {running ? 'Jeda' : remainingSeconds < SIMULATION_TOTAL_SECONDS ? 'Lanjut' : 'Mulai 75\''}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRunning(false);
                      setRemainingSeconds(SIMULATION_TOTAL_SECONDS);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                  {remainingSeconds < SIMULATION_TOTAL_SECONDS && (
                    <button
                      type="button"
                      onClick={() => onRecordSimulationDuration(elapsedMinutes)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Catat {elapsedMinutes} mnt
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Elemen & Sub-Elemen Kemendikdasmen */}
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Cakupan Elemen Kisi-Kisi Kemendikdasmen
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {template.elements.map((el) => (
                <span
                  key={el}
                  className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 border border-indigo-200"
                >
                  {ELEMENT_LABELS[el]}
                </span>
              ))}
            </div>
            <ul className="mt-2.5 list-disc space-y-1 pl-4 text-xs text-slate-600">
              {template.subElements.map((sub, i) => (
                <li key={i}>{sub}</li>
              ))}
            </ul>
          </div>

          {/* Skenario Alokasi Waktu 120 Menit */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                <Clock className="h-4 w-4 text-brand-navy" />
                Alur Sesi (120 Menit)
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                <Target className="h-3 w-3" />
                Target &ge; {template.targetAccuracyPercent}%
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-white p-2 border border-slate-200">
                <p className="text-[10px] font-semibold text-slate-500">Materi Konsep</p>
                <p
                  className={`text-sm font-extrabold ${
                    template.conceptMinutes === 0 ? 'text-brand-amber' : 'text-brand-navy'
                  }`}
                >
                  {template.conceptMinutes}&apos;
                </p>
              </div>
              <div className="rounded-lg bg-white p-2 border border-slate-200">
                <p className="text-[10px] font-semibold text-slate-500">
                  {isPhase1 ? 'Set A Interaktif' : 'Simulasi Set A'}
                </p>
                <p className="text-sm font-extrabold text-slate-900">
                  {template.setATargetMinutes}&apos;
                </p>
              </div>
              <div className="rounded-lg bg-white p-2 border border-slate-200">
                <p className="text-[10px] font-semibold text-slate-500">
                  {isPhase1 ? 'Review & PR' : 'Debrief & Audit'}
                </p>
                <p className="text-sm font-extrabold text-slate-900">
                  {120 - template.conceptMinutes - template.setATargetMinutes}&apos;
                </p>
              </div>
            </div>
          </div>

          {/* Distribusi Scaffolding Kognitif & Format TKA */}
          <div className="rounded-xl border border-slate-200 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
              <Layers className="h-4 w-4 text-indigo-600" />
              Scaffolding Soal (Set A 30 · Set B 20)
            </div>
            <div className="mt-2.5 space-y-2 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-1 rounded-lg bg-slate-50 px-2.5 py-1.5">
                <span className="font-bold text-slate-700">Set A (30):</span>
                <span className="font-mono text-slate-600">
                  L1:{template.scaffoldingSummary.setA.L1} · L2:
                  {template.scaffoldingSummary.setA.L2} · L3:
                  {template.scaffoldingSummary.setA.L3} | PG:{template.scaffoldingSummary.setA.PG}{' '}
                  MCMA:{template.scaffoldingSummary.setA.MCMA} Kat:
                  {template.scaffoldingSummary.setA.KATEGORI}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 rounded-lg bg-slate-50 px-2.5 py-1.5">
                <span className="font-bold text-slate-700">Set B (20):</span>
                <span className="font-mono text-slate-600">
                  L1:{template.scaffoldingSummary.setB.L1} · L2:
                  {template.scaffoldingSummary.setB.L2} · L3:
                  {template.scaffoldingSummary.setB.L3} | PG:{template.scaffoldingSummary.setB.PG}{' '}
                  MCMA:{template.scaffoldingSummary.setB.MCMA} Kat:
                  {template.scaffoldingSummary.setB.KATEGORI}
                </span>
              </div>
            </div>
          </div>

          {/* Fokus Materi Konsep & Antisipasi Miskonsepsi (Fase 1) atau Debriefing (Fase 2) */}
          {isPhase1 ? (
            <div className="space-y-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-brand-navy">
                  Fokus Pendalaman Konsep (25 Menit)
                </p>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                  {konsepItems.map((item, idx) => (
                    <li
                      key={item.id}
                      className="flex items-start gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5"
                    >
                      <span className="font-extrabold text-brand-navy">{idx + 1}.</span>
                      <MathRenderer text={item.text} inline />
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5">
                <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-rose-800">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Antisipasi Miskonsepsi Wajib Diluruskan
                </p>
                <ul className="mt-2 space-y-1.5 text-xs text-rose-950">
                  {miskonsepsiItems.map((item) => (
                    <li key={item.id} className="flex items-start gap-2">
                      <span className="font-bold text-rose-600">•</span>
                      <MathRenderer text={item.text} inline />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
                Fokus Debriefing Taktis Minggu {template.weekNumber}
              </p>
              <ul className="mt-2 space-y-1.5 text-xs text-amber-950">
                {debriefingItems.map((item, idx) => (
                  <li key={item.id} className="flex items-start gap-2">
                    <span className="font-extrabold text-brand-amber">{idx + 1}.</span>
                    <MathRenderer text={item.text} inline />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
