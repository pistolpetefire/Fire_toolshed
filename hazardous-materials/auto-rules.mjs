// Rules that settle a question by a stated rule instead of sending it to a person. Each applies the stricter reading and records itself in
// p.autoRules (rule, evidence) so the decision can be audited and sampled. No network, no AI. Only undecided materials are touched.
//
//  R2  Physical state not read. Toxic and highly toxic have the same limit for solids and liquids (IFC Table 5003.1.1(2): 500 lb and 10 lb),
//      so the state does not change the result. A corrosive with no state is counted as a liquid, the stricter limit (500 gal against 5,000 lb).
//      A flash point with no state is counted as a liquid, which is the stricter reading.
//  R3  Class IA ruled out. IA needs a boiling point under 100 F. A mixture cannot boil below its most volatile ingredient, so when every
//      ingredient was read and none is a GHS Category 1 flammable liquid (H224), the class is IB.
//  R4  Combustible dust is an owner action item (test data or a dust hazard analysis), not a classification a reviewer can settle from an SDS.
//  R7  Older or wording-only SDS. The hazards read from its wording stand; the "verify them" question is not sent to a person. Not for the pre-2012 form
//      whose layout is not read, and not when anything else is open on the sheet.
//  R21 Aerosol with no stated level: Level 3, the class IFC 5103 gives aerosols not identified by level.
//  R5  Project-wide notes (permit date, local amendments, quantities, validation) belong to the project, not to each material.
import {casTokens, validCas} from './cas.mjs?v=20261203h';

export const PROJECT_NOTE = /^(Before facility\/MAQ|Confirm permit|Complete review|Supply owner-confirmed|Complete reviewer validation)/;
const VOLATILE_NAME = /naphtha|gasoline|petrol\b|ligroin|pentane|\bether\b|propylene oxide|acetaldehyde|\blpg\b|propane|butane/i;
const NONE = 'No applicable code hazard identified';

function flashClass(f) { return f < 73 ? ['Flammable liquid', 'Class IB'] : f < 100 ? ['Flammable liquid', 'Class IC'] : f < 140 ? ['Combustible liquid', 'Class II'] : f < 200 ? ['Combustible liquid', 'Class IIIA'] : ['Combustible liquid', 'Class IIIB']; }

/** True when every listed ingredient was read, none is Category 1 flammable, and nothing in the name or ingredients is an obviously volatile stream. */
function iaRuledOut(p, table) {
  const cas = casTokens(String(p.components || '')).filter(validCas);
  if (!cas.length || !table?.codes) return false;
  if (cas.some(c => (table.codes[c] || '').split(' ').includes('H224'))) return false;
  return !VOLATILE_NAME.test(p.name + ' ' + (p.components || ''));
}

/** Joins hazard rows that name the same code class (type and classification), keeping every piece of SDS evidence. R2 can give several
 *  toxic rows (oral, dermal, inhalation) the same classification once the state is set aside, and the assessment allows one row per class. */
export function mergeSameHazards(hazards) {
  const out = [], seen = new Map(), add = (a, b) => !b || a.includes(b) ? a : a ? a + ' ' + b : b;
  for (const h of hazards || []) {
    const key = String(h.type ?? '').trim().toLowerCase() + '|' + String(h.classification ?? '').toLowerCase();
    const first = String(h.type ?? '').trim() ? seen.get(key) : null;
    if (!first) { out.push(h); if (String(h.type ?? '').trim()) seen.set(key, h); continue; }
    first.sdsEvidence = add(first.sdsEvidence, h.sdsEvidence); first.rationale = add(first.rationale, h.rationale);
    if (Array.isArray(h.databaseChecks) && h.databaseChecks.length) first.databaseChecks = [...(first.databaseChecks || []), ...h.databaseChecks];
  }
  return out;
}

/** Applies the rules to one material (mutates it). Returns the rule ids that fired. */
export function applyAutoRules(p, table) {
  if (p.reviewedBy || !Array.isArray(p.questions)) return [];
  const fired = [], log = (rule, evidence) => { (p.autoRules ||= []); if (!p.autoRules.some(x => x.rule === rule && x.evidence === evidence)) p.autoRules.push({rule, evidence}); if (!fired.includes(rule)) fired.push(rule); };
  const drop = re => { const hit = p.questions.filter(q => re.test(q)); p.questions = p.questions.filter(q => !re.test(q)); return hit; };
  const ref = p.hazards[0]?.codeReference || 'IBC/IFC';
  const isAerosolOrGas = /^(gas|aerosol)$/i.test(String(p.physicalState || ''));

  // R5
  const notes = drop(PROJECT_NOTE);
  if (notes.length) { p.projectNotes = [...new Set([...(p.projectNotes || []), ...notes])]; }

  // R4
  const dust = drop(/^Combustible dust:/);
  if (dust.length) { p.ownerItems = [...new Set([...(p.ownerItems || []), 'Combustible dust: the owner supplies test data or a dust hazard analysis for how the material is used.'])]; log('R4', 'The SDS warns of combustible dust; the owner supplies test data or a dust hazard analysis.'); }

  // R2, toxic and highly toxic: the limits are the same for liquids and solids
  if (drop(/^(Toxic|Highly toxic): the physical state was not read/).length) {
    for (const h of p.hazards) if ((h.type === 'Toxic' || h.type === 'Highly toxic') && !/liquid|solid/i.test(h.classification)) {
      h.rationale += ' Rule R2: the physical state was not read; the code limit is the same for liquids and solids, so the result does not depend on it.';
      h.classification = 'liquid or solid (state not read; same limit)';
    }
    p.hazards = mergeSameHazards(p.hazards);
    log('R2', 'Toxic and highly toxic have identical solid and liquid limits (IFC Table 5003.1.1(2)).');
  }
  // R2, corrosive: the liquid limit (gallons) is the stricter one
  if (drop(/^Corrosive hazard: the physical state was not read/).length) {
    for (const h of p.hazards) if (h.type === 'Corrosive' && !/liquid|solid/i.test(h.classification)) {
      h.rationale += ' Rule R2: the physical state was not read; counted as a liquid, the stricter limit.';
      h.classification = 'liquid (state not read; the stricter limit applies)';
    }
    p.hazards = mergeSameHazards(p.hazards);
    log('R2', 'Corrosive with no state is counted as a liquid, the stricter limit.');
  }
  // R2, flash point read with no state: count it as a liquid
  const fpQ = drop(/^A flash point of \d+ °F was read but the physical state was not/);
  if (fpQ.length && typeof p.flashPointF === 'number' && !isAerosolOrGas && !p.hazards.some(h => /flammable|combustible/i.test(h.type))) {
    const [type, cls0] = flashClass(p.flashPointF);
    let cls = cls0;
    const ia = cls0 === 'Class IB' && !iaRuledOut(p, table);
    const none = p.hazards.findIndex(h => h.type === NONE); if (none >= 0) p.hazards.splice(none, 1);
    p.hazards.push({type, classification: cls + ' (state not read; counted as a liquid)', category: 'Physical', calculated: true,
      sdsEvidence: 'Section 9: flash point ' + Math.round(p.flashPointF) + ' °F; the physical state was not read.', codeReference: ref,
      rationale: 'Read by fixed rules (no AI). Rule R2: a flash point with no state is counted as a liquid, the stricter reading. Reviewer validation required.', databaseChecks: []});
    if (ia) p.questions.push('Flash point is below 73 °F but no boiling point was read: Class IA (boiling point below 100 °F) was not ruled out. Confirm the boiling point.');
    log('R2', 'Flash point ' + Math.round(p.flashPointF) + ' °F with no state: counted as a liquid, ' + cls + '.');
  } else if (fpQ.length) p.questions.push(...fpQ); // no flash point number to work from: leave the question

  // R21 (owner decision): IFC 5103 classifies aerosol products that are not identified by level as Level 3, the strictest level. An aerosol whose
  // SDS gives no level, or only flammable-liquid statements, is counted as a Level 3 aerosol instead of waiting for a person.
  const AEROSOL_Q = /^(?:Aerosol: the SDS gives no aerosol Level|Flammable-liquid statement on an aerosol product)/;
  if (p.questions.some(q => AEROSOL_Q.test(q))) {
    drop(AEROSOL_Q);
    p.hazards = p.hazards.filter(h => h.fromCasTable || !(/^Flammable liquid$/.test(h.type) || (h.type === 'Flammable aerosol' && /not determined/i.test(h.classification))));
    p.hazards.push({type: 'Flammable aerosol', classification: 'Level 3', category: 'Physical', sdsEvidence: 'The SDS describes an aerosol and gives no aerosol level.',
      codeReference: ref, rationale: 'Read by fixed rules (no AI). Rule R21: an aerosol not identified by level is classified Level 3 (IFC 5103). Reviewer validation required.', databaseChecks: []});
    log('R21', 'Aerosol with no stated level counted as Level 3 (IFC 5103).');
  }

  // R7: older or wording-only SDS (accepted by the owner). The R-phrase, wording and old-layout cautions are dropped when the read found a result and nothing else is open.
  const OLD_VERIFY = /^(?:Older \(pre-2012\) MSDS: hazards were read from|Hazards were recognised from standard hazard wording only|Hazards were read from pre-GHS R-phrases)/;
  if (p.questions.some(q => OLD_VERIFY.test(q)) && p.hazards.length && p.questions.every(q => OLD_VERIFY.test(q) || PROJECT_NOTE.test(q))) {
    const gone = drop(OLD_VERIFY);
    for (const h of p.hazards) if (!/Rule R7/.test(h.rationale || '')) h.rationale = (h.rationale || '') + ' Rule R7: read from older or wording-only SDS text and accepted; the owner validates the SDS date.';
    log('R7', 'Hazards read from older or wording-only SDS text are accepted: ' + gone.length + ' verify question(s) not sent to a person.');
  }

  // R3
  const iaQ = p.questions.filter(q => /^Flash point is below \d+ °F but no boiling point was read/.test(q));
  if (iaQ.length && iaRuledOut(p, table)) {
    p.questions = p.questions.filter(q => !iaQ.includes(q));
    log('R3', 'Class IA ruled out: every ingredient was read and none is GHS Category 1 flammable (H224), so the mixture cannot boil below 100 °F. Class IB.');
  }
  return fired;
}

/** Project-wide notes gathered from every material, with how many materials carry each. */
export function projectChecklist(w) {
  const n = new Map();
  for (const p of w.products) for (const q of p.projectNotes || []) n.set(q, (n.get(q) || 0) + 1);
  return [...n].map(([note, count]) => ({note, count})).sort((a, b) => b.count - a.count);
}
