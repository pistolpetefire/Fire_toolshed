import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { p } from '../basePath';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Trophy,
  MousePointerClick,
  RotateCcw,
} from 'lucide-react';
import { getQuestionsByType, shuffle } from '../data/quizQuestions';
import { getStructureById } from '../data/structures';
import { bodySystems } from '../data/systems';
import { getUnitById } from '../data/courseUnits';
import {
  examBlockLabel,
  getDiagramQuestionsForUnit,
  getExamBlock,
  getExamPracticeDeck,
  getComprehensiveDeck,
} from '../data/examPractice';
import { useProgressContext } from '../context/ProgressContext';
import { addQuizAttempt } from '../lib/progress';
import { citeForDiagram, citeForSystem, citeForUnitObjective } from '../data/syllabusCite';
import { SystemDiagram, hasInteractiveDiagram } from '../components/diagrams/SystemDiagram';
import { ImageChoicePlate } from '../components/diagrams/ImageChoicePlate';
import { getImageChoiceSet } from '../components/diagrams/imageChoicePlates';
import type {
  QuizType,
  MCQuestion,
  LabelingQuestion,
  MatchingQuestion,
  QuizAttempt,
  SystemId,
  Structure,
  QuizQuestion,
  UnitId,
} from '../types';

const VALID: QuizType[] = ['multiple-choice', 'diagram-labeling', 'matching'];

export function QuizSession() {
  const { quizType } = useParams<{ quizType: string }>();
  const type = quizType as QuizType;
  if (!VALID.includes(type)) return <Navigate to={p('/quizzes')} replace />;

  return <QuizRunner type={type} />;
}

export function ExamPrep() {
  const { blockId } = useParams<{ blockId: string }>();
  const id = Number(blockId);
  if (id !== 1 && id !== 2 && id !== 3 && id !== 4 && id !== 5) {
    return <Navigate to={p('/quizzes')} replace />;
  }
  return <QuizRunner type="exam-prep" examBlock={id} />;
}

function buildDeck(
  type: QuizType,
  systemFilter: SystemId | 'all',
  unitFilter: string | null,
  examBlock?: 1 | 2 | 3 | 4 | 5,
  comprehensive = false
): QuizQuestion[] {
  if (examBlock === 5 && comprehensive) return getComprehensiveDeck();
  if (examBlock) return getExamPracticeDeck(examBlock);
  if (type === 'exam-prep') return [];
  if (type === 'diagram-labeling' && unitFilter) {
    return shuffle(getDiagramQuestionsForUnit(unitFilter)).slice(0, 10);
  }
  let pool = getQuestionsByType(type);
  if (systemFilter !== 'all') {
    pool = pool.filter((q) => q.systemId === systemFilter);
  }
  if (unitFilter && type === 'diagram-labeling') {
    pool = getDiagramQuestionsForUnit(unitFilter);
  }
  return shuffle(pool).slice(0, Math.min(10, pool.length));
}

function QuizRunner({
  type,
  examBlock,
}: {
  type: QuizType;
  examBlock?: 1 | 2 | 3 | 4 | 5;
}) {
  const { updateProgress } = useProgressContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const systemParam = searchParams.get('system');
  const unitFilter = searchParams.get('unit');
  const comprehensive = examBlock === 5 && searchParams.get('mode') === 'comprehensive';
  const systemFilter: SystemId | 'all' =
    systemParam && bodySystems.some((s) => s.id === systemParam)
      ? (systemParam as SystemId)
      : 'all';

  const [sessionKey, setSessionKey] = useState(0);
  const questions = useMemo(
    () => buildDeck(type, systemFilter, unitFilter, examBlock, comprehensive),
    // sessionKey forces a new shuffle on retry
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [type, systemFilter, unitFilter, examBlock, comprehensive, sessionKey]
  );

  const [qi, setQi] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [matchAnswers, setMatchAnswers] = useState<Record<string, string>>({});
  const [revealed, setRevealed] = useState(false);
  const [mistakes, setMistakes] = useState<QuizAttempt['mistakes']>([]);
  const mistakesRef = useRef<QuizAttempt['mistakes']>([]);
  const [finished, setFinished] = useState(false);
  const [feedbackAnnounce, setFeedbackAnnounce] = useState('');

  const q = questions[qi];

  const resetSession = useCallback(() => {
    mistakesRef.current = [];
    setMistakes([]);
    setQi(0);
    setSelected(null);
    setMatchAnswers({});
    setRevealed(false);
    setFinished(false);
    setFeedbackAnnounce('');
    setSessionKey((k) => k + 1);
  }, []);

  const setSystemFilter = (sys: SystemId | 'all') => {
    const next = new URLSearchParams(searchParams);
    if (sys === 'all') next.delete('system');
    else next.set('system', sys);
    setSearchParams(next, { replace: true });
    // restart deck for new filter
    mistakesRef.current = [];
    setMistakes([]);
    setQi(0);
    setSelected(null);
    setMatchAnswers({});
    setRevealed(false);
    setFinished(false);
    setSessionKey((k) => k + 1);
  };

  if (questions.length === 0) {
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <Link to={p('/quizzes')} className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-600">
          <ArrowLeft className="h-4 w-4" /> Quizzes
        </Link>
        <div className="card p-8 text-center">
          <p className="text-slate-600 dark:text-slate-300">
            No questions available for this quiz type
            {systemFilter !== 'all' ? ` in the ${systemFilter} system` : ''}.
          </p>
          {systemFilter !== 'all' && (
            <button type="button" className="btn-primary mt-4" onClick={() => setSystemFilter('all')}>
              Show all systems
            </button>
          )}
          <Link to={p('/quizzes')} className="btn-secondary mt-3 inline-flex">
            Back
          </Link>
        </div>
      </div>
    );
  }

  if (finished) {
    const finalScore = questions.length - mistakes.length;
    const percentage = Math.round((finalScore / questions.length) * 100);
    return (
      <div className="mx-auto max-w-lg space-y-6 text-center">
        <div className="sr-only" aria-live="polite">
          Quiz complete. Score {finalScore} of {questions.length}, {percentage} percent.
        </div>
        <div className="card p-8">
          <Trophy className={`mx-auto h-12 w-12 ${percentage >= 70 ? 'text-amber-500' : 'text-slate-400'}`} />
          <h1 className="mt-4 font-display text-2xl font-bold">Quiz complete</h1>
          <p className="mt-2 text-4xl font-bold tabular-nums text-brand-600">{percentage}%</p>
          <p className="mt-1 text-sm text-slate-500">
            {finalScore} of {questions.length} correct
          </p>
          {mistakes.length > 0 && (
            <div className="mt-6 text-left">
              <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">Review mistakes</h2>
              <ul className="mt-2 space-y-3">
                {mistakes.map((m) => (
                  <li
                    key={m.questionId + m.prompt.slice(0, 8)}
                    className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/50"
                  >
                    <p className="font-medium">{m.prompt}</p>
                    <p className="mt-1 text-rose-600 dark:text-rose-400">You: {m.userAnswer}</p>
                    <p className="text-emerald-600 dark:text-emerald-400">Correct: {m.correctAnswer}</p>
                    <p className="mt-1 text-xs text-slate-500">{m.explanation}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link to={p('/quizzes')} className="btn-secondary">
              All quizzes
            </Link>
            <button type="button" className="btn-primary" onClick={resetSession}>
              <RotateCcw className="h-4 w-4" /> Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const submit = (correct: boolean, userAnswer: string, correctAnswer: string, explanation: string) => {
    if (revealed) return;
    setRevealed(true);
    if (!correct) {
      const entry = {
        questionId: q.id,
        prompt: q.prompt,
        userAnswer,
        correctAnswer,
        explanation,
      };
      mistakesRef.current = [...mistakesRef.current, entry];
      setMistakes(mistakesRef.current);
      setFeedbackAnnounce(`Incorrect. Correct answer: ${correctAnswer}. ${explanation}`);
    } else {
      setFeedbackAnnounce(`Correct! ${explanation}`);
    }
  };

  const next = () => {
    if (qi + 1 >= questions.length) {
      const errs = mistakesRef.current;
      const actualScore = questions.length - errs.length;
      const finalAttempt: QuizAttempt = {
        id: `quiz-${Date.now()}`,
        quizType: type,
        systemId: examBlock ? 'mixed' : systemFilter === 'all' ? q.systemId : systemFilter,
        unitId: examBlock
          ? getExamBlock(examBlock)?.unitIds[0]
          : unitFilter && getUnitById(unitFilter)
            ? (unitFilter as UnitId)
            : undefined,
        score: actualScore,
        total: questions.length,
        percentage: Math.round((actualScore / questions.length) * 100),
        date: new Date().toISOString(),
        mistakes: errs,
      };
      updateProgress((p) => addQuizAttempt(p, finalAttempt));
      setMistakes(errs);
      setFinished(true);
      return;
    }
    setQi((i) => i + 1);
    setSelected(null);
    setMatchAnswers({});
    setRevealed(false);
    setFeedbackAnnounce('');
  };

  const isWrong = mistakes.some((m) => m.questionId === q.id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {feedbackAnnounce}
      </div>

      <div>
        <Link to={p('/quizzes')} className="mb-3 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-600">
          <ArrowLeft className="h-4 w-4" /> Quizzes
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-xl font-bold capitalize sm:text-2xl">
            {examBlock
              ? comprehensive
                ? 'Final exam — comprehensive (Units 1–10)'
                : examBlockLabel(examBlock)
              : unitFilter
                ? `${getUnitById(unitFilter)?.shortTitle ?? unitFilter} diagrams`
                : type.replace('-', ' ')}
          </h1>
          <span className="text-sm text-slate-500">
            {qi + 1} / {questions.length}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by body system">
          {examBlock ? (
            <span className="text-sm text-slate-500">
              {getExamBlock(examBlock)?.note} · mixed MC
              {examBlock === 2
                ? ' · MCQ + matching + diagram labeling'
                : getExamBlock(examBlock)?.unitIds.some((id) => (getUnitById(id)?.diagramIds.length ?? 0) > 0)
                  ? ' + diagram locate'
                  : ''}
              {examBlock === 1 ? (
                <>
                  {' · '}
                  <Link to={p('/quizzes/exam/1/guide')} className="text-brand-600 hover:underline">
                    official study guide
                  </Link>
                </>
              ) : null}
              {examBlock === 2 ? (
                <>
                  {' · '}
                  <Link to={p('/quizzes/exam/2/guide')} className="text-brand-600 hover:underline">
                    official study guide
                  </Link>
                </>
              ) : null}
              {examBlock === 3 ? (
                <>
                  {' · '}
                  <Link to={p('/quizzes/exam/3/bone-lab')} className="text-brand-600 hover:underline">
                    bone lab list
                  </Link>
                </>
              ) : null}
              {examBlock === 5 ? (
                <>
                  {' · '}
                  <Link to={p('/quizzes/exam/5/guide')} className="text-brand-600 hover:underline">
                    Unit Five study guide
                  </Link>
                  {' · '}
                  {comprehensive ? (
                    <Link to={p('/quizzes/exam/5')} className="text-brand-600 hover:underline">
                      Units 9–10 only
                    </Link>
                  ) : (
                    <Link to={p('/quizzes/exam/5?mode=comprehensive')} className="text-brand-600 hover:underline">
                      comprehensive deck
                    </Link>
                  )}
                </>
              ) : null}
            </span>
          ) : unitFilter ? (
            <Link to={p(`/units/${unitFilter}`)} className="text-sm text-brand-600 hover:underline">
              Back to {getUnitById(unitFilter)?.shortTitle ?? 'unit'}
            </Link>
          ) : (
            <>
              <FilterChip
                label="All systems"
                active={systemFilter === 'all'}
                onClick={() => setSystemFilter('all')}
              />
              {bodySystems
                .filter((s) => ['integumentary', 'skeletal', 'nervous', 'muscular'].includes(s.id))
                .map((s) => (
                  <FilterChip
                    key={s.id}
                    label={s.shortName}
                    active={systemFilter === s.id}
                    onClick={() => setSystemFilter(s.id)}
                  />
                ))}
            </>
          )}
        </div>

        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-brand-500 transition-all"
            style={{ width: `${((qi + (revealed ? 1 : 0)) / questions.length) * 100}%` }}
          />
        </div>
      </div>

      <div className="card p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{q.systemId}</p>
        <h2 className="mt-2 text-lg font-semibold leading-snug text-slate-900 dark:text-white">{q.prompt}</h2>

        {q.type === 'multiple-choice' && (
          <MCView
            q={q}
            selected={selected}
            revealed={revealed}
            onSelect={(opt, idx) => {
              setSelected(opt);
              submit(idx === q.correctIndex, opt, q.options[q.correctIndex], q.explanation);
            }}
          />
        )}

        {q.type === 'diagram-labeling' && (
          <LabelView
            q={q}
            selected={selected}
            revealed={revealed}
            onSelectName={(name) => {
              setSelected(name);
              submit(name === q.structureName, name, q.structureName, q.explanation);
            }}
            onClickRegion={(regionId, label) => {
              setSelected(regionId);
              submit(regionId === q.structureId, label, q.structureName, q.explanation);
            }}
          />
        )}

        {q.type === 'matching' && (
          <MatchView
            q={q}
            answers={matchAnswers}
            setAnswers={setMatchAnswers}
            revealed={revealed}
            onSubmit={(ok, userSummary, correctSummary) => {
              submit(ok, userSummary, correctSummary, q.explanation);
            }}
          />
        )}

        {revealed && (
          <div
            role="status"
            className={`mt-5 rounded-xl p-4 text-sm ${
              isWrong ? 'bg-rose-50 dark:bg-rose-950/40' : 'bg-emerald-50 dark:bg-emerald-950/40'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              {isWrong ? (
                <>
                  <XCircle className="h-4 w-4 text-rose-600" /> Not quite
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Correct!
                </>
              )}
            </div>
            <p className="mt-2 text-slate-700 dark:text-slate-200">{q.explanation}</p>
            <p className="mt-3 border-t border-current/10 pt-2 text-xs leading-relaxed opacity-90">
              {q.type === 'multiple-choice' && q.unitId && q.objective
                ? citeForUnitObjective(q.unitId, q.objective)
                : q.type === 'diagram-labeling'
                  ? citeForDiagram(q.diagramId, q.systemId)
                  : citeForSystem(q.systemId)}
            </p>
            <button type="button" className="btn-primary mt-4" onClick={next}>
              {qi + 1 >= questions.length ? 'See results' : 'Next question'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
        active
          ? 'bg-brand-600 text-white'
          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
      }`}
    >
      {label}
    </button>
  );
}

function MCView({
  q,
  selected,
  revealed,
  onSelect,
}: {
  q: MCQuestion;
  selected: string | null;
  revealed: boolean;
  onSelect: (opt: string, idx: number) => void;
}) {
  return (
    <div className="mt-5 space-y-2" role="listbox" aria-label="Answer choices">
      {q.options.map((opt, idx) => {
        let cls = 'border-slate-200 hover:border-brand-300 dark:border-slate-700';
        if (revealed) {
          if (idx === q.correctIndex) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40';
          else if (selected === opt) cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40';
        } else if (selected === opt) {
          cls = 'border-brand-500 bg-brand-50 dark:bg-brand-950/40';
        }
        return (
          <button
            key={opt}
            type="button"
            role="option"
            aria-selected={selected === opt}
            disabled={revealed}
            onClick={() => onSelect(opt, idx)}
            className={`w-full rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${cls}`}
          >
            <span className="mr-2 text-slate-400">{String.fromCharCode(65 + idx)}.</span>
            {opt}
          </button>
        );
      })}
    </div>
  );
}

function LabelView({
  q,
  selected,
  revealed,
  onSelectName,
  onClickRegion,
}: {
  q: LabelingQuestion;
  selected: string | null;
  revealed: boolean;
  onSelectName: (name: string) => void;
  onClickRegion: (regionId: string, label: string) => void;
}) {
  const plateId = q.diagramId ?? q.systemId;
  const imageChoices = getImageChoiceSet(q.diagramId);
  const hasDiagram = !imageChoices && hasInteractiveDiagram(q.systemId, q.diagramId);
  const structure = getStructureById(q.structureId);
  const displayName = structure?.name ?? q.structureName;

  const options = useMemo(
    () => shuffle([q.structureName, ...q.distractors]).slice(0, 5),
    [q]
  );

  const onDiagramSelect = (s: Structure | null) => {
    if (revealed || !s) return;
    onClickRegion(s.id, s.name);
  };

  return (
    <div className="mt-5 space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="badge bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300">
          <MousePointerClick className="h-3 w-3" />
          {imageChoices ? 'Tap the matching photo' : 'Tap where it is — unlabeled plate'}
        </span>
      </div>

      {imageChoices && (
        <ImageChoicePlate
          options={imageChoices}
          correctId={q.structureId}
          selectedId={selected}
          revealed={revealed}
          onPick={(id, label) => {
            if (!revealed) onClickRegion(id, label);
          }}
        />
      )}

      {hasDiagram && (
        <div className={revealed ? 'pointer-events-none' : ''}>
          <SystemDiagram
            key={q.id}
            systemId={q.systemId}
            diagramId={plateId}
            compact
            stickySelect
            quizMode
            zoomOnFocus={false}
            selectedId={selected}
            highlightIds={revealed ? [q.structureId] : []}
            dimOthers={false}
            onSelect={!revealed ? onDiagramSelect : undefined}
          />
        </div>
      )}

      {!hasDiagram && !imageChoices && (
        <div className="rounded-xl bg-slate-100 p-4 text-center text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          No plate for this system yet — answer using the options below.
        </div>
      )}

      {!hasDiagram && !imageChoices && (
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((name) => {
            let cls = 'border-slate-200 hover:border-brand-300 dark:border-slate-700';
            if (revealed) {
              if (name === q.structureName) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40';
              else if (selected === name) cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40';
            }
            return (
              <button
                key={name}
                type="button"
                disabled={revealed}
                onClick={() => onSelectName(name)}
                className={`rounded-xl border px-4 py-3 text-sm font-medium transition ${cls}`}
              >
                {name}
              </button>
            );
          })}
        </div>
      )}

      {(hasDiagram || imageChoices) && !revealed && (
        <p className="text-center text-sm text-slate-600 dark:text-slate-300">
          {imageChoices ? (
            <>
              Tap the photo of <span className="font-semibold text-slate-900 dark:text-white">{displayName}</span>.
            </>
          ) : (
            <>
              Where is <span className="font-semibold text-slate-900 dark:text-white">{displayName}</span>? Tap that
              spot.
            </>
          )}
        </p>
      )}
    </div>
  );
}

function MatchView({
  q,
  answers,
  setAnswers,
  revealed,
  onSubmit,
}: {
  q: MatchingQuestion;
  answers: Record<string, string>;
  setAnswers: (a: Record<string, string>) => void;
  revealed: boolean;
  onSubmit: (ok: boolean, user: string, correct: string) => void;
}) {
  const rights = useMemo(() => shuffle(q.pairs.map((p) => p.right)), [q]);
  const allFilled = q.pairs.every((p) => answers[p.left]);

  const check = () => {
    const ok = q.pairs.every((p) => answers[p.left] === p.right);
    const user = q.pairs.map((p) => `${p.left} → ${answers[p.left] ?? '?'}`).join('; ');
    const correct = q.pairs.map((p) => `${p.left} → ${p.right}`).join('; ');
    onSubmit(ok, user, correct);
  };

  return (
    <div className="mt-5 space-y-3">
      {q.pairs.map((pair) => (
        <div key={pair.left} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <span className="min-w-[140px] text-sm font-medium text-slate-800 dark:text-slate-100">
            {pair.left}
          </span>
          <select
            className="input flex-1"
            disabled={revealed}
            value={answers[pair.left] ?? ''}
            onChange={(e) => setAnswers({ ...answers, [pair.left]: e.target.value })}
            aria-label={`Match for ${pair.left}`}
          >
            <option value="">Select match…</option>
            {rights.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          {revealed && (
            <span className="text-xs">
              {answers[pair.left] === pair.right ? (
                <CheckCircle2 className="inline h-4 w-4 text-emerald-500" />
              ) : (
                <span className="text-rose-500">→ {pair.right}</span>
              )}
            </span>
          )}
        </div>
      ))}
      {!revealed && (
        <button type="button" className="btn-primary mt-2" disabled={!allFilled} onClick={check}>
          Check answers
        </button>
      )}
    </div>
  );
}
