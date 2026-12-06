import { Link } from 'react-router-dom';
import { p } from '../basePath';
import { READINGS, finalQuestions } from '../data/finalBank';
import { useProgressContext } from '../context/ProgressContext';

export function missedFinalIds(history: { mistakes: { questionId: string }[] }[]): string[] {
  return [...new Set(history.flatMap((h) => h.mistakes.map((m) => m.questionId)).filter((id) => id.startsWith('fx-')))];
}

export function Final() {
  const { progress } = useProgressContext();
  const missed = missedFinalIds(progress.quizHistory);
  const go = (key: string) => p(`/final/drill/${encodeURIComponent(key)}`);

  return (
    <div className="space-y-8">
      <header className="card border-orange-200 p-5 dark:border-orange-800">
        <h1 className="page-title">Final exam</h1>
        <p className="mt-2 text-sm">
          <strong>On campus:</strong> Mon Dec 7, 8:00–9:50 a.m., Noble Research Center 108 (note the early start).{' '}
          <strong>Online:</strong> proctored, 120 minutes, due Fri Dec 11 at 5:00 p.m.
        </p>
        <p className="mt-1 text-sm text-slate-500">
          68 questions: 66 multiple choice, 1 essay, 1 bonus. On campus: handwritten composition book, #2 pencil, eraser.
          No electronics or calculators.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={p('/final/exam')} className="btn-primary text-sm">66-question practice final</Link>
          <Link to={p('/essay')} className="btn-secondary text-sm">Essay prep · Top 50</Link>
          {missed.length > 0 && <Link to={go('missed')} className="btn-secondary text-sm">Redo missed ({missed.length})</Link>}
          <Link to={go('all')} className="btn-secondary text-sm">All {finalQuestions.length} questions</Link>
        </div>
      </header>

      {(['1-5', '6-10', '11-15'] as const).map((w) => (
        <section key={w}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold">Weeks {w} readings</h2>
            <Link to={go(`weeks-${w}`)} className="text-sm font-semibold text-orange-700">Drill all</Link>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {READINGS.filter((r) => r.weeks === w).map((r) => (
              <Link key={r.key} to={go(r.key)} className="card flex items-center justify-between gap-2 p-3 text-sm hover:border-orange-300">
                <span>{r.label}</span>
                <span className="shrink-0 text-slate-400">{finalQuestions.filter((q) => q.reading === r.key).length}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}

      <p className="text-xs text-slate-400">
        Original practice questions written to the topics on the reading list, not copied from the handbook or the exam.
        Chapter groupings are by topic; an asterisk means that chapter number is a best-guess match. Your slides and handbook win if anything differs.
      </p>
    </div>
  );
}
