import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { StudentLayout } from '@/components/layout/StudentLayout';
import { TutorLayout } from '@/components/layout/TutorLayout';
import { TutorAuthGate } from '@/components/tutor/TutorAuthGate';
import { StudentAuthProvider } from '@/context/StudentAuthContext';
import { TutorProvider } from '@/context/TutorContext';
import { StudentDashboardPage } from '@/pages/student/StudentDashboardPage';
import { StudentLoginPage } from '@/pages/student/StudentLoginPage';
import { StudentMissionArenaPage } from '@/pages/student/StudentMissionArenaPage';
import { StudentMissionReviewPage } from '@/pages/student/StudentMissionReviewPage';
import { TutorCarryOverPage } from '@/pages/tutor/TutorCarryOverPage';
import { TutorDashboardPage } from '@/pages/tutor/TutorDashboardPage';
import { TutorReportGeneratorPage } from '@/pages/tutor/TutorReportGeneratorPage';
import { TutorSchedulePage } from '@/pages/tutor/TutorSchedulePage';
import { TutorWorkspacePage } from '@/pages/tutor/TutorWorkspacePage';

export const App: React.FC = () => {
  return (
    <Routes>
      {/* Portal Tutor Terkunci PIN (/tutor/*) */}
      <Route
        path="/tutor"
        element={
          <TutorProvider>
            <TutorAuthGate>
              <TutorLayout />
            </TutorAuthGate>
          </TutorProvider>
        }
      >
        <Route index element={<TutorDashboardPage />} />
        <Route path="dashboard" element={<Navigate to="/tutor" replace />} />
        <Route path="schedule" element={<TutorSchedulePage />} />
        <Route path="rpp" element={<TutorWorkspacePage />} />
        <Route path="rpp/:weekNumber" element={<TutorWorkspacePage />} />
        <Route path="workspace" element={<Navigate to="/tutor/rpp" replace />} />
        <Route path="workspace/:weekNumber" element={<Navigate to="/tutor/rpp" replace />} />
        <Route path="carry-over" element={<TutorCarryOverPage />} />
        <Route path="reports" element={<TutorReportGeneratorPage />} />
      </Route>

      {/* Halaman Utama & Portal Web Master Siswa (Langsung Login PIN Pribadi — Tanpa Info Tutor/Teman) */}
      <Route
        path="/*"
        element={
          <StudentAuthProvider>
            <Routes>
              <Route index element={<StudentLoginPage />} />
              <Route path="student/login" element={<StudentLoginPage />} />
              <Route path="student" element={<StudentLayout />}>
                <Route index element={<StudentDashboardPage />} />
                <Route path="dashboard" element={<Navigate to="/student" replace />} />
                <Route
                  path="mission/:weekNumber/:missionNumber"
                  element={<StudentMissionArenaPage />}
                />
                <Route
                  path="review/:weekNumber/:missionNumber"
                  element={<StudentMissionReviewPage />}
                />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </StudentAuthProvider>
        }
      />
    </Routes>
  );
};

export default App;
