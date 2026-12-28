import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { StudentLayout } from '@/components/layout/StudentLayout';
import { TutorLayout } from '@/components/layout/TutorLayout';
import { StudentAuthProvider } from '@/context/StudentAuthContext';
import { TutorProvider } from '@/context/TutorContext';
import { LandingPage } from '@/pages/LandingPage';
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
      {/* Portal Selection Landing */}
      <Route path="/" element={<LandingPage />} />

      {/* Portal Tutor Routes (/tutor/*) */}
      <Route
        path="/tutor"
        element={
          <TutorProvider>
            <TutorLayout />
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

      {/* Portal Web Master Siswa Routes (/student/*) */}
      <Route
        path="/student/*"
        element={
          <StudentAuthProvider>
            <Routes>
              <Route path="login" element={<StudentLoginPage />} />
              <Route element={<StudentLayout />}>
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
              <Route path="*" element={<Navigate to="/student" replace />} />
            </Routes>
          </StudentAuthProvider>
        }
      />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default App;
