import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Construction } from 'lucide-react';
import { ModeBadge } from '@/components/common/ModeBadge';

interface StagePlaceholderPageProps {
  portal: 'TUTOR' | 'STUDENT';
  title: string;
  routeLabel: string;
  nextStageHint: string;
}

export const StagePlaceholderPage: React.FC<StagePlaceholderPageProps> = ({
  portal,
  title,
  routeLabel,
  nextStageHint,
}) => {
  const isTutor = portal === 'TUTOR';
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-12">
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span
            className={
              isTutor
                ? 'rounded-lg bg-brand-navy/10 px-3 py-1 text-xs font-bold text-brand-navy'
                : 'rounded-lg bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700'
            }
          >
            {isTutor ? 'PORTAL TUTOR' : 'PORTAL SISWA'} · {routeLabel}
          </span>
          <ModeBadge />
        </div>

        <div className="mt-6 flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
            <Construction className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">{title}</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Fondasi proyek, kontrak TypeScript, seed RPP 15 minggu, 39 soal adaptif, dan{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">gasApi.ts</code> telah
              siap di Tahap 1. Halaman interaktif ini akan dibangun pada{' '}
              <strong>{nextStageHint}</strong>.
            </p>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap gap-3 border-t border-slate-100 pt-5">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Pemilihan Portal
          </Link>
        </div>
      </div>
    </div>
  );
};
