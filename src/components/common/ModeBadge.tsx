import React from 'react';
import { Cloud, Database } from 'lucide-react';
import { getGasRuntimeConfig } from '@/services/gasApi';
import { cn } from '@/utils/cn';

interface ModeBadgeProps {
  className?: string;
}

export const ModeBadge: React.FC<ModeBadgeProps> = ({ className }) => {
  const runtime = getGasRuntimeConfig();
  const isMock = runtime.useMockGas;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tracking-wide border',
        isMock
          ? 'bg-amber-50 text-amber-800 border-amber-200'
          : 'bg-emerald-50 text-emerald-800 border-emerald-200',
        className,
      )}
      title={
        isMock
          ? 'Berjalan pada simulator lokal 8 tab Spreadsheet (localStorage) — Server-Authoritative'
          : `Terhubung langsung ke Google Apps Script Web App (${runtime.webAppUrl || 'URL belum diisi'})`
      }
    >
      {isMock ? <Database className="h-3.5 w-3.5" /> : <Cloud className="h-3.5 w-3.5" />}
      {isMock ? 'MOCK_MODE · 8 Tab Lokal' : 'GAS_LIVE_MODE · Google Sheets'}
    </span>
  );
};
