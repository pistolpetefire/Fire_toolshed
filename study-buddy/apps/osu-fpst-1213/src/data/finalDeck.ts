import type { MCQuestion } from '../types';
import { READINGS, finalQuestions } from './finalBank';
import { balanceDeck, shuffle } from './quizQuestions';

/** 66 multiple choice: at least one from every reading group, the rest at random. */
export function buildMockFinal(): MCQuestion[] {
  const first = READINGS.flatMap((r) => shuffle(finalQuestions.filter((q) => q.reading === r.key)).slice(0, 1));
  const rest = shuffle(finalQuestions.filter((q) => !first.includes(q)));
  return balanceDeck(shuffle([...first, ...rest.slice(0, 66 - first.length)]));
}

export function drillPool(key: string, missedIds: string[]): { title: string; pool: MCQuestion[] } {
  if (key === 'missed') return { title: 'Questions you missed', pool: finalQuestions.filter((q) => missedIds.includes(q.id)) };
  if (key === 'all') return { title: 'Every final question', pool: finalQuestions };
  const weeks = READINGS.filter((r) => `weeks-${r.weeks}` === key).map((r) => r.key);
  if (weeks.length) return { title: `Weeks ${key.slice(6)}`, pool: finalQuestions.filter((q) => weeks.includes(q.reading ?? '')) };
  return { title: READINGS.find((r) => r.key === key)?.label ?? 'Drill', pool: finalQuestions.filter((q) => q.reading === key) };
}
