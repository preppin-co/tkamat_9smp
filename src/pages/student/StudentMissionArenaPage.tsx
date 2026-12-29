import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  Cloud,
  CloudOff,
  Loader2,
  Lock,
  RefreshCw,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { MathRenderer } from '@/components/common/MathRenderer';
import { InstantFeedbackCard } from '@/components/student/InstantFeedbackCard';
import { MissionReadOnlyReviewView } from '@/components/student/MissionReadOnlyReviewView';
import { MissionSummaryCard } from '@/components/student/MissionSummaryCard';
import {
  ProctoringWarningModal,
  type ActiveProctoringAlert,
} from '@/components/student/ProctoringWarningModal';
import {
  formatOfficialKeySummary,
  isAnswerComplete,
  QuestionRenderer,
} from '@/components/student/QuestionRenderer';
import { QuestionTimerBar } from '@/components/student/QuestionTimerBar';
import { StreakCelebrationOverlay } from '@/components/student/StreakCelebrationOverlay';
import { useStudentAuth } from '@/context/StudentAuthContext';
import { RPP_WEEK_TEMPLATES } from '@/data/rppSeed';
import {
  useMissionProctoring,
  type ImmediateProctoringEvent,
} from '@/hooks/useMissionProctoring';
import {
  clearLocalDraft,
  enqueueOfflineSubmission,
  findQueuedSubmission,
  loadLocalDraft,
  removeOfflineSubmission,
  saveLocalDraft,
} from '@/services/draftAutosave';
import { gasApi } from '@/services/gasApi';
import type {
  AdaptiveLevel,
  AnsweredQuestionReviewItem,
  IntegrityStatus,
  LogProctoringEventResponse,
  MissionCompletionSummary,
  MissionNumber,
  ProctoringEventType,
  SafeActiveQuestion,
  StudentAnswerValue,
  SubmitAnswerPayload,
  SubmitAnswerResponse,
} from '@/types';
import {
  triggerGrandFinaleFireworks,
  triggerMiniSpark,
  triggerStreakFireworks,
} from '@/utils/celebrationEffects';
import { formatMissionDisplayLabel } from '@/utils/scheduleGenerator';
import { getIntegrityStatus } from '@/utils/scoring';
import {
  playCorrectChime,
  playLevelUpFanfare,
  playProctoringAlert,
  playStreakFireworksSound,
  playWrongSoftTone,
  unlockAudio,
} from '@/utils/soundEngine';

const ADAPTIVE_LEVEL_RANK: Record<AdaptiveLevel, number> = {
  L1: 1,
  L2: 2,
  L3: 3,
};

interface AttemptMeta {
  attemptId: string;
  missionCode: string;
  weekNumber: number;
  missionNumber: MissionNumber;
  topicTitle: string;
  totalQuestions: number;
  currentAdaptiveLevel: AdaptiveLevel;
  violationCount: number;
  integrityStatus: IntegrityStatus;
  sessionInterruptedLogged: boolean;
  interruptedQuestionOrder: number | null;
}

export const StudentMissionArenaPage: React.FC = () => {
  const { weekNumber: wkParam, missionNumber: mParam } = useParams();
  const navigate = useNavigate();
  const { session, dashboard, patchGamification, refreshDashboard } = useStudentAuth();

  const weekNumber = Math.max(1, Math.min(15, Number(wkParam) || 1));
  const missionNumber = (
    [1, 2, 3, 4, 5, 6, 7].includes(Number(mParam)) ? Number(mParam) : 1
  ) as MissionNumber;
  const dailyModeStartWeek = dashboard?.configSnapshot.dailyModeStartWeek ?? 3;
  const missionDisplayLabel = formatMissionDisplayLabel(
    weekNumber,
    missionNumber,
    dailyModeStartWeek,
  );

  const [loading, setLoading] = useState<boolean>(true);
  const [fatalError, setFatalError] = useState<string | null>(null);

  const [arenaMode, setArenaMode] = useState<'ACTIVE' | 'SUMMARY' | 'REVIEW_ONLY'>('ACTIVE');
  const [attemptMeta, setAttemptMeta] = useState<AttemptMeta | null>(null);
  const [answeredHistory, setAnsweredHistory] = useState<AnsweredQuestionReviewItem[]>([]);
  const [activeQuestionOrder, setActiveQuestionOrder] = useState<number>(1);
  const [activeQuestion, setActiveQuestion] = useState<SafeActiveQuestion | null>(null);
  const [draftAnswer, setDraftAnswer] = useState<StudentAnswerValue | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  // Post-submit instant feedback (untuk soal yang baru saja dikunci)
  const [activeFeedback, setActiveFeedback] = useState<SubmitAnswerResponse | null>(null);
  const [lockedSnapshotQuestion, setLockedSnapshotQuestion] = useState<SafeActiveQuestion | null>(
    null,
  );
  const [lockedSnapshotAnswer, setLockedSnapshotAnswer] = useState<StudentAnswerValue | null>(null);
  const [completedSummary, setCompletedSummary] = useState<MissionCompletionSummary | null>(null);
  const [showCelebrationOverlay, setShowCelebrationOverlay] = useState<boolean>(false);

  // Navigasi inspeksi riwayat soal terdahulu yang terkunci (read-only)
  const [viewingHistoryOrder, setViewingHistoryOrder] = useState<number | null>(null);

  // Autosave, Offline Retry Queue, & Proctoring Notices
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [lastSavedAtISO, setLastSavedAtISO] = useState<string | null>(null);
  const [draftSavedNotice, setDraftSavedNotice] = useState<boolean>(false);
  const [pendingOfflinePayload, setPendingOfflinePayload] = useState<SubmitAnswerPayload | null>(
    null,
  );
  const [retryingOffline, setRetryingOffline] = useState<boolean>(false);
  const [proctoringAlert, setProctoringAlert] = useState<ActiveProctoringAlert | null>(null);
  const [softNotice, setSoftNotice] = useState<string | null>(null);

  const softNoticeTimeoutRef = useRef<number | null>(null);
  const fireworksCleanupRef = useRef<(() => void) | null>(null);
  const loadSeqRef = useRef<number>(0);
  const optimisticViolationCountRef = useRef<number>(0);
  const optimisticPointsRef = useRef<number>(session?.gamification.totalPoints ?? 0);
  const optimisticStreakRef = useRef<number>(session?.gamification.currentStreak ?? 0);
  const pendingProctorSyncsRef = useRef<number>(0);
  const dismissedProctorIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    return () => {
      fireworksCleanupRef.current?.();
      fireworksCleanupRef.current = null;
    };
  }, []);

  const launchMissionCelebration = useCallback((summary: MissionCompletionSummary) => {
    fireworksCleanupRef.current?.();
    const isPerfect =
      summary.isPerfectScore ??
      (summary.correctCount === summary.totalQuestions && summary.violationCount === 0);
    const isGrandFinale =
      isPerfect ||
      Boolean(summary.isWeeklyStreakMilestone) ||
      (summary.weeklyBonusEarned ?? 0) > 0;
    fireworksCleanupRef.current = isGrandFinale
      ? triggerGrandFinaleFireworks()
      : triggerStreakFireworks();
    playStreakFireworksSound();
    setShowCelebrationOverlay(true);
  }, []);

  const handleCloseCelebrationOverlay = useCallback(() => {
    fireworksCleanupRef.current?.();
    fireworksCleanupRef.current = null;
    setShowCelebrationOverlay(false);
  }, []);

  useEffect(() => {
    if (pendingProctorSyncsRef.current === 0 && session?.gamification) {
      optimisticPointsRef.current = session.gamification.totalPoints;
      optimisticStreakRef.current = session.gamification.currentStreak;
    }
  }, [session?.gamification]);

  const showSoftNotice = useCallback((msg: string) => {
    setSoftNotice(msg);
    if (softNoticeTimeoutRef.current) {
      window.clearTimeout(softNoticeTimeoutRef.current);
    }
    softNoticeTimeoutRef.current = window.setTimeout(() => {
      setSoftNotice(null);
    }, 5000);
  }, []);

  // ============================================================================
  // 1. BOOTSTRAP: startOrResumeMission (SERVER-AUTHORITATIVE AUTOSAVE & RESUME)
  // ============================================================================
  const loadMissionSession = useCallback(async () => {
    if (!session?.studentId) return;
    const mySeq = ++loadSeqRef.current;
    fireworksCleanupRef.current?.();
    fireworksCleanupRef.current = null;
    setShowCelebrationOverlay(false);
    setLoading(true);
    setFatalError(null);
    setActiveFeedback(null);
    setLockedSnapshotQuestion(null);
    setLockedSnapshotAnswer(null);
    setViewingHistoryOrder(null);

    const res = await gasApi.startOrResumeMission({
      studentId: session.studentId,
      weekNumber,
      missionNumber,
    });

    if (mySeq !== loadSeqRef.current) return;

    if (!res.ok || !res.data) {
      setFatalError(res.error ?? 'Gagal memuat sesi misi.');
      setLoading(false);
      return;
    }

    const data = res.data;
    optimisticViolationCountRef.current = data.violationCount;
    pendingProctorSyncsRef.current = 0;
    dismissedProctorIdsRef.current.clear();

    setAttemptMeta({
      attemptId: data.attemptId,
      missionCode: data.missionCode,
      weekNumber: data.weekNumber,
      missionNumber: data.missionNumber,
      topicTitle: data.topicTitle,
      totalQuestions: data.totalQuestions,
      currentAdaptiveLevel: data.currentAdaptiveLevel,
      violationCount: data.violationCount,
      integrityStatus: data.integrityStatus,
      sessionInterruptedLogged: Boolean(data.sessionInterruptedLogged),
      interruptedQuestionOrder: data.sessionInterruptedLogged ? data.currentQuestionOrder : null,
    });

    setAnsweredHistory(data.answeredHistory);

    // Kasus A: Misi sudah COMPLETED_* -> PAKSA MODE READ-ONLY REVIEW
    if (data.mode === 'REVIEW_ONLY') {
      setCompletedSummary(data.reviewSummary ?? null);
      setActiveQuestion(null);
      setArenaMode('REVIEW_ONLY');
      setLoading(false);
      return;
    }

    // Kasus B: NEW / RESUME -> Kunci pada currentQuestionOrder & activeQuestionId dari server
    setArenaMode('ACTIVE');
    setActiveQuestionOrder(data.currentQuestionOrder);
    setActiveQuestion(data.activeQuestion ?? null);
    setElapsedSeconds(data.elapsedSecondsFromServer ?? 0);
    setCompletedSummary(null);

    // Pulihkan Offline Queue bila sebelumnya terputus tepat saat menekan "Kunci Jawaban"
    const queued = findQueuedSubmission(data.attemptId, data.currentQuestionOrder);
    if (queued) {
      setDraftAnswer(queued.payload.studentAnswer);
      setPendingOfflinePayload(queued.payload);
    } else {
      // Pulihkan Local Draft Autosave (`draft_{attemptId}_q{order}`)
      const savedDraft = loadLocalDraft(data.attemptId, data.currentQuestionOrder);
      setDraftAnswer(savedDraft ? savedDraft.answer : null);
      if (savedDraft) {
        setDraftSavedNotice(true);
      }
    }

    setLoading(false);
  }, [session?.studentId, weekNumber, missionNumber]);

  useEffect(() => {
    void loadMissionSession();
  }, [loadMissionSession]);

  // ============================================================================
  // 2. STOPWATCH PER SOAL (BERHENTI SEKETIKA SAAT KUNCI JAWABAN DIKLIK)
  // ============================================================================
  const isTimerPaused =
    loading ||
    arenaMode !== 'ACTIVE' ||
    !activeQuestion ||
    submitting ||
    activeFeedback !== null ||
    pendingOfflinePayload !== null;

  useEffect(() => {
    if (isTimerPaused) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isTimerPaused]);

  // ============================================================================
  // 3. PROCTORING BROWSER (AKTIF HANYA SAAT SOAL AKTIF BELUM DIJAWAB)
  // ============================================================================
  const proctoringEnabled =
    !loading &&
    arenaMode === 'ACTIVE' &&
    Boolean(activeQuestion) &&
    activeFeedback === null &&
    !submitting &&
    pendingOfflinePayload === null;

  const handleImmediateViolation = useCallback(
    (event: ImmediateProctoringEvent) => {
      pendingProctorSyncsRef.current += 1;
      const vNum = optimisticViolationCountRef.current + 1;
      optimisticViolationCountRef.current = vNum;

      const penaltyStart = dashboard?.configSnapshot.proctorStreakPenaltyStart ?? 2;
      const pointDeductionCfg = dashboard?.configSnapshot.proctorPointDeduction ?? 15;
      const streakDeductionCfg = dashboard?.configSnapshot.proctorStreakDeduction ?? 1;

      let warningLevel: LogProctoringEventResponse['warningLevel'] = 'YELLOW_WARNING';
      let pointsDeducted = 0;
      let streakDeducted = 0;

      if (vNum >= 3) {
        warningLevel = 'CRITICAL_FLAG';
        pointsDeducted = Math.max(20, pointDeductionCfg + 5);
        streakDeducted = Math.max(2, streakDeductionCfg * 2);
      } else if (vNum >= penaltyStart) {
        warningLevel = 'RED_PENALTY';
        pointsDeducted = pointDeductionCfg;
        streakDeducted = streakDeductionCfg;
      }

      const updatedTotalPoints = Math.max(0, optimisticPointsRef.current - pointsDeducted);
      const updatedStreak = Math.max(0, optimisticStreakRef.current - streakDeducted);
      optimisticPointsRef.current = updatedTotalPoints;
      optimisticStreakRef.current = updatedStreak;

      const integrityStatus = getIntegrityStatus(vNum);
      const optimisticResponse: LogProctoringEventResponse = {
        eventId: event.clientEventId,
        violationCount: vNum,
        warningLevel,
        pointsDeducted,
        streakDeducted,
        updatedStreak,
        updatedTotalPoints,
        integrityStatus,
      };

      setAttemptMeta((prev) =>
        prev
          ? {
              ...prev,
              violationCount: vNum,
              integrityStatus,
            }
          : prev,
      );

      patchGamification({
        currentStreak: updatedStreak,
        totalPoints: updatedTotalPoints,
      });

      playProctoringAlert();

      setProctoringAlert({
        clientEventId: event.clientEventId,
        response: optimisticResponse,
        eventType: event.eventType,
        awayDurationSeconds: event.awayDurationSeconds,
        syncingServer: true,
      });
    },
    [dashboard?.configSnapshot, patchGamification],
  );

  const handleViolationLogged = useCallback(
    (
      response: LogProctoringEventResponse,
      meta: {
        eventType: ProctoringEventType;
        awayDurationSeconds: number;
        clientEventId?: string;
      },
    ) => {
      if (meta.clientEventId) {
        pendingProctorSyncsRef.current = Math.max(0, pendingProctorSyncsRef.current - 1);
      }

      // Sinkronkan angka otoritatif dari server begitu tidak ada antrean proctoring lain yang sedang terbang
      if (pendingProctorSyncsRef.current === 0) {
        optimisticViolationCountRef.current = response.violationCount;
        optimisticPointsRef.current = response.updatedTotalPoints;
        optimisticStreakRef.current = response.updatedStreak;

        setAttemptMeta((prev) =>
          prev
            ? {
                ...prev,
                violationCount: response.violationCount,
                integrityStatus: response.integrityStatus,
              }
            : prev,
        );

        patchGamification({
          currentStreak: response.updatedStreak,
          totalPoints: response.updatedTotalPoints,
        });
      }

      if (response.warningLevel !== 'SOFT') {
        if (meta.clientEventId && dismissedProctorIdsRef.current.has(meta.clientEventId)) {
          return;
        }
        setProctoringAlert((prev) => {
          if (meta.clientEventId && prev) {
            if (prev.clientEventId === meta.clientEventId) {
              return {
                ...prev,
                response,
                syncingServer: false,
              };
            }
            // Jangan menimpa peringatan baru yang lebih mutakhir
            return prev;
          }
          return {
            clientEventId: meta.clientEventId,
            response,
            eventType: meta.eventType,
            awayDurationSeconds: meta.awayDurationSeconds,
            syncingServer: false,
          };
        });
      }
    },
    [patchGamification],
  );

  const handleAcknowledgeProctoring = useCallback(() => {
    setProctoringAlert((prev) => {
      if (prev?.clientEventId) {
        dismissedProctorIdsRef.current.add(prev.clientEventId);
      }
      return null;
    });
  }, []);

  useMissionProctoring({
    enabled: proctoringEnabled,
    attemptId: attemptMeta?.attemptId ?? null,
    studentId: session?.studentId ?? null,
    missionCode: attemptMeta?.missionCode ?? null,
    graceSeconds: dashboard?.configSnapshot.proctorGraceSeconds ?? 2,
    onImmediateViolation: handleImmediateViolation,
    onViolationLogged: handleViolationLogged,
    onSoftNotice: showSoftNotice,
  });

  // ============================================================================
  // 4. LOCAL DRAFT AUTOSAVE (`draft_{attemptId}_q{order}`)
  // ============================================================================
  const handleAnswerChange = (nextAnswer: StudentAnswerValue) => {
    setDraftAnswer(nextAnswer);
    if (attemptMeta) {
      saveLocalDraft(attemptMeta.attemptId, activeQuestionOrder, nextAnswer);
      setDraftSavedNotice(true);
    }
  };

  // ============================================================================
  // 5. SUBMIT ANSWER + OFFLINE RETRY QUEUE (IDEMPOTENT)
  // ============================================================================
  const applySuccessfulSubmission = useCallback(
    (
      data: SubmitAnswerResponse,
      submittedQuestion: SafeActiveQuestion,
      submittedAnswer: StudentAnswerValue,
      attemptId: string,
    ) => {
      removeOfflineSubmission(attemptId, data.questionOrder);
      clearLocalDraft(attemptId, data.questionOrder);
      setPendingOfflinePayload(null);
      setDraftSavedNotice(false);
      setLastSavedAtISO(data.savedAtISO);
      setLockedSnapshotQuestion(submittedQuestion);
      setLockedSnapshotAnswer(submittedAnswer);
      setActiveFeedback(data);
      setElapsedSeconds(data.timeSpentSeconds);

      setAttemptMeta((prev) =>
        prev
          ? {
              ...prev,
              currentAdaptiveLevel: data.nextAdaptiveLevel,
            }
          : prev,
      );

      // Masukkan ke riwayat terkunci (tanpa duplikasi)
      const recordedItem: AnsweredQuestionReviewItem = {
        questionOrder: data.questionOrder,
        question: submittedQuestion,
        studentAnswer: submittedAnswer,
        correctAnswer: data.correctAnswer,
        explanationLatex: data.explanationLatex,
        isCorrect: data.isCorrect,
        levelServed: submittedQuestion.level,
        timeSpentSeconds: data.timeSpentSeconds,
        isOvertime: data.isOvertime,
        answeredAtISO: data.savedAtISO,
      };
      setAnsweredHistory((prev) => {
        const filtered = prev.filter((item) => item.questionOrder !== recordedItem.questionOrder);
        return [...filtered, recordedItem].sort((a, b) => a.questionOrder - b.questionOrder);
      });

      // Efek suara & percikan kembang api ringan per soal (abaikan saat recovery idempoten)
      if (!data.alreadyRecorded) {
        const leveledUp =
          ADAPTIVE_LEVEL_RANK[data.nextAdaptiveLevel] >
          ADAPTIVE_LEVEL_RANK[data.previousAdaptiveLevel];
        if (data.isCorrect) {
          triggerMiniSpark();
          if (leveledUp) {
            playLevelUpFanfare();
          } else {
            playCorrectChime();
          }
        } else {
          playWrongSoftTone();
        }
      }

      // Jika soal ke-5 tuntas -> sinkronkan HUD & Dashboard
      if (data.missionCompleted && data.missionSummary) {
        setCompletedSummary(data.missionSummary);
        patchGamification({
          currentStreak: data.missionSummary.streakAfter,
          bestStreak: data.missionSummary.bestStreakAfter,
          totalPoints: data.missionSummary.totalPointsAfter,
          lastCompletedMissionId: data.missionSummary.missionCode,
        });
        void refreshDashboard();
      }
    },
    [patchGamification, refreshDashboard],
  );

  const dispatchSubmissionPayload = useCallback(
    async (
      payload: SubmitAnswerPayload,
      questionSnapshot: SafeActiveQuestion,
      isRetry: boolean = false,
    ) => {
      if (isRetry) {
        setRetryingOffline(true);
      } else {
        setSubmitting(true);
      }

      const res = await gasApi.submitAnswer(payload);

      if (isRetry) {
        setRetryingOffline(false);
      } else {
        setSubmitting(false);
      }

      // Sukses normal ATAU idempotent recovery (jawaban sebenarnya sudah tercatat di server)
      if ((res.ok && res.data) || (res.error === 'ERR_ALREADY_ANSWERED' && res.data?.alreadyRecorded)) {
        applySuccessfulSubmission(
          res.data!,
          questionSnapshot,
          payload.studentAnswer,
          payload.attemptId,
        );
        return;
      }

      // Misi sudah dikunci -> paksa reload ke REVIEW_ONLY
      if (res.error === 'ERR_MISSION_LOCKED') {
        removeOfflineSubmission(payload.attemptId, payload.questionOrder);
        setPendingOfflinePayload(null);
        await loadMissionSession();
        return;
      }

      // Koneksi putus -> masukkan ke Offline Retry Queue
      if (res.error === 'NETWORK_ERROR') {
        enqueueOfflineSubmission(payload);
        setPendingOfflinePayload(payload);
        return;
      }

      showSoftNotice(`Gagal menyimpan jawaban (${res.error ?? 'Error'}). Mencoba ulang...`);
      enqueueOfflineSubmission(payload);
      setPendingOfflinePayload(payload);
    },
    [applySuccessfulSubmission, loadMissionSession, showSoftNotice],
  );

  const handleLockAnswer = () => {
    if (!attemptMeta || !activeQuestion || !session?.studentId || draftAnswer === null) return;
    if (!isAnswerComplete(activeQuestion, draftAnswer)) return;

    unlockAudio();

    const payload: SubmitAnswerPayload = {
      attemptId: attemptMeta.attemptId,
      studentId: session.studentId,
      questionId: activeQuestion.questionId,
      questionOrder: activeQuestionOrder,
      studentAnswer: draftAnswer,
      clientTimeSpentSeconds: Math.max(1, elapsedSeconds),
    };

    void dispatchSubmissionPayload(payload, activeQuestion, false);
  };

  // Auto-retry saat koneksi kembali online atau interval 4 detik
  useEffect(() => {
    if (!pendingOfflinePayload || !activeQuestion) return;

    const retryNow = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      void dispatchSubmissionPayload(pendingOfflinePayload, activeQuestion, true);
    };

    window.addEventListener('online', retryNow);
    const intervalId = window.setInterval(retryNow, 4000);
    return () => {
      window.removeEventListener('online', retryNow);
      window.clearInterval(intervalId);
    };
  }, [pendingOfflinePayload, activeQuestion, dispatchSubmissionPayload]);

  // ============================================================================
  // 6. LANJUT SOAL BERIKUTNYA / RINGKASAN MISI
  // ============================================================================
  const handleNextAfterFeedback = () => {
    if (!activeFeedback || !attemptMeta) return;

    if (activeFeedback.missionCompleted && activeFeedback.missionSummary) {
      const summary = activeFeedback.missionSummary;
      setCompletedSummary(summary);
      setActiveFeedback(null);
      setActiveQuestion(null);
      setArenaMode('SUMMARY');

      const shouldCelebrate =
        summary.submissionStatus === 'COMPLETED_ON_TIME' ||
        Boolean(summary.streakIncreased) ||
        Boolean(summary.isPerfectScore) ||
        Boolean(summary.isWeeklyStreakMilestone);
      if (shouldCelebrate) {
        launchMissionCelebration(summary);
      }
      return;
    }

    if (activeFeedback.nextQuestion && activeFeedback.nextQuestionOrder) {
      const nextOrder = activeFeedback.nextQuestionOrder;
      setActiveQuestionOrder(nextOrder);
      setActiveQuestion(activeFeedback.nextQuestion);
      setActiveFeedback(null);
      setLockedSnapshotQuestion(null);
      setLockedSnapshotAnswer(null);
      setViewingHistoryOrder(null);
      setElapsedSeconds(0);

      const nextDraft = loadLocalDraft(attemptMeta.attemptId, nextOrder);
      setDraftAnswer(nextDraft ? nextDraft.answer : null);
      setDraftSavedNotice(Boolean(nextDraft));
    }
  };

  // ============================================================================
  // RENDER STATES
  // ============================================================================

  if (loading) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-sm font-bold">
          Menyiapkan Arena Misi &amp; Menyinkronkan Autosave Server...
        </p>
      </div>
    );
  }

  if (fatalError) {
    const isNotScheduled = fatalError === 'MISSION_NOT_SCHEDULED';
    const isNoQuestions = fatalError === 'NO_QUESTIONS_AVAILABLE';
    const isLockedTime = fatalError === 'MISSION_LOCKED_TIME';
    const weekTemplate = RPP_WEEK_TEMPLATES[Math.max(0, Math.min(14, weekNumber - 1))];
    const topicLabel = weekTemplate?.title ?? `Week ${weekNumber}`;

    if (isNotScheduled) {
      return (
        <div className="mx-auto max-w-xl rounded-3xl border border-indigo-200 bg-white p-7 text-center shadow-sm sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <CalendarClock className="h-7 w-7" />
          </div>
          <span className="mt-3 inline-block rounded-full bg-indigo-50 px-3 py-1 font-mono text-[11px] font-extrabold text-indigo-700">
            Week {weekNumber} · {missionDisplayLabel}
          </span>
          <h1 className="mt-3 text-lg font-extrabold text-slate-900 sm:text-xl">
            Misi Ini Belum Dijadwalkan oleh Tutormu
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
            Topik <strong>{topicLabel}</strong> belum diatur jadwal bukanya oleh tutor. Setiap misi
            TKA dibuka secara bertahap mengikuti alur belajar mingguan agar kamu bisa menuntaskan
            materi sebelumnya dengan kuat tanpa terburu-buru.
          </p>

          <div className="mt-5 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-left text-xs text-slate-700">
            <p className="font-extrabold text-indigo-950">
              Sambil menunggu jadwal misi ini dibuka, kamu bisa:
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 leading-relaxed text-slate-600">
              <li>
                Membuka kembali <strong>Review Pembahasan</strong> misi minggu sebelumnya yang sudah
                tuntas untuk mengokohkan konsep dasar.
              </li>
              <li>
                Mencatat ulang pola soal atau rumus yang sebelumnya masih keliru atau memakan waktu
                lebih dari 150 detik.
              </li>
              <li>
                Menanyakan ke tutormu apabila sesi belajar <strong>{topicLabel}</strong> sudah
                berlangsung agar jadwalnya segera diaktifkan.
              </li>
            </ul>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link
              to="/student"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-navy px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-navyDark"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Dashboard
            </Link>
          </div>
        </div>
      );
    }

    if (isNoQuestions) {
      return (
        <div className="mx-auto max-w-xl rounded-3xl border border-amber-200 bg-white p-7 text-center shadow-sm sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <BookOpenCheck className="h-7 w-7" />
          </div>
          <span className="mt-3 inline-block rounded-full bg-amber-50 px-3 py-1 font-mono text-[11px] font-extrabold text-amber-800">
            Week {weekNumber} · {missionDisplayLabel}
          </span>
          <h1 className="mt-3 text-lg font-extrabold text-slate-900 sm:text-xl">
            Soal Materi Week {weekNumber} Sedang Disiapkan Tutor
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
            Bank soal adaptif (L1–L3) untuk topik <strong>{topicLabel}</strong> belum tersedia di
            sistem. Agar latihanmu tetap akurat dan sesuai kurikulum minggu ini, sistem sengaja
            tidak menarik soal dari minggu lain.
          </p>

          <div className="mt-5 rounded-2xl border border-amber-100 bg-amber-50/70 p-4 text-left text-xs text-amber-950">
            <p className="font-extrabold">Apa yang bisa kamu lakukan sekarang?</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 leading-relaxed text-amber-900">
              <li>
                Ulangi kembali catatan konsep inti &amp; contoh soal materi{' '}
                <strong>{topicLabel}</strong>.
              </li>
              <li>
                Buka kembali pembahasan soal minggu sebelumnya melalui Dashboard agar ritme
                belajarmu tetap terjaga.
              </li>
              <li>
                Kabari tutormu bahwa soal Week {weekNumber} belum aktif, lalu tekan{' '}
                <strong>Cek Lagi</strong> setelah tutor memasukkannya.
              </li>
            </ul>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link
              to="/student"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-navy px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-navyDark"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Dashboard
            </Link>
            <button
              type="button"
              onClick={() => void loadMissionSession()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              <RefreshCw className="h-4 w-4" />
              Cek Lagi
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
            isLockedTime ? 'bg-slate-100 text-slate-600' : 'bg-rose-50 text-rose-600'
          }`}
        >
          {isLockedTime ? <Lock className="h-7 w-7" /> : <AlertCircle className="h-7 w-7" />}
        </div>
        <h1 className="mt-4 text-lg font-extrabold text-slate-900">
          {isLockedTime
            ? 'Misi Ini Belum Memasuki Jadwal Buka'
            : 'Gagal Memuat Sesi Misi'}
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
          {isLockedTime
            ? `Week ${weekNumber} · ${missionDisplayLabel} (${topicLabel}) masih terkunci sesuai jadwal yang diatur tutormu. Pantau hitung mundurnya di Mini Activity Grid dan gunakan waktu ini untuk mengulang catatan materi sebelumnya.`
            : `Terjadi kendala saat menghubungi server (${fatalError}).`}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link
            to="/student"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-navy px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-navyDark"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Dashboard
          </Link>
          {!isLockedTime && (
            <button
              type="button"
              onClick={() => void loadMissionSession()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" />
              Coba Lagi
            </button>
          )}
        </div>
      </div>
    );
  }

  // MODE READ-ONLY REVIEW (Otomatis saat misi sudah COMPLETED_*)
  if (arenaMode === 'REVIEW_ONLY' && attemptMeta) {
    return (
      <MissionReadOnlyReviewView
        missionCode={attemptMeta.missionCode}
        weekNumber={attemptMeta.weekNumber}
        missionNumber={attemptMeta.missionNumber}
        topicTitle={attemptMeta.topicTitle}
        summary={completedSummary ?? undefined}
        items={answeredHistory}
        dailyModeStartWeek={dailyModeStartWeek}
      />
    );
  }

  // MODE SUMMARY (Setelah klik "Lihat Ringkasan Misi" pada Soal ke-5)
  if (arenaMode === 'SUMMARY' && attemptMeta && completedSummary) {
    const isOnTime = completedSummary.submissionStatus === 'COMPLETED_ON_TIME';
    const summaryMissionLabel = formatMissionDisplayLabel(
      completedSummary.weekNumber,
      completedSummary.missionNumber,
      dailyModeStartWeek,
    );
    const newStreak = completedSummary.newStreak ?? completedSummary.streakAfter;
    const previousStreak =
      completedSummary.previousStreak ?? Math.max(0, newStreak - (isOnTime ? 1 : 0));
    const isPerfectScore =
      completedSummary.isPerfectScore ??
      (completedSummary.correctCount === completedSummary.totalQuestions &&
        completedSummary.violationCount === 0);
    const isWeeklyStreakMilestone =
      Boolean(completedSummary.isWeeklyStreakMilestone) ||
      (completedSummary.weeklyBonusEarned ?? 0) > 0;

    return (
      <div className="mx-auto max-w-3xl">
        <MissionSummaryCard
          topicTitle={attemptMeta.topicTitle}
          summary={completedSummary}
          dailyModeStartWeek={dailyModeStartWeek}
          onReplayCelebration={
            isOnTime ? () => launchMissionCelebration(completedSummary) : undefined
          }
          onOpenFullReview={() => setArenaMode('REVIEW_ONLY')}
          onBackToDashboard={() => navigate('/student')}
        />
        <StreakCelebrationOverlay
          data={
            showCelebrationOverlay
              ? {
                  missionCode: completedSummary.missionCode,
                  weekNumber: completedSummary.weekNumber,
                  missionLabel: summaryMissionLabel,
                  previousStreak,
                  newStreak,
                  pointsEarned: completedSummary.pointsEarned,
                  totalPointsAfter: completedSummary.totalPointsAfter,
                  perfectBonusEarned: completedSummary.perfectBonusEarned,
                  streakMilestoneBonusEarned: completedSummary.streakMilestoneBonusEarned,
                  weeklyBonusEarned: completedSummary.weeklyBonusEarned ?? 0,
                  isPerfectScore,
                  isWeeklyStreakMilestone,
                  scorePercent: completedSummary.scorePercent,
                }
              : null
          }
          onClose={handleCloseCelebrationOverlay}
        />
      </div>
    );
  }

  // MODE ACTIVE MISSION ARENA
  if (!attemptMeta) return null;

  const viewedHistoryItem =
    viewingHistoryOrder !== null
      ? answeredHistory.find((h) => h.questionOrder === viewingHistoryOrder) ?? null
      : null;

  const displayedQuestion = activeFeedback ? lockedSnapshotQuestion : activeQuestion;
  const displayedAnswer = activeFeedback ? lockedSnapshotAnswer : draftAnswer;
  const canSubmit =
    Boolean(activeQuestion) &&
    !activeFeedback &&
    !submitting &&
    !pendingOfflinePayload &&
    isAnswerComplete(activeQuestion!, draftAnswer);

  const targetSec = dashboard?.configSnapshot.targetSecondsPerQuestion ?? 150;
  const activeMissionLabel = formatMissionDisplayLabel(
    attemptMeta.weekNumber,
    attemptMeta.missionNumber,
    dailyModeStartWeek,
  );

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* Top Arena Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <div className="flex items-center gap-3">
          <Link
            to="/student"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Dashboard
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md bg-brand-navy px-2 py-0.5 font-mono text-[11px] font-extrabold text-white">
                {attemptMeta.missionCode}
              </span>
              <span className="text-xs font-extrabold text-slate-900">
                Week {attemptMeta.weekNumber} · {activeMissionLabel}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">{attemptMeta.topicTitle}</p>
          </div>
        </div>

        {/* Right Status Badges: Cloud Autosave + Proctoring Focus */}
        <div className="flex flex-wrap items-center gap-2">
          {lastSavedAtISO ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-emerald-700">
              <Cloud className="h-3.5 w-3.5" />
              Progres Tersimpan Otomatis
            </span>
          ) : draftSavedNotice ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-[11px] font-bold text-sky-700">
              <Cloud className="h-3.5 w-3.5" />
              Draft Lokal Tersimpan
            </span>
          ) : null}

          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
              proctoringEnabled
                ? attemptMeta.violationCount === 0
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : attemptMeta.violationCount < 3
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-slate-200 bg-slate-100 text-slate-500'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {proctoringEnabled
              ? `Fokus Aktif (${attemptMeta.violationCount} pelang.)`
              : 'Proctoring Dijeda'}
          </span>
        </div>
      </div>

      {/* SESSION_INTERRUPTED Notice (jika siswa reload / tutup tab saat soal aktif > 5 detik) */}
      {attemptMeta.sessionInterruptedLogged && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            <strong>Sesi Dilanjutkan dari Autosave Server:</strong> Halaman terdeteksi dimuat ulang
            saat Soal ke-{attemptMeta.interruptedQuestionOrder ?? activeQuestionOrder} sedang aktif.
            Soal yang sama &amp; timer aktual dilanjutkan otomatis, dan tercatat sebagai{' '}
            <code>SESSION_INTERRUPTED</code> di log proctoring.
          </p>
        </div>
      )}

      {/* Soft Proctoring / Copy Block Toast */}
      {softNotice && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>{softNotice}</span>
        </div>
      )}

      {/* Offline Retry Queue Banner */}
      {pendingOfflinePayload && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-950">
          <div className="flex items-center gap-2.5">
            <CloudOff className="h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-extrabold">
                Menyimpan jawaban... Mencoba ulang otomatis
              </p>
              <p className="text-[11px] font-medium text-amber-800">
                Jawaban Soal ke-{pendingOfflinePayload.questionOrder} aman di antrean lokal dan
                akan terkirim otomatis begitu koneksi kembali (Idempotency Key aktif).
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={retryingOffline}
            onClick={() => {
              if (activeQuestion) {
                void dispatchSubmissionPayload(pendingOfflinePayload, activeQuestion, true);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-amber-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${retryingOffline ? 'animate-spin' : ''}`} />
            Coba Kirim Sekarang
          </button>
        </div>
      )}

      {/* 5-Question Stepper Bar (Locked Read-Only History + Active Question) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          {Array.from({ length: attemptMeta.totalQuestions }, (_, idx) => {
            const order = idx + 1;
            const hist = answeredHistory.find((h) => h.questionOrder === order);
            const isCurrent = order === activeQuestionOrder;
            const isViewingThisHistory = viewingHistoryOrder === order;

            if (hist && (!isCurrent || activeFeedback === null)) {
              return (
                <button
                  key={order}
                  type="button"
                  onClick={() => setViewingHistoryOrder(isViewingThisHistory ? null : order)}
                  title={`Lihat ulang pembahasan Soal ${order} (Terkunci / Read-Only)`}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                    isViewingThisHistory
                      ? 'border-brand-navy bg-brand-navy text-white ring-2 ring-indigo-300'
                      : hist.isCorrect
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                  }`}
                >
                  <Lock className="h-3 w-3 opacity-80" />
                  <span>Soal {order}</span>
                  {hist.isCorrect ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                </button>
              );
            }

            if (isCurrent) {
              return (
                <button
                  key={order}
                  type="button"
                  onClick={() => setViewingHistoryOrder(null)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-1.5 text-xs font-extrabold transition ${
                    viewingHistoryOrder === null
                      ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                      : 'border-indigo-400 bg-indigo-50 text-indigo-800'
                  }`}
                >
                  <span>Soal {order}</span>
                  <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px]">Aktif</span>
                </button>
              );
            }

            return (
              <span
                key={order}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-400"
              >
                Soal {order}
              </span>
            );
          })}
        </div>

        <span className="text-xs font-bold text-slate-500">
          Level Aktif:{' '}
          <strong className="text-indigo-700">{attemptMeta.currentAdaptiveLevel}</strong>
        </span>
      </div>

      {/* VIEWING LOCKED PREVIOUS QUESTION HISTORY (READ-ONLY) */}
      {viewedHistoryItem ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-300 bg-slate-100 px-4 py-3 text-xs font-bold text-slate-800">
            <span className="inline-flex items-center gap-2">
              <Lock className="h-4 w-4 text-slate-600" />
              Riwayat Soal ke-{viewedHistoryItem.questionOrder} (Terkunci Permanen — Jawaban tidak
              dapat diubah)
            </span>
            <button
              type="button"
              onClick={() => setViewingHistoryOrder(null)}
              className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-indigo-700"
            >
              Kembali ke Soal Aktif (Soal {activeQuestionOrder})
            </button>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-5 sm:p-6">
            <QuestionRenderer
              question={viewedHistoryItem.question}
              value={viewedHistoryItem.studentAnswer}
              readOnly
              revealedCorrectAnswer={viewedHistoryItem.correctAnswer}
            />

            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-navy">
                  <BookOpenCheck className="h-4 w-4 text-indigo-600" />
                  Pembahasan Soal {viewedHistoryItem.questionOrder}
                </span>
                <span className="text-xs font-bold text-emerald-700">
                  Kunci:{' '}
                  {formatOfficialKeySummary(
                    viewedHistoryItem.question,
                    viewedHistoryItem.correctAnswer,
                  )}
                </span>
              </div>
              <MathRenderer text={viewedHistoryItem.explanationLatex} className="text-sm text-slate-800" />
            </div>
          </div>
        </div>
      ) : (
        /* ACTIVE QUESTION WORKSPACE */
        <>
          {/* Server-Synced Stopwatch & Visual Pace Bar */}
          <QuestionTimerBar
            elapsedSeconds={elapsedSeconds}
            targetSeconds={targetSec}
            paused={isTimerPaused}
          />

          {/* Question Card */}
          {displayedQuestion && (
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-extrabold text-brand-navy sm:text-base">
                  Soal ke-{activeQuestionOrder} dari {attemptMeta.totalQuestions}
                </h2>
                <span className="text-xs font-semibold text-slate-400">
                  {activeFeedback
                    ? 'Jawaban Terkunci'
                    : 'Pilih jawaban lalu klik "Kunci Jawaban"'}
                </span>
              </div>

              <QuestionRenderer
                question={displayedQuestion}
                value={displayedAnswer}
                onChange={activeFeedback ? undefined : handleAnswerChange}
                readOnly={Boolean(activeFeedback) || submitting || Boolean(pendingOfflinePayload)}
                revealedCorrectAnswer={activeFeedback ? activeFeedback.correctAnswer : undefined}
                protectedFromCopy={!activeFeedback}
              />

              {/* Submit / Lock Answer Footer (hanya tampil sebelum jawaban dikunci) */}
              {!activeFeedback && (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                  <p className="text-xs text-slate-500">
                    {activeQuestion?.questionType === 'KATEGORI'
                      ? 'Tombol Kunci Jawaban aktif setelah seluruh baris tabel terisi.'
                      : 'Jawaban yang sudah dikunci tidak dapat diubah & pembahasan langsung muncul.'}
                  </p>
                  <button
                    type="button"
                    disabled={!canSubmit}
                    onClick={handleLockAnswer}
                    className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Memvalidasi &amp; Menyimpan...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Kunci Jawaban
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Instant Feedback + Step-by-Step KaTeX Explanation */}
          {activeFeedback && lockedSnapshotQuestion && (
            <InstantFeedbackCard
              question={lockedSnapshotQuestion}
              feedback={activeFeedback}
              onNext={handleNextAfterFeedback}
            />
          )}
        </>
      )}

      {/* Proctoring Escalation Modal */}
      <ProctoringWarningModal
        alert={proctoringAlert}
        onAcknowledge={handleAcknowledgeProctoring}
      />
    </div>
  );
};
