import { Link } from 'react-router-dom';
import { p } from '../basePath';
import {
  Flame,
  Target,
  Layers,
  BrainCircuit,
  Bone,
  Search,
  ArrowRight,
  AlertTriangle,
  BookOpen,
  ListOrdered,
  Stethoscope,
  GraduationCap,
} from 'lucide-react';
import { useProgressContext } from '../context/ProgressContext';
import {
  computeOverallProgress,
  getWeakAreas,
  getDueCardCount,
  getRecommendedUnitId,
  getUnitProgress,
  isUnitComplete,
  unitMastery,
} from '../lib/progress';
import { ProgressBar } from '../components/ui/ProgressBar';
import { bodySystems } from '../data/systems';
import { COURSE_GOAL, courseUnits, FINAL_REVIEW } from '../data/courseUnits';
import { COURSE, DISCLAIMER, STUDY_METHOD } from '../data/syllabus';

export function Dashboard() {
  const { progress } = useProgressContext();
  const overall = computeOverallProgress(progress);
  const dueCards = getDueCardCount(progress);
  const weak = getWeakAreas(progress);
  const recentQuizzes = progress.quizHistory.slice(0, 3);
  const nextUnitId = getRecommendedUnitId(progress);
  const nextUnit = courseUnits.find((u) => u.id === nextUnitId);
  const unitsDone = courseUnits.filter((u) => isUnitComplete(progress.units[u.id])).length;

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 p-6 text-white shadow-glow sm:p-8">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-8 left-1/3 h-32 w-32 rounded-full bg-sky-300/20 blur-2xl" />
        <div className="relative">
          <p className="text-sm font-medium text-brand-100">
            {COURSE.code} · {COURSE.term} · {COURSE.school}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Welcome back, {progress.displayName}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-brand-100 sm:text-base">{COURSE_GOAL}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <StatPill icon={<Flame className="h-4 w-4 text-orange-300" />} label="Study streak" value={`${progress.streak.current} day${progress.streak.current === 1 ? '' : 's'}`} />
            <StatPill icon={<Target className="h-4 w-4 text-emerald-300" />} label="Overall progress" value={`${overall}%`} />
            <StatPill icon={<Layers className="h-4 w-4 text-amber-200" />} label="Cards due" value={String(dueCards)} highlight={dueCards > 0} />
          </div>
        </div>
      </section>

      {/* Syllabus study method */}
      <section className="card p-5">
        <div className="mb-3 flex items-center gap-2">
          <Stethoscope className="h-5 w-5 text-brand-500" />
          <h2 className="font-display text-lg font-semibold">Study method (Senter objectives)</h2>
        </div>
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {STUDY_METHOD.map((step, i) => (
            <li
              key={step}
              className="flex gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700 dark:bg-slate-800/60 dark:text-slate-200"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </section>

      {/* Exam 1 official sheets */}
      <section className="card border-brand-200 p-5 dark:border-brand-800">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Exam 1 focus</p>
        <h2 className="mt-1 font-display text-lg font-semibold">Official Unit One study guide (Ch 1 &amp; 2)</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Official Unit 1 objectives (Ch 1, Ch 2 chemistry, Ch 24 pH), Unit One study guide, terminology worksheet,
          and the anatomical terminology lab exam list. Walk the answers, then take the two-unit practice exam.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={p('/quizzes/exam/1/guide')} className="btn-primary text-sm">
            Open study guide
          </Link>
          <Link to={p('/quizzes/exam/1')} className="btn-secondary text-sm">
            Exam 1 practice
          </Link>
        </div>
      </section>

      <section className="card border-brand-200 p-5 dark:border-brand-800">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Exam 2 focus</p>
        <h2 className="mt-1 font-display text-lg font-semibold">Official Unit Two study guide (Ch 3 &amp; 4)</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          25-item Unit Two guide, LOs, cell lecture, and histology. Practice exam matches the live Exam 1 format:
          MCQ, matching, and diagram labeling on the instructor lecture figures (cell, membrane, osmosis, histology).
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={p('/quizzes/exam/2/guide')} className="btn-primary text-sm">
            Open Exam 2 study guide
          </Link>
          <Link to={p('/quizzes/exam/2')} className="btn-secondary text-sm">
            Exam 2 practice
          </Link>
          <Link to={p('/quizzes/exam/2/cell-leaders')} className="btn-ghost text-sm">
            Test: fill cell leaders
          </Link>
        </div>
      </section>

      <section className="card border-brand-200 p-5 dark:border-brand-800">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Exam 3 focus</p>
        <h2 className="mt-1 font-display text-lg font-semibold">Bone lab exam</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Bone Lab Exam Objectives sheet: compact bone, the long bone, and every axial and appendicular name,
          including left or right on paired bones. Lecture genetics and skin stay on the two-unit practice quiz.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={p('/quizzes/exam/3/bone-lab')} className="btn-primary text-sm">
            Open bone lab list
          </Link>
          <Link to={p('/quizzes/exam/3/bone-lab/cards')} className="btn-secondary text-sm">
            Photo drill
          </Link>
          <Link to={p('/quizzes/exam/3')} className="btn-secondary text-sm">
            Exam 3 practice
          </Link>
        </div>
      </section>

      <section className="card border-brand-200 p-5 dark:border-brand-800">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Exam 4 focus</p>
        <h2 className="mt-1 font-display text-lg font-semibold">Nervous system study guide (Ch 12–14)</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Units 7–8: 30 study-guide prompts with answers, lecture notes, and 30 new flashcards.
          Practice the full Exam 4 mix or study neurophysiology and the CNS separately.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={p('/quizzes/exam/4/guide')} className="btn-primary text-sm">Open Exam 4 study guide</Link>
          <Link to={p('/quizzes/exam/4')} className="btn-secondary text-sm">Exam 4 practice</Link>
          <Link to={p('/flashcards?unit=unit-7')} className="btn-secondary text-sm">Neuron / AP flashcards</Link>
          <Link to={p('/flashcards?unit=unit-8')} className="btn-secondary text-sm">CNS flashcards</Link>
          <Link to={p('/units/unit-7?mode=quiz')} className="btn-ghost text-sm">Unit 7 quiz</Link>
          <Link to={p('/units/unit-8?mode=quiz')} className="btn-ghost text-sm">Unit 8 quiz</Link>
        </div>
      </section>

      <section className="card border-brand-200 p-5 dark:border-brand-800">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Exam 5 focus · final exam</p>
        <h2 className="mt-1 font-display text-lg font-semibold">ANS &amp; muscle study guide (Ch 15 &amp; 11)</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Units 9–10: the 33-prompt Unit Five guide with answers, lecture notes, and 33 new flashcards. The last
          lecture exam is also comprehensive, so there is a mixed deck covering Units 1–10.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={p('/quizzes/exam/5/guide')} className="btn-primary text-sm">Open Exam 5 study guide</Link>
          <Link to={p('/quizzes/exam/5?mode=comprehensive')} className="btn-primary text-sm">Comprehensive final deck</Link>
          <Link to={p('/quizzes/exam/5')} className="btn-secondary text-sm">Exam 5 practice</Link>
          <Link to={p('/flashcards?unit=unit-9')} className="btn-secondary text-sm">ANS flashcards</Link>
          <Link to={p('/flashcards?unit=unit-10')} className="btn-secondary text-sm">Muscle flashcards</Link>
          <Link to={p('/units/unit-9?mode=quiz')} className="btn-ghost text-sm">Unit 9 quiz</Link>
          <Link to={p('/units/unit-10?mode=quiz')} className="btn-ghost text-sm">Unit 10 quiz</Link>
        </div>
      </section>

      {/* Progress + quick start */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-1">
          <h2 className="font-display text-lg font-semibold">Your progress</h2>
          <p className="mt-1 text-sm text-slate-500">Across all body systems</p>
          <div className="mt-6 flex flex-col items-center">
            <div className="relative flex h-32 w-32 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                <path
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth="3"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <path
                  className="stroke-brand-500 transition-all duration-700"
                  strokeWidth="3"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={`${overall}, 100`}
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              </svg>
              <span className="absolute text-2xl font-bold tabular-nums">{overall}%</span>
            </div>
            <p className="mt-3 text-center text-xs text-slate-500">
              Based on systems studied, structures viewed, cards reviewed, and quizzes taken.
            </p>
          </div>
          <div className="mt-6 space-y-3">
            {bodySystems.slice(0, 4).map((sys) => {
              const sp = progress.systems[sys.id];
              const viewed = sp?.structuresViewed.length ?? 0;
              const total = sys.keyStructures.length;
              return (
                <ProgressBar
                  key={sys.id}
                  label={sys.shortName}
                  value={viewed}
                  max={total || 1}
                  size="sm"
                  color="bg-brand-500"
                />
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-2">
          <h2 className="mb-3 font-display text-lg font-semibold">Quick start</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <QuickCard
              to={p(nextUnit ? `/units/${nextUnit.id}` : '/units')}
              icon={<ListOrdered className="h-5 w-5" />}
              title={nextUnit ? `Continue Unit ${nextUnit.number}` : 'Unit path'}
              desc={
                nextUnit
                  ? `${nextUnit.title} · ${unitsDone}/10 units mastered`
                  : 'Official 10-unit BIO 1314 path'
              }
              color="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
              badge={nextUnit ? 'Next' : undefined}
            />
            <QuickCard
              to={p('/systems/skeletal')}
              icon={<Bone className="h-5 w-5" />}
              title="Interactive diagrams"
              desc="Skeleton, muscles & heart — click regions to study"
              color="bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300"
            />
            <QuickCard
              to={p('/flashcards')}
              icon={<Layers className="h-5 w-5" />}
              title={dueCards > 0 ? `Review ${dueCards} due card${dueCards === 1 ? '' : 's'}` : 'Study flashcards'}
              desc="200+ cards — foundations through reproductive (SRS)"
              color="bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300"
              badge={dueCards > 0 ? 'Due' : undefined}
            />
            <QuickCard
              to={p('/quizzes')}
              icon={<BrainCircuit className="h-5 w-5" />}
              title="Take a quiz"
              desc="MC, diagram labeling, and matching"
              color="bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
            />
            <QuickCard
              to={p('/atlas')}
              icon={<Search className="h-5 w-5" />}
              title="Search atlas"
              desc="Look up any structure by name or function"
              color="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
            />
          </div>
        </section>
      </div>

      {/* Official unit path */}
      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div className="flex items-center gap-2">
            <ListOrdered className="h-5 w-5 text-brand-500" />
            <div>
              <h2 className="font-display text-lg font-semibold">Official BIO 1314 unit path</h2>
              <p className="text-sm text-slate-500">
                Senter Fall 2026 · 10 units · 5 exam blocks · {unitsDone}/10 mastered
              </p>
            </div>
          </div>
          <Link to={p('/syllabus')} className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline dark:text-brand-400">
            <GraduationCap className="h-4 w-4" /> Full syllabus
          </Link>
        </div>
        <div className="grid max-h-80 gap-2 overflow-y-auto custom-scroll pr-1 sm:grid-cols-2">
          {courseUnits.map((unit) => {
            const up = getUnitProgress(progress, unit.id);
            const mastery = unitMastery(up);
            return (
              <Link
                key={unit.id}
                to={p(`/units/${unit.id}`)}
                className="group rounded-xl border border-slate-100 px-3 py-2.5 text-sm transition hover:border-brand-200 hover:bg-brand-50/40 dark:border-slate-800 dark:hover:border-brand-800 dark:hover:bg-brand-950/30"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    <span className="mr-1.5 text-brand-600 dark:text-brand-400">Unit {unit.number}</span>
                    {unit.shortTitle}
                  </span>
                  <span className="tabular-nums text-xs text-slate-400">{mastery}%</span>
                </div>
                <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                  Exam {unit.examBlock} · {unit.chapters.join(' · ')} · {unit.topics.slice(0, 3).join(' · ')}
                </p>
              </Link>
            );
          })}
        </div>
        <div className="mt-3 rounded-xl bg-violet-50 px-3 py-2 text-xs text-violet-900 dark:bg-violet-950/40 dark:text-violet-200">
          <strong>{FINAL_REVIEW.title}:</strong> {FINAL_REVIEW.items.join(' · ')}
        </div>
      </section>

      {/* Weak areas + recent */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <div className="mb-4 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            <h2 className="font-display text-lg font-semibold">Weak areas &amp; due reviews</h2>
          </div>
          {dueCards > 0 && (
            <Link
              to={p('/flashcards?due=1')}
              className="mb-3 flex items-center justify-between rounded-xl bg-amber-50 px-4 py-3 text-sm transition hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-950/70"
            >
              <span className="font-medium text-amber-900 dark:text-amber-200">
                {dueCards} flashcard{dueCards === 1 ? '' : 's'} due for review
              </span>
              <ArrowRight className="h-4 w-4 text-amber-600" />
            </Link>
          )}
          {weak.length === 0 ? (
            <p className="text-sm text-slate-500">
              No weak areas flagged yet. Complete a quiz or explore a system to get personalized tips.
            </p>
          ) : (
            <ul className="space-y-2">
              {weak.map((w) => (
                <li key={w.unitId ?? w.systemId ?? w.name}>
                  <Link
                    to={p(w.href)}
                    className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3 text-sm transition hover:border-brand-200 hover:bg-brand-50/50 dark:border-slate-800 dark:hover:border-brand-800 dark:hover:bg-brand-950/30"
                  >
                    <div>
                      <p className="font-medium text-slate-800 dark:text-slate-100">{w.name}</p>
                      <p className="text-xs text-slate-500">{w.reason}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <div className="mb-4 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-brand-500" />
            <h2 className="font-display text-lg font-semibold">Recent quiz scores</h2>
          </div>
          {recentQuizzes.length === 0 ? (
            <p className="text-sm text-slate-500">
              No quizzes yet.{' '}
              <Link to={p('/quizzes')} className="font-medium text-brand-600 hover:underline">
                Start one now
              </Link>
            </p>
          ) : (
            <ul className="space-y-2">
              {recentQuizzes.map((q) => (
                <li
                  key={q.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3 text-sm dark:border-slate-800"
                >
                  <div>
                    <p className="font-medium capitalize text-slate-800 dark:text-slate-100">
                      {q.unitId
                        ? `${q.unitId.replace('unit-', 'Unit ')} quiz`
                        : `${q.quizType.replace('-', ' ')} · ${q.systemId}`}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(q.date).toLocaleDateString()} · {q.score}/{q.total}
                    </p>
                  </div>
                  <span
                    className={`badge ${
                      q.percentage >= 80
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : q.percentage >= 60
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                    }`}
                  >
                    {q.percentage}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="text-xs leading-relaxed text-slate-500">{DISCLAIMER}</p>
    </div>
  );
}

function StatPill({
  icon,
  label,
  value,
  highlight,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-2 rounded-2xl px-3.5 py-2 text-sm backdrop-blur ${
        highlight ? 'bg-amber-400/20 ring-1 ring-amber-300/40' : 'bg-white/10'
      }`}
    >
      {icon}
      <div>
        <div className="text-[10px] uppercase tracking-wide text-brand-100">{label}</div>
        <div className="font-semibold leading-tight">{value}</div>
      </div>
    </div>
  );
}

function QuickCard({
  to,
  icon,
  title,
  desc,
  color,
  badge,
}: {
  to: string;
  icon: React.ReactNode;
  title: string;
  desc: string;
  color: string;
  badge?: string;
}) {
  return (
    <Link
      to={to}
      className="card group flex items-start gap-3 p-4 transition hover:border-brand-300 hover:shadow-md dark:hover:border-brand-700"
    >
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}>{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-slate-900 group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-300">
            {title}
          </h3>
          {badge && <span className="badge bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">{badge}</span>}
        </div>
        <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{desc}</p>
      </div>
      <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500" />
    </Link>
  );
}
