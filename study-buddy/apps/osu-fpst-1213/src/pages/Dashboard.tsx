import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { p } from '../basePath';
import {
  Flame,
  Target,
  Layers,
  ArrowRight,
  BookOpen,
  GraduationCap,
  AlertTriangle,
  ListChecks,
} from 'lucide-react';
import { useProgressContext } from '../context/ProgressContext';
import {
  computeOverallProgress,
  getWeakAreas,
  getDueCardCount,
  getRecommendedUnitId,
} from '../lib/progress';
import { COURSE_GOAL, courseUnits } from '../data/courseUnits';
import { COURSE, DISCLAIMER } from '../data/syllabus';
import { finalQuestions } from '../data/finalBank';

export function Dashboard() {
  const { progress } = useProgressContext();
  const overall = computeOverallProgress(progress);
  const dueCards = getDueCardCount(progress);
  const weak = getWeakAreas(progress);
  const recentQuizzes = progress.quizHistory.slice(0, 3);
  const nextUnitId = getRecommendedUnitId(progress);
  const nextUnit = courseUnits.find((u) => u.id === nextUnitId);
  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-orange-600 via-orange-700 to-slate-900 p-6 text-white shadow-glow sm:p-8">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
        <div className="relative">
          <p className="text-sm font-medium text-orange-100">
            {COURSE.code} · {COURSE.term} · {COURSE.school}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Welcome back, {progress.displayName}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-orange-100 sm:text-base">{COURSE_GOAL}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <StatPill icon={<Flame className="h-4 w-4 text-orange-300" />} label="Study streak" value={`${progress.streak.current} day${progress.streak.current === 1 ? '' : 's'}`} />
            <StatPill icon={<Target className="h-4 w-4 text-lime-200" />} label="Questions" value={String(finalQuestions.length)} />
            <StatPill icon={<BookOpen className="h-4 w-4 text-orange-100" />} label="Overall" value={`${overall}%`} />
            <StatPill icon={<Layers className="h-4 w-4 text-amber-200" />} label="Cards due" value={String(dueCards)} highlight={dueCards > 0} />
          </div>
        </div>
      </section>

      <section className="card border-amber-200 p-5 dark:border-amber-900">
        <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">Priority</p>
        <h2 className="mt-1 font-display text-lg font-semibold">Final exam: Monday, December 7, 8:00 a.m.</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          New questions sorted by reading assignment, a 66-question practice final, and essay prep.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={p('/final')} className="btn-primary text-sm">
            <ListChecks className="h-4 w-4" /> Study for the final
          </Link>
          <Link to={p('/final/exam')} className="btn-secondary text-sm">Practice final</Link>
          <Link to={p('/essay')} className="btn-secondary text-sm">Essay prep</Link>
        </div>
      </section>

      {nextUnit && (
        <section className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-orange-700">Recommended next</p>
          <h2 className="mt-1 font-display text-lg font-semibold">
            Ch {nextUnit.number}: {nextUnit.title}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{nextUnit.topics.slice(0, 3).join(' · ')}</p>
          <Link to={p(`/units/${nextUnit.id}`)} className="btn-primary mt-3 text-sm">
            <BookOpen className="h-4 w-4" /> Open tutorial
          </Link>
        </section>
      )}

      {weak.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-lg font-semibold">Weak spots</h2>
          <ul className="space-y-2">
            {weak.map((w) => (
              <li key={w.name}>
                <Link
                  to={w.href}
                  className="card flex items-center justify-between gap-3 p-4 text-sm transition hover:border-amber-300"
                >
                  <span>
                    <span className="font-semibold">{w.name}</span>
                    <span className="mt-0.5 block text-slate-500">{w.reason}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-300" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        <Link to={p('/flashcards')} className="card p-5 transition hover:border-orange-300">
          <Layers className="h-5 w-5 text-orange-600" />
          <h3 className="mt-2 font-semibold">Flashcards</h3>
          <p className="mt-1 text-sm text-slate-500">{dueCards} due · spaced repetition</p>
        </Link>
        <Link to={p('/quizzes')} className="card p-5 transition hover:border-orange-300">
          <ListChecks className="h-5 w-5 text-orange-600" />
          <h3 className="mt-2 font-semibold">Quizzes &amp; exams</h3>
          <p className="mt-1 text-sm text-slate-500">Multiple choice, matching, practice exams</p>
        </Link>
        <Link to={p('/syllabus')} className="card p-5 transition hover:border-orange-300">
          <GraduationCap className="h-5 w-5 text-orange-600" />
          <h3 className="mt-2 font-semibold">Syllabus</h3>
          <p className="mt-1 text-sm text-slate-500">Dates, grading, policies</p>
        </Link>
      </section>

      {recentQuizzes.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-lg font-semibold">Recent quizzes</h2>
          <ul className="space-y-2">
            {recentQuizzes.map((q) => (
              <li key={q.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-800/50">
                <span className="capitalize text-slate-600 dark:text-slate-300">
                  {q.quizType.replace('-', ' ')}
                  {q.unitId ? ` · ${courseUnits.find((u) => u.id === q.unitId)?.shortTitle ?? q.unitId}` : ''}
                </span>
                <span className={`font-semibold tabular-nums ${q.percentage >= 70 ? 'text-orange-700' : 'text-amber-700'}`}>
                  {q.percentage}%
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
        <div className="flex gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{DISCLAIMER}</p>
        </div>
      </section>

    </div>
  );
}

function StatPill({
  icon,
  label,
  value,
  highlight,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm ${
        highlight ? 'bg-amber-400/20' : 'bg-white/10'
      }`}
    >
      {icon}
      <span className="text-orange-100">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}
