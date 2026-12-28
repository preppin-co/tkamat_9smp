import React from 'react';
import { Check, CheckSquare, FileText, Square, X } from 'lucide-react';
import { MathRenderer } from '@/components/common/MathRenderer';
import type { SafeActiveQuestion, StudentAnswerValue } from '@/types';

interface QuestionRendererProps {
  question: SafeActiveQuestion;
  value: StudentAnswerValue | null;
  onChange?: (next: StudentAnswerValue) => void;
  readOnly?: boolean;
  /** HANYA diisi setelah jawaban dikunci / di mode Review (tidak pernah ada sebelum submit) */
  revealedCorrectAnswer?: StudentAnswerValue;
  /** Aktifkan proteksi anti-copy saat soal sedang dikerjakan */
  protectedFromCopy?: boolean;
}

export function isAnswerComplete(
  question: SafeActiveQuestion,
  value: StudentAnswerValue | null,
): boolean {
  if (value === null || value === undefined) return false;
  if (question.questionType === 'PG') {
    return typeof value === 'string' && value.trim().length > 0;
  }
  if (question.questionType === 'MCMA') {
    return Array.isArray(value) && value.length > 0;
  }
  // KATEGORI: seluruh baris wajib terisi
  if (typeof value !== 'object' || Array.isArray(value)) return false;
  return question.options.rows.every((row) => {
    const picked = value[row.id];
    return typeof picked === 'string' && picked.trim().length > 0;
  });
}

export function formatOfficialKeySummary(
  question: SafeActiveQuestion,
  correctAnswer: StudentAnswerValue,
): string {
  if (question.questionType === 'PG' && typeof correctAnswer === 'string') {
    return `Opsi ${correctAnswer}`;
  }
  if (question.questionType === 'MCMA' && Array.isArray(correctAnswer)) {
    return `Pernyataan ${correctAnswer.map((id) => `(${id})`).join(', ')}`;
  }
  if (
    question.questionType === 'KATEGORI' &&
    typeof correctAnswer === 'object' &&
    !Array.isArray(correctAnswer)
  ) {
    return question.options.rows
      .map((r) => `(${r.id}) ${correctAnswer[r.id] ?? '—'}`)
      .join(' · ');
  }
  return String(correctAnswer);
}

export const QuestionRenderer: React.FC<QuestionRendererProps> = ({
  question,
  value,
  onChange,
  readOnly = false,
  revealedCorrectAnswer,
  protectedFromCopy = false,
}) => {
  const preventCopy = (e: React.SyntheticEvent) => {
    if (protectedFromCopy) {
      e.preventDefault();
    }
  };

  const handlePgSelect = (key: string) => {
    if (readOnly || !onChange) return;
    onChange(key);
  };

  const handleMcmaToggle = (id: string) => {
    if (readOnly || !onChange) return;
    const current = Array.isArray(value) ? value : [];
    const exists = current.includes(id);
    const next = exists ? current.filter((x) => x !== id) : [...current, id].sort();
    onChange(next);
  };

  const handleKategoriSelect = (rowId: string, label: string) => {
    if (readOnly || !onChange) return;
    const current =
      value && typeof value === 'object' && !Array.isArray(value)
        ? { ...value }
        : ({} as Record<string, string>);
    current[rowId] = label;
    onChange(current);
  };

  const typeBadge =
    question.questionType === 'PG'
      ? { label: 'Pilihan Ganda (PG)', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' }
      : question.questionType === 'MCMA'
        ? {
            label: 'PGK · Banyak Jawaban Benar (MCMA)',
            cls: 'bg-purple-50 text-purple-800 border-purple-200',
          }
        : {
            label: 'PGK · Kategori Tabel',
            cls: 'bg-teal-50 text-teal-800 border-teal-200',
          };

  const levelBadge =
    question.level === 'L1'
      ? 'bg-sky-50 text-sky-800 border-sky-200'
      : question.level === 'L2'
        ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
        : 'bg-emerald-50 text-emerald-800 border-emerald-200';

  return (
    <div
      onCopy={preventCopy}
      onCut={preventCopy}
      onContextMenu={preventCopy}
      className={`space-y-4 ${protectedFromCopy ? 'select-none' : ''}`}
    >
      {/* Question Metadata Badges */}
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-extrabold ${levelBadge}`}>
          Level {question.level}
        </span>
        <span className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-bold ${typeBadge.cls}`}>
          {typeBadge.label}
        </span>
        <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
          {question.questionId}
        </span>
      </div>

      {/* Stimulus Box (jika soal memiliki wacana / stimulus kontekstual) */}
      {question.stimulusText.trim().length > 0 && (
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 text-sm text-slate-800">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-indigo-700">
            <FileText className="h-3.5 w-3.5" />
            Stimulus Masalah
          </div>
          <MathRenderer text={question.stimulusText} />
        </div>
      )}

      {/* Main Question Stem */}
      <div className="text-sm font-semibold leading-relaxed text-slate-900 sm:text-base">
        <MathRenderer text={question.questionTextLatex} />
      </div>

      {/* FORMAT 1: PILIHAN GANDA (PG) */}
      {question.questionType === 'PG' && (
        <div className="space-y-2.5 pt-1">
          {question.options.map((opt) => {
            const isSelected = typeof value === 'string' && value === opt.key;
            const isOfficialKey =
              typeof revealedCorrectAnswer === 'string' && revealedCorrectAnswer === opt.key;

            let cardStyle =
              'border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40 text-slate-800';
            if (revealedCorrectAnswer !== undefined) {
              if (isOfficialKey) {
                cardStyle = 'border-emerald-500 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-300';
              } else if (isSelected && !isOfficialKey) {
                cardStyle = 'border-rose-400 bg-rose-50 text-rose-950';
              } else {
                cardStyle = 'border-slate-200 bg-slate-50/70 text-slate-500';
              }
            } else if (isSelected) {
              cardStyle =
                'border-indigo-600 bg-indigo-50 text-indigo-950 ring-2 ring-indigo-300/70';
            }

            return (
              <button
                key={opt.key}
                type="button"
                disabled={readOnly}
                onClick={() => handlePgSelect(opt.key)}
                className={`flex w-full items-center gap-3.5 rounded-2xl border-2 px-4 py-3 text-left transition ${cardStyle} ${
                  readOnly ? 'cursor-default' : 'active:scale-[0.99]'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                    revealedCorrectAnswer !== undefined
                      ? isOfficialKey
                        ? 'bg-emerald-600 text-white'
                        : isSelected
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-200 text-slate-600'
                      : isSelected
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {opt.key}
                </span>
                <div className="flex-1 text-sm">
                  <MathRenderer text={opt.text} inline />
                </div>
                {revealedCorrectAnswer !== undefined && isOfficialKey && (
                  <Check className="h-5 w-5 shrink-0 text-emerald-600" />
                )}
                {revealedCorrectAnswer !== undefined && isSelected && !isOfficialKey && (
                  <X className="h-5 w-5 shrink-0 text-rose-600" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* FORMAT 2: PGK MCMA (MULTI-CHECKBOX) */}
      {question.questionType === 'MCMA' && (
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-purple-800">
              Centang semua pernyataan yang benar (bisa lebih dari satu):
            </span>
            {!readOnly && (
              <span className="rounded-full bg-purple-50 px-2.5 py-0.5 text-[11px] font-bold text-purple-700 border border-purple-200">
                {Array.isArray(value) ? value.length : 0} dipilih
              </span>
            )}
          </div>

          {question.options.map((opt) => {
            const selectedArr = Array.isArray(value) ? value : [];
            const isChecked = selectedArr.includes(opt.id);
            const officialArr = Array.isArray(revealedCorrectAnswer)
              ? revealedCorrectAnswer
              : null;
            const isOfficialTrue = officialArr ? officialArr.includes(opt.id) : false;

            let cardStyle =
              'border-slate-200 bg-white hover:border-purple-300 hover:bg-purple-50/30 text-slate-800';
            if (officialArr) {
              if (isOfficialTrue && isChecked) {
                cardStyle = 'border-emerald-500 bg-emerald-50 text-emerald-950';
              } else if (isOfficialTrue && !isChecked) {
                cardStyle = 'border-emerald-400 border-dashed bg-emerald-50/50 text-emerald-900';
              } else if (!isOfficialTrue && isChecked) {
                cardStyle = 'border-rose-400 bg-rose-50 text-rose-950';
              } else {
                cardStyle = 'border-slate-200 bg-slate-50/70 text-slate-500';
              }
            } else if (isChecked) {
              cardStyle =
                'border-purple-600 bg-purple-50 text-purple-950 ring-2 ring-purple-200';
            }

            return (
              <button
                key={opt.id}
                type="button"
                disabled={readOnly}
                onClick={() => handleMcmaToggle(opt.id)}
                className={`flex w-full items-start gap-3 rounded-2xl border-2 px-4 py-3 text-left transition ${cardStyle} ${
                  readOnly ? 'cursor-default' : 'active:scale-[0.99]'
                }`}
              >
                <span className="mt-0.5 shrink-0">
                  {isChecked ? (
                    <CheckSquare
                      className={`h-5 w-5 ${
                        officialArr
                          ? isOfficialTrue
                            ? 'text-emerald-600'
                            : 'text-rose-600'
                          : 'text-purple-600'
                      }`}
                    />
                  ) : (
                    <Square className="h-5 w-5 text-slate-400" />
                  )}
                </span>
                <span className="mt-0.5 font-mono text-xs font-extrabold text-slate-500">
                  ({opt.id})
                </span>
                <div className="flex-1 text-sm">
                  <MathRenderer text={opt.text} inline />
                </div>
                {officialArr && isOfficialTrue && (
                  <span className="shrink-0 rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                    Kunci Benar
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* FORMAT 3: PGK KATEGORI (TABEL DINAMIS) */}
      {question.questionType === 'KATEGORI' && (
        <div className="space-y-2 pt-1">
          {!readOnly && (
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-teal-800">
                Pilih satu kategori untuk setiap baris pernyataan:
              </span>
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-800 border border-teal-200">
                {
                  question.options.rows.filter((r) => {
                    const map =
                      value && typeof value === 'object' && !Array.isArray(value) ? value : {};
                    return Boolean(map[r.id]);
                  }).length
                }
                /{question.options.rows.length} baris terisi
              </span>
            </div>
          )}

          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-3.5 py-3">Pernyataan</th>
                  {question.options.labels.map((lbl) => (
                    <th key={lbl} className="w-28 px-2 py-3 text-center sm:w-32">
                      {lbl}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {question.options.rows.map((row) => {
                  const chosenMap =
                    value && typeof value === 'object' && !Array.isArray(value) ? value : {};
                  const chosenLabel = chosenMap[row.id];
                  const officialMap =
                    revealedCorrectAnswer &&
                    typeof revealedCorrectAnswer === 'object' &&
                    !Array.isArray(revealedCorrectAnswer)
                      ? revealedCorrectAnswer
                      : null;
                  const officialLabel = officialMap ? officialMap[row.id] : undefined;

                  return (
                    <tr key={row.id} className="hover:bg-slate-50/50">
                      <td className="px-3.5 py-3 align-middle">
                        <div className="flex items-start gap-2">
                          <span className="font-mono text-xs font-extrabold text-slate-400">
                            ({row.id})
                          </span>
                          <div className="text-slate-800">
                            <MathRenderer text={row.text} inline />
                          </div>
                        </div>
                      </td>

                      {question.options.labels.map((lbl) => {
                        const isPicked = chosenLabel === lbl;
                        const isOfficialCell = officialLabel === lbl;

                        let btnCls =
                          'border-slate-200 bg-slate-50 text-slate-600 hover:border-teal-400 hover:bg-teal-50';
                        if (officialMap) {
                          if (isOfficialCell && isPicked) {
                            btnCls = 'border-emerald-600 bg-emerald-600 text-white';
                          } else if (isOfficialCell && !isPicked) {
                            btnCls =
                              'border-emerald-500 border-dashed bg-emerald-50 text-emerald-800';
                          } else if (!isOfficialCell && isPicked) {
                            btnCls = 'border-rose-500 bg-rose-500 text-white';
                          } else {
                            btnCls = 'border-slate-200 bg-white text-slate-400';
                          }
                        } else if (isPicked) {
                          btnCls = 'border-teal-600 bg-teal-600 text-white shadow-xs';
                        }

                        return (
                          <td key={lbl} className="px-2 py-2.5 text-center align-middle">
                            <button
                              type="button"
                              disabled={readOnly}
                              onClick={() => handleKategoriSelect(row.id, lbl)}
                              className={`inline-flex min-w-[82px] items-center justify-center gap-1 rounded-xl border-2 px-2.5 py-2 text-[11px] font-extrabold transition ${btnCls} ${
                                readOnly ? 'cursor-default' : 'active:scale-95'
                              }`}
                            >
                              {isPicked && !officialMap && <Check className="h-3.5 w-3.5" />}
                              {officialMap && isOfficialCell && <Check className="h-3.5 w-3.5" />}
                              {officialMap && isPicked && !isOfficialCell && (
                                <X className="h-3.5 w-3.5" />
                              )}
                              <span>{lbl}</span>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
