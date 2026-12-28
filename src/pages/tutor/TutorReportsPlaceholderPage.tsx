import React from 'react';
import { FileText } from 'lucide-react';
import { useTutor } from '@/context/TutorContext';

export const TutorReportsPlaceholderPage: React.FC = () => {
  const { activeStudent } = useTutor();

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
      <div className="flex items-start gap-4">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white"
          style={{ backgroundColor: activeStudent.accentColor }}
        >
          <FileText className="h-6 w-6" />
        </div>
        <div>
          <span className="rounded-full bg-indigo-50 px-3 py-0.5 text-[11px] font-extrabold text-indigo-700 border border-indigo-200">
            SIAP TAHAP BERIKUTNYA
          </span>
          <h1 className="mt-2 text-xl font-extrabold text-slate-900">
            Generator Laporan Orang Tua (Multi-Week Colored PDF Merger)
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Data progres <strong>{activeStudent.name}</strong> (Absensi, RPP, Dual-Metric Set A/B,
            Carry-Over, serta sinkronisasi 4 Misi Web Master) sudah terekam terstruktur. Komponen
            pratinjau A4 berwarna <code>&lt;ParentReportDocument /&gt;</code> dan cetak PDF
            lintas minggu akan dibangun pada tahap Laporan PDF &amp; Google Apps Script.
          </p>
        </div>
      </div>
    </div>
  );
};
