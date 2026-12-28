import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, PlayCircle } from 'lucide-react';
import { getRppWeekTemplate } from '@/data/rppSeed';

interface StudentMissionPlaceholderPageProps {
  mode: 'ARENA' | 'REVIEW';
}

export const StudentMissionPlaceholderPage: React.FC<StudentMissionPlaceholderPageProps> = ({
  mode,
}) => {
  const { weekNumber, missionNumber } = useParams();
  const wk = Number(weekNumber) || 1;
  const m = Number(missionNumber) || 1;
  const rpp = getRppWeekTemplate(wk);
  const code = `W${String(wk).padStart(2, '0')}-M${m}`;

  return (
    <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
      <div className="flex items-start gap-4">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white ${
            mode === 'ARENA' ? 'bg-indigo-600' : 'bg-emerald-600'
          }`}
        >
          {mode === 'ARENA' ? (
            <PlayCircle className="h-6 w-6" />
          ) : (
            <BookOpen className="h-6 w-6" />
          )}
        </div>
        <div>
          <span className="rounded-full bg-indigo-50 px-3 py-0.5 font-mono text-[11px] font-extrabold text-indigo-700 border border-indigo-200">
            {code} · {mode === 'ARENA' ? 'MISSION ARENA' : 'READ-ONLY REVIEW'}
          </span>
          <h1 className="mt-2 text-xl font-extrabold text-slate-900">
            Minggu {wk} · Misi {m} — {rpp.title}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
            {mode === 'ARENA'
              ? 'Halaman Mission Arena (Timer Server-Synced, Adaptif L1–L3, Pembahasan KaTeX Instan, Autosave Anti-Replay, & Proctoring Tab-Switch Guard) akan dibangun pada Bagian 2 Portal Siswa.'
              : 'Halaman Review Pembahasan Read-Only untuk melihat ulang 5 soal, jawabanmu, kunci resmi, dan pembahasan LaTeX akan dibangun pada Bagian 2 Portal Siswa.'}
          </p>
        </div>
      </div>

      <div className="mt-6 border-t border-slate-100 pt-5">
        <Link
          to="/student"
          className="inline-flex items-center gap-2 rounded-xl bg-brand-navy px-4 py-2.5 text-xs font-bold text-white transition hover:bg-brand-navyDark"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Student Dashboard
        </Link>
      </div>
    </div>
  );
};
