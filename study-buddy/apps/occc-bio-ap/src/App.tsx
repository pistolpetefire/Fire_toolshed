import { Routes, Route } from 'react-router-dom';
import { ProgressProvider } from './context/ProgressContext';
import { Layout } from './components/layout/Layout';
import { Dashboard } from './pages/Dashboard';
import { Syllabus } from './pages/Syllabus';
import { UnitsList } from './pages/UnitsList';
import { UnitDetail } from './pages/UnitDetail';
import { SystemsList } from './pages/SystemsList';
import { SystemDetail } from './pages/SystemDetail';
import { Flashcards } from './pages/Flashcards';
import { Quizzes } from './pages/Quizzes';
import { QuizSession, ExamPrep } from './pages/QuizSession';
import { Exam1Guide } from './pages/Exam1Guide';
import { Exam2Guide } from './pages/Exam2Guide';
import { Exam4Guide } from './pages/Exam4Guide';
import { Exam5Guide } from './pages/Exam5Guide';
import { Exam3Guide } from './pages/Exam3Guide';
import { BoneLabGuide } from './pages/BoneLabGuide';
import { BoneLabCards } from './pages/BoneLabCards';
import { FillLeadersQuiz } from './pages/FillLeadersQuiz';
import { HistologyLabQuiz, LabExamRun } from './pages/HistologyLabQuiz';
import { Unit34Lab } from './pages/Unit34Lab';
import { Atlas } from './pages/Atlas';
import { AtlasDetail } from './pages/AtlasDetail';
import { Settings } from './pages/Settings';
import { NotFound } from './pages/NotFound';

/**
 * OCCC BIO 1314 Fall 2026 (Senter) — Anatomy Hub
 * Mounted by Study Buddy at /classes/occc-bio-ap/*
 * Hub owns the single top-level router; this file only exports Routes.
 */
export default function OcccBioApApp() {
  return (
    <ProgressProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="syllabus" element={<Syllabus />} />
          <Route path="units" element={<UnitsList />} />
          <Route path="units/:unitId" element={<UnitDetail />} />
          <Route path="systems" element={<SystemsList />} />
          <Route path="systems/:systemId" element={<SystemDetail />} />
          <Route path="flashcards" element={<Flashcards />} />
          <Route path="quizzes" element={<Quizzes />} />
          <Route path="quizzes/exam/1/guide" element={<Exam1Guide />} />
          <Route path="quizzes/exam/2/guide" element={<Exam2Guide />} />
          <Route path="quizzes/exam/3/guide" element={<Exam3Guide />} />
          <Route path="quizzes/exam/4/guide" element={<Exam4Guide />} />
          <Route path="quizzes/exam/5/guide" element={<Exam5Guide />} />
          <Route path="quizzes/exam/3/bone-lab" element={<BoneLabGuide />} />
          <Route path="quizzes/exam/3/bone-lab/cards" element={<BoneLabCards />} />
          <Route path="quizzes/exam/2/cell-leaders" element={<FillLeadersQuiz />} />
          <Route path="quizzes/exam/2/lab" element={<Unit34Lab />} />
          <Route path="quizzes/exam/2/lab/:bankId" element={<LabExamRun />} />
          <Route path="quizzes/exam/2/histology-lab" element={<HistologyLabQuiz />} />
          <Route path="quizzes/exam/:blockId" element={<ExamPrep />} />
          <Route path="quizzes/:quizType" element={<QuizSession />} />
          <Route path="atlas" element={<Atlas />} />
          <Route path="atlas/:structureId" element={<AtlasDetail />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </ProgressProvider>
  );
}
