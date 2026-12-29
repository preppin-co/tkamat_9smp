import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import { MissionReadOnlyReviewView } from '@/components/student/MissionReadOnlyReviewView';
import { useStudentAuth } from '@/context/StudentAuthContext';
import { gasApi } from '@/services/gasApi';
import type { GetMissionReviewResponse, MissionNumber } from '@/types';

export const StudentMissionReviewPage: React.FC = () => {
  const { weekNumber: wkParam, missionNumber: mParam } = useParams();
  const { session } = useStudentAuth();

  const weekNumber = Math.max(1, Math.min(15, Number(wkParam) || 1));
  const missionNumber = (
    [1, 2, 3, 4, 5, 6, 7].includes(Number(mParam)) ? Number(mParam) : 1
  ) as MissionNumber;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewData, setReviewData] = useState<GetMissionReviewResponse | null>(null);

  useEffect(() => {
    if (!session?.studentId) return;
    let active = true;
    setLoading(true);
    setError(null);

    gasApi
      .getMissionReview({
        studentId: session.studentId,
        weekNumber,
        missionNumber,
      })
      .then((res) => {
        if (!active) return;
        if (res.ok && res.data) {
          setReviewData(res.data);
        } else {
          setError(res.error ?? 'Data review misi tidak ditemukan.');
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session?.studentId, weekNumber, missionNumber]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-sm font-semibold">Memuat Pembahasan Misi...</p>
      </div>
    );
  }

  if (error || !reviewData) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <AlertCircle className="mx-auto h-10 w-10 text-amber-600" />
        <h1 className="mt-3 text-lg font-extrabold text-slate-900">
          Review Belum Tersedia
        </h1>
        <p className="mt-1.5 text-xs text-slate-600">
          {error === 'MISSION_NOT_COMPLETED'
            ? 'Selesaikan seluruh 5 soal pada misi ini terlebih dahulu untuk membuka mode Review Pembahasan lengkap.'
            : `Tidak dapat memuat review misi (${error ?? 'NOT_FOUND'}).`}
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Link
            to="/student"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-navy px-4 py-2 text-xs font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <MissionReadOnlyReviewView
      missionCode={reviewData.missionCode}
      weekNumber={reviewData.weekNumber}
      missionNumber={reviewData.missionNumber}
      topicTitle={reviewData.topicTitle}
      summary={reviewData.summary}
      items={reviewData.items}
    />
  );
};
