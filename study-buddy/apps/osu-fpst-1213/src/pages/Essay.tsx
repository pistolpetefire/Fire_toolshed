import { useState } from 'react';
import { ESSAY_PROMPTS, SCENARIO_ESSAYS, TOP50, type TopItem } from '../data/top50';

function Answers({ item }: { item: TopItem }) {
  return (
    <dl className="mt-3 space-y-2 text-sm">
      {ESSAY_PROMPTS.map(([q, k]) => (
        <div key={k}>
          <dt className="font-semibold text-orange-700 dark:text-orange-400">{q}</dt>
          <dd>{item[k]}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Essay() {
  const [pick, setPick] = useState<TopItem | null>(null);
  const [show, setShow] = useState(false);
  const draw = () => {
    setPick(TOP50[Math.floor(Math.random() * TOP50.length)]);
    setShow(false);
  };
  return (
    <div className="space-y-6">
      <header>
        <h1 className="page-title">Essay prep · Top 50</h1>
        <p className="page-subtitle">
          Your review pairs the Top 50 with six questions. Answer all six for a topic and you have an essay outline.
        </p>
      </header>

      <div className="card p-5">
        <button type="button" className="btn-primary text-sm" onClick={draw}>Give me a random essay topic</button>
        {pick && (
          <div className="mt-4">
            <h2 className="font-display text-lg font-semibold">{pick.n}. {pick.title}</h2>
            <ul className="mt-2 list-disc pl-5 text-sm text-slate-500">
              {ESSAY_PROMPTS.map(([q]) => <li key={q}>{q}</li>)}
            </ul>
            <textarea key={pick.n} className="input mt-3 min-h-[160px] w-full" placeholder="Write your answer, then compare." />
            <button type="button" className="btn-secondary mt-3 text-sm" onClick={() => setShow((s) => !s)}>
              {show ? 'Hide' : 'Show'} model outline
            </button>
            {show && <Answers item={pick} />}
          </div>
        )}
      </div>

      <section className="space-y-2">
        <h2 className="font-display text-lg font-semibold">Scenario essays</h2>
        {SCENARIO_ESSAYS.map(([q, points]) => (
          <details key={q} className="card p-4">
            <summary className="cursor-pointer text-sm font-semibold">{q}</summary>
            <ul className="mt-3 list-disc pl-5 text-sm">
              {points.map((x) => <li key={x}>{x}</li>)}
            </ul>
          </details>
        ))}
      </section>

      <div className="space-y-2">
        <h2 className="font-display text-lg font-semibold">Top 50</h2>
        {TOP50.map((item) => (
          <details key={item.n} className="card p-4">
            <summary className="cursor-pointer text-sm font-semibold">{item.n}. {item.title}</summary>
            <Answers item={item} />
          </details>
        ))}
      </div>
    </div>
  );
}
