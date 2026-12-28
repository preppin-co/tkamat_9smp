import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpenCheck,
  CalendarClock,
  FileText,
  GraduationCap,
  LayoutDashboard,
  ListTodo,
  Lock,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { ModeBadge } from '@/components/common/ModeBadge';
import { ManageStudentsModal } from '@/components/tutor/ManageStudentsModal';
import { useTutorAuth } from '@/components/tutor/TutorAuthGate';
import { useTutor } from '@/context/TutorContext';
import { cn } from '@/utils/cn';

export const TutorLayout: React.FC = () => {
  const { students, activeStudent, setActiveStudentId, conflicts, getCarryOverEntries } =
    useTutor();
  const { lockTutor, syncStudentsFromSheets, syncingSheets } = useTutorAuth();
  const [manageOpen, setManageOpen] = useState(false);

  const activeCarryOverCount = getCarryOverEntries(activeStudent.studentId).length;

  const navItems = [
    {
      to: '/tutor',
      end: true,
      label: 'Dashboard',
      icon: LayoutDashboard,
      badge: null as number | null,
      badgeTone: '',
    },
    {
      to: '/tutor/schedule',
      end: false,
      label: 'Jadwal & Absensi',
      icon: CalendarClock,
      badge: conflicts.length > 0 ? conflicts.length : null,
      badgeTone: 'bg-amber-500 text-white',
    },
    {
      to: '/tutor/rpp',
      end: false,
      label: 'Workspace RPP',
      icon: BookOpenCheck,
      badge: null,
      badgeTone: '',
    },
    {
      to: '/tutor/carry-over',
      end: false,
      label: 'Antrean Carry-Over',
      icon: ListTodo,
      badge: activeCarryOverCount > 0 ? activeCarryOverCount : null,
      badgeTone: 'bg-purple-600 text-white',
    },
    {
      to: '/tutor/reports',
      end: false,
      label: 'Laporan Orang Tua (PDF)',
      icon: FileText,
      badge: null,
      badgeTone: '',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Persistent Top Navigation Bar (Hidden during PDF Print) */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white shadow-xs">
        {/* Top Row: Brand + Quick Student Switcher Pill + Portal Hub */}
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/tutor"
              className="flex items-center gap-2.5 group"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-navy text-white shadow-sm transition group-hover:bg-brand-navyDark">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-extrabold tracking-tight text-brand-navy leading-tight">
                  TKA Math 15W Tracker
                </p>
                <p className="text-[11px] font-medium text-slate-500">
                  Tutor Workspace · Absensi · Parent PDF
                </p>
              </div>
            </Link>
          </div>

          {/* Quick Student Switcher Pill */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/90 p-1"
              role="group"
              aria-label="Pilih Siswa Aktif"
            >
              {students.map((stu) => {
                const isSelected = stu.studentId === activeStudent.studentId;
                return (
                  <button
                    key={stu.studentId}
                    type="button"
                    onClick={() => setActiveStudentId(stu.studentId)}
                    style={
                      isSelected
                        ? { backgroundColor: stu.accentColor, color: '#ffffff' }
                        : undefined
                    }
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all',
                      isSelected
                        ? 'shadow-sm'
                        : 'text-slate-700 hover:bg-white hover:text-slate-900',
                    )}
                  >
                    <span
                      className={cn(
                        'h-2 w-2 rounded-full',
                        isSelected ? 'bg-white' : '',
                      )}
                      style={!isSelected ? { backgroundColor: stu.accentColor } : undefined}
                    />
                    <span>{stu.name}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setManageOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-white hover:text-brand-navy"
              >
                <Plus className="h-3.5 w-3.5" />
                Kelola Siswa
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden xl:block">
                <ModeBadge />
              </div>
              <button
                type="button"
                onClick={() => void syncStudentsFromSheets()}
                disabled={syncingSheets}
                title="Sinkronkan nama & profil siswa terbaru dari Google Sheets Tab 2_Students"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 hover:text-brand-navy disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncingSheets ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sinkron Sheets</span>
              </button>
              <button
                type="button"
                onClick={lockTutor}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                title="Kunci kembali Portal Tutor"
              >
                <Lock className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Kunci Tutor</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Row: Primary Navigation Menu + Active Student Indicator */}
        <div className="border-t border-slate-100 bg-slate-50/70">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
            <nav
              className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-1.5"
              aria-label="Menu Utama Tutor"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition',
                        isActive
                          ? 'bg-brand-navy text-white shadow-xs'
                          : 'text-slate-600 hover:bg-white hover:text-slate-900',
                      )
                    }
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                    {item.badge !== null && (
                      <span
                        className={cn(
                          'inline-flex h-4 min-w-[1.1rem] items-center justify-center rounded-full px-1 text-[10px] font-extrabold',
                          item.badgeTone,
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>

            <div className="hidden lg:flex shrink-0 items-center gap-2 text-xs">
              <span className="text-slate-400">Aktif:</span>
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold text-white"
                style={{ backgroundColor: activeStudent.accentColor }}
              >
                {activeStudent.name}
              </span>
            </div>
          </div>
        </div>

        {/* Thin Color-Coded Identity Accent Line (Indigo for Siswa 1, Teal for Siswa 2) */}
        <div
          className="h-1 w-full transition-colors duration-200"
          style={{ backgroundColor: activeStudent.accentColor }}
        />
      </header>

      {/* Global Conflict Notice Bar (if schedule overlap exists) */}
      {conflicts.length > 0 && (
        <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs font-semibold text-amber-900 sm:px-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Deteksi Bentrok Jadwal ({conflicts.length}): {conflicts[0].message}
              </span>
            </div>
            <Link
              to="/tutor/schedule"
              className="rounded-lg bg-amber-200/80 px-2.5 py-1 text-[11px] font-bold text-amber-950 hover:bg-amber-300/80"
            >
              Periksa di Jadwal &amp; Absensi
            </Link>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <Outlet />
      </main>

      <ManageStudentsModal open={manageOpen} onClose={() => setManageOpen(false)} />
    </div>
  );
};
