import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
const result = await build({ stdin: { contents: `
export { EXAM5_STUDY_GUIDE, EXAM5_LECTURE_NOTES, exam5StudyGuideFlashcards, exam5StudyGuideQuestions } from './apps/occc-bio-ap/src/data/exam5StudyGuide';
export { getQuestionsForUnit } from './apps/occc-bio-ap/src/data/unitQuestions';
export { getExamPracticeDeck, getComprehensiveDeck } from './apps/occc-bio-ap/src/data/examPractice';
export { getFlashcardsForUnit } from './apps/occc-bio-ap/src/data/flashcardUnits';
export { getUnitById } from './apps/occc-bio-ap/src/data/courseUnits';
`, resolveDir: process.cwd() }, bundle: true, write: false, platform: 'node', format: 'esm' });
const data = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));

assert.equal(data.EXAM5_STUDY_GUIDE.length, 33);
assert.equal(data.exam5StudyGuideFlashcards.length, 33);
assert.equal(data.exam5StudyGuideQuestions.length, 33);
assert.ok(data.EXAM5_LECTURE_NOTES.length >= 8);
for (const item of data.EXAM5_STUDY_GUIDE) {
  const unit = data.getUnitById(item.unitId);
  assert.equal(unit.examBlock, 5);
  assert.ok(unit.objectives.some(o => o.number === item.objective), `objective for ${item.id}`);
  assert.ok(item.answer.length > 40);
}
assert.deepEqual(data.EXAM5_STUDY_GUIDE.map(i => i.number), Array.from({ length: 33 }, (_, i) => String(i + 1)));
for (const q of data.exam5StudyGuideQuestions) {
  assert.ok(data.getQuestionsForUnit(q.unitId).some(item => item.id === q.id));
  assert.equal(new Set(q.options).size, 4);
  assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
}
for (let i = 0; i < 20; i++) {
  const deck = data.getExamPracticeDeck(5);
  assert.equal(new Set(deck.map(q => q.id)).size, deck.length);
  assert.ok(deck.length >= 50 && deck.length <= 60);
  for (const q of data.exam5StudyGuideQuestions) assert.ok(deck.some(item => item.id === q.id), 'guide question missing');
  for (const cycle of [1, 2, 3, 4]) {
    assert.ok(data.getExamPracticeDeck(cycle).every(q => !q.id.startsWith('e5-')), 'e5 leaked into another exam');
  }
  const comp = data.getComprehensiveDeck();
  assert.equal(new Set(comp.map(q => q.id)).size, comp.length);
  assert.ok(comp.length >= 55 && comp.length <= 60, 'comprehensive size ' + comp.length);
  assert.ok(comp.every(q => !q.id.startsWith('bl-')));
  const units = new Set(comp.map(q => q.unitId));
  for (let u = 1; u <= 10; u++) assert.ok(units.has('unit-' + u), 'comprehensive missing unit-' + u);
  assert.ok(comp.filter(q => q.id.startsWith('e5-')).length >= 10);
}
console.log('Exam 5: 33 prompts, 33 flashcards, 33 questions; valid objectives; guide always in the Exam 5 deck; no leakage to other exams; comprehensive deck spans Units 1–10.');

assert.equal(data.getFlashcardsForUnit('unit-9').filter(c => c.id.startsWith('e5-')).length, 13);
assert.equal(data.getFlashcardsForUnit('unit-10').filter(c => c.id.startsWith('e5-')).length, 20);
assert.equal(data.getFlashcardsForUnit('unit-7').filter(c => c.id.startsWith('e5-')).length, 0);
const dashboard = readFileSync('apps/occc-bio-ap/src/pages/Dashboard.tsx', 'utf8');
assert.ok(dashboard.indexOf('Exam 5 focus') > dashboard.indexOf('Exam 4 focus'));
assert.ok(dashboard.includes("p('/quizzes/exam/5/guide')"));
const app = readFileSync('apps/occc-bio-ap/src/App.tsx', 'utf8');
assert.ok(app.includes('quizzes/exam/5/guide'));
console.log('Dashboard Exam 5 entry, route, and unit-specific flashcard isolation verified.');
