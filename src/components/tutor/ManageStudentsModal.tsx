import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Plus,
  RotateCcw,
  Save,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useTutor } from '@/context/TutorContext';
import type { StudentProfile } from '@/types';
import { DAY_OF_WEEK_LABELS } from '@/utils/timeFormat';

interface ManageStudentsModalProps {
  open: boolean;
  onClose: () => void;
}

const ACCENT_PRESETS = [
  { label: 'Indigo', hex: '#4F46E5' },
  { label: 'Teal', hex: '#0D9488' },
  { label: 'Violet', hex: '#7C3AED' },
  { label: 'Rose', hex: '#E11D48' },
  { label: 'Amber', hex: '#D97706' },
  { label: 'Sky', hex: '#0284C7' },
];

export const ManageStudentsModal: React.FC<ManageStudentsModalProps> = ({ open, onClose }) => {
  const {
    students,
    updateStudentProfile,
    addNewStudent,
    generate15WeekSchedule,
    exportBackupJson,
    importBackupJson,
    resetAllDemoData,
  } = useTutor();

  const [tab, setTab] = useState<'PROFILES' | 'ADD' | 'BACKUP'>('PROFILES');
  const [selectedId, setSelectedId] = useState<string>(students[0]?.studentId ?? 'student-1');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedStudent = students.find((s) => s.studentId === selectedId) ?? students[0];

  const [editDraft, setEditDraft] = useState<StudentProfile | null>(() =>
    selectedStudent ? structuredClone(selectedStudent) : null,
  );
  const [regenScheduleOnSave, setRegenScheduleOnSave] = useState(false);

  const [newForm, setNewForm] = useState({
    name: '',
    school: 'SMP Kelas IX',
    accentColor: '#7C3AED',
    targetScore: 90,
    pinCode: '3333',
    dayOfWeek: 6,
    startTime: '10:00',
    durationMinutes: 120,
    programStartDate: new Date().toISOString().slice(0, 10),
  });

  if (!open) return null;

  const handleSelectProfile = (studentId: string) => {
    setSelectedId(studentId);
    const target = students.find((s) => s.studentId === studentId);
    if (target) {
      setEditDraft(structuredClone(target));
    }
    setFeedback(null);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDraft) return;
    updateStudentProfile(editDraft, regenScheduleOnSave);
    if (regenScheduleOnSave) {
      generate15WeekSchedule(editDraft.studentId, true);
    }
    setFeedback({
      type: 'success',
      text: `Profil ${editDraft.name} berhasil disimpan${regenScheduleOnSave ? ' & jadwal 15 minggu disinkronkan' : ''}.`,
    });
  };

  const handleCreateStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.name.trim()) {
      setFeedback({ type: 'error', text: 'Nama siswa wajib diisi.' });
      return;
    }
    const created = addNewStudent(newForm);
    setSelectedId(created.studentId);
    setEditDraft(structuredClone(created));
    setTab('PROFILES');
    setFeedback({
      type: 'success',
      text: `${created.name} berhasil ditambahkan beserta jadwal 15 minggu & 60 misi Web Master.`,
    });
    setNewForm((prev) => ({ ...prev, name: '' }));
  };

  const handleDownloadBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tka-math-15w-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ type: 'success', text: 'File JSON Backup berhasil diunduh.' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importBackupJson(text);
      setFeedback({
        type: 'success',
        text: `Backup dari "${file.name}" berhasil dipulihkan sepenuhnya.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal membaca file JSON Backup.',
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-brand-navy px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5" />
            <div>
              <h2 className="text-base font-bold">Kelola Profil Siswa &amp; Backup Data</h2>
              <p className="text-xs text-slate-300">
                Isolasi penuh per siswa · Sinkron dengan PIN &amp; jadwal Web Master Siswa
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            aria-label="Tutup modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('PROFILES');
              setFeedback(null);
            }}
            className={`rounded-t-lg px-4 py-2 text-xs font-bold transition ${
              tab === 'PROFILES'
                ? 'bg-white text-brand-navy border-x border-t border-slate-200 -mb-px'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Edit Profil Siswa ({students.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('ADD');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1 rounded-t-lg px-4 py-2 text-xs font-bold transition ${
              tab === 'ADD'
                ? 'bg-white text-brand-navy border-x border-t border-slate-200 -mb-px'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Siswa Baru
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('BACKUP');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1 rounded-t-lg px-4 py-2 text-xs font-bold transition ${
              tab === 'BACKUP'
                ? 'bg-white text-brand-navy border-x border-t border-slate-200 -mb-px'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            Export / Import JSON Backup
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-6">
          {feedback && (
            <div
              className={`mb-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
                feedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{feedback.text}</span>
            </div>
          )}

          {tab === 'PROFILES' && editDraft && (
            <div className="space-y-5">
              {/* Pill Selector */}
              <div className="flex flex-wrap gap-2">
                {students.map((stu) => {
                  const active = stu.studentId === editDraft.studentId;
                  return (
                    <button
                      key={stu.studentId}
                      type="button"
                      onClick={() => handleSelectProfile(stu.studentId)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: stu.accentColor }}
                      />
                      {stu.name}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleSaveProfile} className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700">Nama Lengkap Siswa</label>
                  <input
                    type="text"
                    value={editDraft.name}
                    onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700">Asal Sekolah (SMP)</label>
                  <input
                    type="text"
                    value={editDraft.school}
                    onChange={(e) => setEditDraft({ ...editDraft, school: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    PIN Login Web Master (4 Digit)
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={editDraft.pinCode ?? ''}
                    onChange={(e) => setEditDraft({ ...editDraft, pinCode: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700">Target Skor TKA (0–100)</label>
                  <input
                    type="number"
                    min={50}
                    max={100}
                    value={editDraft.targetScore}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, targetScore: Number(e.target.value) || 90 })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                {/* Warna Identitas */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Warna Aksen Identitas (Pencegah Salah Input)
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {ACCENT_PRESETS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setEditDraft({ ...editDraft, accentColor: c.hex })}
                        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                          editDraft.accentColor === c.hex
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: c.hex }} />
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Jadwal Rutin */}
                <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Jadwal Rutin Mingguan (Basis Generator 15 Minggu &amp; 60 Misi)
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-4">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600">Hari Rutin</label>
                      <select
                        value={editDraft.routineSchedule.dayOfWeek}
                        onChange={(e) =>
                          setEditDraft({
                            ...editDraft,
                            routineSchedule: {
                              ...editDraft.routineSchedule,
                              dayOfWeek: Number(e.target.value),
                            },
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium"
                      >
                        {Object.entries(DAY_OF_WEEK_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600">Jam Mulai</label>
                      <input
                        type="time"
                        value={editDraft.routineSchedule.startTime}
                        onChange={(e) =>
                          setEditDraft({
                            ...editDraft,
                            routineSchedule: {
                              ...editDraft.routineSchedule,
                              startTime: e.target.value,
                            },
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600">Durasi (Menit)</label>
                      <input
                        type="number"
                        min={60}
                        max={240}
                        step={15}
                        value={editDraft.routineSchedule.durationMinutes}
                        onChange={(e) =>
                          setEditDraft({
                            ...editDraft,
                            routineSchedule: {
                              ...editDraft.routineSchedule,
                              durationMinutes: Number(e.target.value) || 120,
                            },
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600">
                        Tanggal Mulai Mgg 1
                      </label>
                      <input
                        type="date"
                        value={editDraft.routineSchedule.programStartDate}
                        onChange={(e) =>
                          setEditDraft({
                            ...editDraft,
                            routineSchedule: {
                              ...editDraft.routineSchedule,
                              programStartDate: e.target.value,
                            },
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <label className="mt-3 flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={regenScheduleOnSave}
                      onChange={(e) => setRegenScheduleOnSave(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    Regenerasi ulang jadwal 15 minggu (yang masih berstatus Terjadwal) &amp; 60 misi
                    saat simpan
                  </label>
                </div>

                <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl bg-brand-navy px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-navyDark"
                  >
                    <Save className="h-4 w-4" />
                    Simpan Perubahan Profil
                  </button>
                </div>
              </form>
            </div>
          )}

          {tab === 'ADD' && (
            <form onSubmit={handleCreateStudent} className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700">Nama Siswa Baru</label>
                <input
                  type="text"
                  placeholder="Misal: Siswa 3 — Nadya"
                  value={newForm.name}
                  onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">Asal Sekolah</label>
                <input
                  type="text"
                  value={newForm.school}
                  onChange={(e) => setNewForm({ ...newForm, school: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">PIN Web Master</label>
                <input
                  type="text"
                  maxLength={6}
                  value={newForm.pinCode}
                  onChange={(e) => setNewForm({ ...newForm, pinCode: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">Hari Rutin &amp; Jam</label>
                <div className="mt-1 flex gap-2">
                  <select
                    value={newForm.dayOfWeek}
                    onChange={(e) => setNewForm({ ...newForm, dayOfWeek: Number(e.target.value) })}
                    className="w-1/2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {Object.entries(DAY_OF_WEEK_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="time"
                    value={newForm.startTime}
                    onChange={(e) => setNewForm({ ...newForm, startTime: e.target.value })}
                    className="w-1/2 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">Tanggal Mulai Minggu 1</label>
                <input
                  type="date"
                  value={newForm.programStartDate}
                  onChange={(e) => setNewForm({ ...newForm, programStartDate: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">Warna Identitas</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {ACCENT_PRESETS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setNewForm({ ...newForm, accentColor: c.hex })}
                      className={`h-7 w-7 rounded-full border-2 transition ${
                        newForm.accentColor === c.hex ? 'border-slate-900 scale-110' : 'border-white'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={c.label}
                    />
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2 flex justify-end pt-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Siswa &amp; Buat Jadwal 15 Minggu
                </button>
              </div>
            </form>
          )}

          {tab === 'BACKUP' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-sm font-bold text-slate-900">Export JSON Backup Penuh</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Menyimpan seluruh data profil siswa, jadwal &amp; log absensi 15 minggu, ceklis
                  RPP, progres soal Set A/Set B, riwayat carry-over, serta snapshot 8 tab simulator
                  Web Master ke 1 file <code>.json</code>.
                </p>
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="mt-3 inline-flex items-center gap-2 rounded-xl bg-brand-navy px-4 py-2 text-xs font-bold text-white hover:bg-brand-navyDark"
                >
                  <Download className="h-4 w-4" />
                  Download File JSON Backup
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-bold text-slate-900">Import &amp; Pulihkan JSON Backup</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Pilih file backup <code>.json</code> sebelumnya untuk memulihkan seluruh data
                  secara instan.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                >
                  <Upload className="h-4 w-4" />
                  Pilih File Backup (.json)
                </button>
              </div>

              <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
                <h3 className="text-sm font-bold text-rose-900">Reset Data Lokal ke Seed Awal</h3>
                <p className="mt-1 text-xs text-rose-700">
                  Mengembalikan seluruh jadwal, absensi, dan progres 2 siswa ke kondisi awal bawaan.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm(
                        'Yakin ingin mereset semua data Tutor Tracker & Mock Sheets ke kondisi awal?',
                      )
                    ) {
                      resetAllDemoData();
                      setFeedback({
                        type: 'success',
                        text: 'Seluruh data lokal berhasil direset ke seed awal.',
                      });
                    }
                  }}
                  className="mt-3 inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset Semua Data ke Awal
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
