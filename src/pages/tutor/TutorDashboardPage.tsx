import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  ListTodo,
  PlayCircle,
  Target,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTutor } from '@/context/TutorContext';
import { getRppWeekTemplate } from '@/data/rppSeed';
import { gasApi } from '@/services/gasApi';
import type { TrackerReportSyncResponse } from '@/types';
import {
  ATTENDANCE_STATUS_META,
  DAY_OF_WEEK_LABELS,
  formatIndonesianDate,
  formatIndonesianDayDate,
  TKA_PREDICATE_BADGE_CLASS,
} from '@/utils/timeFormat';
import { computeStudentDashboardMetrics } from '@/utils/tutorAnalytics';

export const TutorDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { store, students, activeStudentId, setActiveStudentId, checkInAttendance } = useTutor();

  const [webSyncMap, setWebSyncMap] = useState<Record<string, TrackerReportSyncResponse>>({});

  useEffect(() => {
    let active = true;
    const allWeeks = Array.from({ length: 15 }, (_, i) => i + 1);
    Promise.all(
      students.map(async (stu) => {
        const res = await gasApi.getTrackerAndReportSync({
          studentId: stu.studentId,
          weeks: allWeeks,
        });
        return [stu.studentId, res.ok && res.data ? res.data : null] as const;
      }),
    ).then((pairs) => {
      if (!active) return;
      const next: Record<string, TrackerReportSyncResponse> = {};
      for (const [sid, data] of pairs) {
        if (data) next[sid] = data;
      }
      setWebSyncMap(next);
    });

    return () => {
      active = false;
    };
  }, [students]);

  const metricsList = useMemo(
    () =>
      students.map((stu) => ({
        student: stu,
        metrics: computeStudentDashboardMetrics(
          stu,
          store.attendanceRecords,
          store.weekProgress,
        ),
      })),
    [students, store.attendanceRecords, store.weekProgress],
  );

  const handleQuickCheckInAndOpen = (
    studentId: string,
    attendanceId: string,
    weekNumber: number,
  ) => {
    checkInAttendance(attendanceId, { status: 'hadir' });
    setActiveStudentId(studentId);
    navigate(`/tutor/rpp/${weekNumber}`);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Dashboard Progres &amp; Perbandingan Siswa
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan jadwal les terdekat, kehadiran, penguasaan 4 Elemen TKA, dan antrean{' '}
            <em>carry-over</em> secara terisolasi untuk setiap siswa.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('/tutor/schedule')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <CalendarClock className="h-4 w-4 text-brand-navy" />
            Buka Kalender Gabungan
          </button>
          <button
            type="button"
            onClick={() => navigate('/tutor/rpp')}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-navy px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-brand-navyDark"
          >
            <BookOpenCheck className="h-4 w-4" />
            Buka Workspace RPP
          </button>
        </div>
      </div>

      {/* SECTION 1: Widget Jadwal Terdekat Kedua Siswa (1-Klik Check-In & Buka RPP) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-brand-navy" />
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-brand-navy">
              Jadwal Les Terdekat (Check-In Cepat 1-Klik)
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-500">
            Klik Check-In untuk mencatat kehadiran &amp; langsung membuka RPP terkait
          </span>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {metricsList.map(({ student, metrics }) => {
            const nextSession = metrics.nextUpcomingSession;
            const rpp = nextSession
              ? getRppWeekTemplate(nextSession.linkedWeekNumber)
              : null;
            const statusMeta = nextSession
              ? ATTENDANCE_STATUS_META[nextSession.status]
              : null;

            return (
              <div
                key={`upcoming-${student.studentId}`}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-slate-300"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: student.accentColor }}
                      />
                      <span className="text-sm font-extrabold text-slate-900">
                        {student.name}
                      </span>
                      <span className="text-xs text-slate-500">
                        · Rutin {DAY_OF_WEEK_LABELS[student.routineSchedule.dayOfWeek]}{' '}
                        {student.routineSchedule.startTime}
                      </span>
                    </div>
                    {statusMeta && (
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    )}
                  </div>

                  {nextSession && rpp ? (
                    <div className="mt-3 space-y-1">
                      <p className="text-xs font-bold text-slate-800">
                        {formatIndonesianDayDate(
                          nextSession.actualDate || nextSession.scheduledDate,
                        )}{' '}
                        · Pukul {nextSession.actualStartTime || nextSession.scheduledStartTime} WIB
                      </p>
                      <p className="text-xs text-slate-600">
                        Target RPP:{' '}
                        <strong className="text-slate-900">
                          Minggu {rpp.weekNumber} — {rpp.title}
                        </strong>
                      </p>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-emerald-700 font-semibold">
                      Seluruh 15 sesi terjadwal sudah terlaksana!
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3">
                  {nextSession ? (
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickCheckInAndOpen(
                          student.studentId,
                          nextSession.id,
                          nextSession.linkedWeekNumber,
                        )
                      }
                      style={{ backgroundColor: student.accentColor }}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:opacity-95"
                    >
                      <PlayCircle className="h-4 w-4" />
                      Check-In &amp; Buka Workspace RPP
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStudentId(student.studentId);
                        navigate('/tutor/rpp/15');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-bold text-white"
                    >
                      Buka RPP Minggu 15
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setActiveStudentId(student.studentId);
                      navigate('/tutor/schedule');
                    }}
                    className="text-xs font-bold text-slate-600 hover:text-slate-900"
                  >
                    Ubah / Reschedule →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 2: 2-Card Perbandingan Progres Siswa (Terisolasi Penuh) */}
      <section className="grid gap-6 lg:grid-cols-2">
        {metricsList.map(({ student, metrics }) => {
          const isCurrentActive = student.studentId === activeStudentId;
          const webSync = webSyncMap[student.studentId];

          return (
            <div
              key={student.studentId}
              className={`overflow-hidden rounded-2xl border bg-white shadow-xs transition ${
                isCurrentActive ? 'border-slate-300 ring-2 ring-slate-200' : 'border-slate-200'
              }`}
            >
              {/* Colored Identity Header */}
              <div
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-white"
                style={{ backgroundColor: student.accentColor }}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-extrabold tracking-tight">{student.name}</h3>
                    {isCurrentActive && (
                      <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                        Aktif di Navbar
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-white/85">
                    {student.school} · Target Skor TKA: {student.targetScore}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-medium text-white/80">Minggu Aktif</p>
                  <p className="text-sm font-extrabold">
                    Minggu {metrics.activeWeekNumber} / 15
                  </p>
                </div>
              </div>

              <div className="space-y-5 p-5">
                {/* Estimasi Selesai + Kehadiran Bar */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold text-slate-500">Est. Selesai Mgg 15</p>
                    <p className="mt-1 text-xs font-extrabold text-slate-900">
                      {formatIndonesianDate(metrics.estimatedWeek15Date)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold text-slate-500">Kehadiran &amp; Jam</p>
                    <p className="mt-1 text-xs font-extrabold text-slate-900">
                      {metrics.attendedSessionsCount}/{metrics.totalRegularSessions} Hadir
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">
                      {metrics.totalActualHours} Jam Aktual
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold text-slate-500">Ketuntasan RPP</p>
                    <p className="mt-1 text-xs font-extrabold text-slate-900">
                      {metrics.checklistPercent}%
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">
                      {metrics.checklistCompletedItems}/{metrics.checklistTotalItems} poin
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold text-slate-500">Utang Carry-Over</p>
                    <p
                      className={`mt-1 text-xs font-extrabold ${
                        metrics.pendingCarryOverCount > 0 ? 'text-purple-700' : 'text-emerald-700'
                      }`}
                    >
                      {metrics.pendingCarryOverCount} Soal
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">
                      A:{metrics.pendingCarryOverSetA} · B:{metrics.pendingCarryOverSetB}
                    </p>
                  </div>
                </div>

                {/* Skor Set A & Set B + Predikat Resmi TKA */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600">
                        <Target className="h-3.5 w-3.5 text-indigo-600" />
                        Rata-Rata Skor Set A
                      </span>
                      {metrics.avgSetAPredicate ? (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-extrabold ${
                            TKA_PREDICATE_BADGE_CLASS[metrics.avgSetAPredicate]
                          }`}
                        >
                          {metrics.avgSetAPredicate}
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                          Belum ada nilai
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      {metrics.avgSetAScore !== null ? `${metrics.avgSetAScore}` : '—'}
                      <span className="ml-1 text-xs font-medium text-slate-400">/ 100</span>
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        Rata-Rata PR Set B
                      </span>
                      {webSync && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 border border-amber-200">
                          <Flame className="h-3 w-3 text-amber-500" />
                          Streak {webSync.gamification.currentStreak}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      {metrics.avgSetBScore !== null ? `${metrics.avgSetBScore}` : '—'}
                      <span className="ml-1 text-xs font-medium text-slate-400">/ 100</span>
                    </p>
                    {webSync && (
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Web Master: {webSync.totalMissionsCompleted}/
                        {webSync.totalMissionsSelected || 103} misi ·{' '}
                        {webSync.gamification.totalPoints} poin
                      </p>
                    )}
                  </div>
                </div>

                {/* Grafik Batang Penguasaan 4 Elemen TKA (Recharts SVG) */}
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                      Penguasaan 4 Elemen TKA (Skala 0–100)
                    </h4>
                    <span className="text-[11px] text-slate-400">
                      Minggu tuntas: {metrics.completedWeeksCount}/15
                    </span>
                  </div>

                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={metrics.elementMastery}
                        margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis
                          dataKey="shortLabel"
                          tick={{ fontSize: 11, fill: '#475569' }}
                          axisLine={{ stroke: '#CBD5E1' }}
                        />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fontSize: 11, fill: '#64748B' }}
                          axisLine={{ stroke: '#CBD5E1' }}
                        />
                        <Tooltip
                          formatter={(val: number) => [`${val}%`, 'Akurasi Efektif']}
                          contentStyle={{
                            borderRadius: '0.75rem',
                            borderColor: '#E2E8F0',
                            fontSize: '12px',
                          }}
                        />
                        <Bar
                          dataKey="score"
                          fill={student.accentColor}
                          radius={[6, 6, 0, 0]}
                          maxBarSize={44}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Alert Carry-Over + Footer Actions */}
                {metrics.pendingCarryOverCount > 0 && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-purple-200 bg-purple-50 px-3.5 py-2.5 text-xs text-purple-900">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <AlertCircle className="h-4 w-4 text-purple-600" />
                      Ada {metrics.pendingCarryOverCount} soal carry-over belum dituntaskan.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStudentId(student.studentId);
                        navigate('/tutor/carry-over');
                      }}
                      className="font-extrabold text-purple-700 underline hover:text-purple-900"
                    >
                      Selesaikan
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStudentId(student.studentId);
                      navigate(`/tutor/rpp/${metrics.activeWeekNumber}`);
                    }}
                    style={{ backgroundColor: student.accentColor }}
                    className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:opacity-95"
                  >
                    Buka Workspace Minggu {metrics.activeWeekNumber}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStudentId(student.studentId);
                        navigate('/tutor/carry-over');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                    >
                      <ListTodo className="h-3.5 w-3.5" />
                      Carry-Over
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStudentId(student.studentId);
                        navigate('/tutor/schedule');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      Absensi
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
