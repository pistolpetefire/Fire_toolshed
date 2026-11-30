// Is mass notification required? UFC 4-010-01 (Change 3) Standard 21. No AI, no network. Blank = unknown, never zero or "no".
import {EDITION, SOURCE, FIELDS, NOT_EVALUATED} from './data.mjs';
export {EDITION, SOURCE, FIELDS, NOT_EVALUATED};
const tri = v => v === true || v === 'yes' ? true : v === false || v === 'no' ? false : null;
const num = v => (v === '' || v == null || !Number.isFinite(+v)) ? null : +v;
const any3 = a => a.includes(true) ? true : a.every(x => x === false) ? false : null;
const all3 = a => a.includes(false) ? false : a.every(x => x === true) ? true : null;
const not3 = x => x === null ? null : !x;
const st = t => t === true ? 'APPLIES' : t === false ? 'DOES_NOT_APPLY' : 'UNRESOLVED';
const ex = (text, t) => ({text, state: t === true ? 'MET' : t === false ? 'NOT_MET' : 'UNKNOWN'});

export function evaluate(input = {}) {
  const i = input, out = {edition: EDITION, source: SOURCE, errors: [], provisions: [], notEvaluated: NOT_EVALUATED};
  const P = out.provisions;
  const add = (id, section, title, t, detail, extra = {}) => P.push({id, section, title, status: st(t), detail, ...extra});
  for (const k of ['persons', 'grossSqft', 'housingUnits']) if (i[k] != null && i[k] !== '' && (num(i[k]) == null || num(i[k]) < 0)) out.errors.push(`${k} must be a number of zero or more.`);
  if (out.errors.length) return out;
  const dod = tri(i.dodBuilding), leased = tri(i.leasedOffInstallation), temp = tri(i.temporaryUnder7), exp = tri(i.expeditionary);
  const persons = num(i.persons), area = num(i.grossSqft), units = num(i.housingUnits);
  // Inhabited building test: 11 or more personnel and more than one person per 430 gross sq ft.
  const countOk = persons == null ? null : persons >= 11;
  const densOk = persons == null || area == null ? null : (persons === 0 ? false : area / persons < 430);
  const highHousing = units == null ? null : units >= 13;
  const inhabitedFinal = highHousing === true ? true : (countOk === false || densOk === false) ? false : all3([countOk, densOk]);
  let finding;
  if (persons != null && persons > 0 && area != null) finding = `${persons} personnel in ${area} sq ft is ${(area / persons).toFixed(0)} sq ft per person. Inhabited needs 11 or more personnel and fewer than 430 sq ft per person.`;
  add('m-def-inhabited', '1-8 and Definitions', 'Inhabited building test', inhabitedFinal, 'A building or portion is inhabited when routinely occupied by 11 or more DoD personnel with a population density greater than one person per 430 gross sq ft (40 sq m), or when it is high occupancy family housing (13 or more units per building). In a building that has 11 or more personnel, only the portions dense enough (for example an administrative area inside a hangar) are treated as inhabited; the rest may be low occupancy.', finding ? {finding} : {});
  // Covered by a trigger in 1-6
  const trig = [tri(i.newConstruction), tri(i.majorInvestment), tri(i.changeToInhabited), tri(i.purchasedExisting), exp];
  const triggered = any3(trig);
  add('m-1-6', '1-6', 'Project is covered by UFC 4-010-01', all3([dod, not3(leased), triggered]),
    'The standards apply to DoD inhabited buildings, high occupancy family housing, inhabited tenant buildings on DoD installations and DoD expeditionary structures. Mandatory for all new construction and inhabited additions (1-6.1, 1-6.3); for existing buildings only when renovation costs exceed 50% of replacement cost (1-6.2.1), a low occupancy building becomes inhabited (1-6.2.2), or DoD buys an existing inhabited building (1-6.6); and for expeditionary structures that meet the inhabited occupancy criteria (1-6.9).', {exceptions: [
      ex('DoD building or equivalent (1-6)', dod), ex('Not leased space off DoD property (1-6.4)', not3(leased)),
      ex('New construction or addition (1-6.1, 1-6.3)', tri(i.newConstruction)), ex('Existing building over 50% of replacement cost (1-6.2.1)', tri(i.majorInvestment)),
      ex('Low occupancy converted to inhabited (1-6.2.2)', tri(i.changeToInhabited)), ex('Purchased existing inhabited building (1-6.6)', tri(i.purchasedExisting)), ex('Expeditionary structure (1-6.9)', exp)]});
  add('m-1-6-4', '1-6.4', 'Leased space off DoD property', leased, 'This UFC does not govern leased space, or GSA space, not on DoD property. DoD Instruction 2000.12 and the Interagency Security Committee standard apply instead.');
  const allNo = [tri(i.newConstruction), tri(i.majorInvestment), tri(i.changeToInhabited), tri(i.purchasedExisting), exp].every(x => x === false);
  add('m-1-6-2-1-below', '1-6.2.1', 'Existing building at or under 50% of replacement cost', allNo ? true : null,
    'Where project costs do not exceed 50% of replacement cost and no other trigger applies, compliance with the standards is recommended, not required.');
  // Exceptions 1-7 and 1-6.10
  const lowOccupancy = not3(inhabitedFinal);
  const exempt = [lowOccupancy, temp, tri(i.lowOccHousing), tri(i.fisherHouse), tri(i.townCenter), tri(i.militaryProtective), tri(i.parkingOnly)];
  const exempts = any3(exempt);
  add('m-1-7', '1-7 and 1-6.10', 'Exceptions: exempt from Standard 21', exempts, 'These are exempt from all provisions: low occupancy buildings (1-7.1), family housing of 12 units or fewer (1-7.2), Fisher houses of 24 units or fewer (1-7.3), qualifying town centers (1-7.4), military protective construction (1-7.6) and parking structures without inhabited areas (1-7.7). Transitional, temporary and relocatable buildings of seven years or less need only Standards 1 to 5 (1-6.10), so Standard 21 is not required. Compliance is recommended where possible.', {exceptions: [
    ex('Low occupancy building (1-7.1)', lowOccupancy), ex('Temporary or relocatable, seven years or less (1-6.10)', temp), ex('Family housing, 12 units or fewer (1-7.2)', tri(i.lowOccHousing)),
    ex('Fisher house, 24 units or fewer (1-7.3)', tri(i.fisherHouse)), ex('Town center (1-7.4)', tri(i.townCenter)), ex('Military protective construction (1-7.6)', tri(i.militaryProtective)), ex('Parking structure only (1-7.7)', tri(i.parkingOnly))]});
  const eul = tri(i.enhancedUseLease);
  add('m-1-7-5', '1-7.5', 'Enhanced use lease: case-by-case', eul, 'Facilities associated with enhanced use leases are exempt unless the facility warrants additional force protection because of its purpose or location. Application of the standards must be justified case by case. A human decision, so this tool never settles it.', {review: true});
  // Result
  const standard21 = all3([dod, not3(leased), triggered, inhabitedFinal, not3(exempts), eul === true ? null : not3(eul)]);
  add('m-std-21', '3-22 (Standard 21)', 'Mass notification is required', standard21, 'All buildings required to comply must have a timely means to notify occupants of threats and instruct them what to do in response. The building provides real-time information to occupants, or personnel in the immediate vicinity, during emergencies, specific enough to determine the response actions. Design the building mass notification system in accordance with UFC 4-021-01 (UFC 3-600-01 in its 2026 rewrite).');
  add('m-4-3', '4-3', 'Expeditionary structures', exp, 'Container, modular and pre-engineered structures: all Chapter 3 standards apply. Fabric covered structures, trailers and other expeditionary structures: Standards 10, 11, 12, 15, 19 and 21 (mass notification) apply. Standard 21 applies when the structure meets the inhabited occupancy criteria.');
  const s = {applies: 0, doesNotApply: 0, unresolved: 0, exempt: 0};
  const std = P.find(p => p.id === 'm-std-21');
  out.answer = std.status === 'APPLIES' ? 'REQUIRED' : std.status === 'DOES_NOT_APPLY' ? 'NOT_REQUIRED' : 'UNRESOLVED';
  out.mnsRequiredValue = std.status === 'APPLIES' ? true : std.status === 'DOES_NOT_APPLY' ? false : null;
  for (const p of P) s[p.status === 'APPLIES' ? 'applies' : p.status === 'DOES_NOT_APPLY' ? 'doesNotApply' : p.status === 'EXEMPT' ? 'exempt' : 'unresolved']++;
  out.summary = s;
  out.caveat = 'For DoD projects under UFC 4-010-01 only. Unknown inputs are never treated as no. Text is a short paraphrase; read the UFC section. Answer "mnsRequired" in the DoD Fire Alarm tool from this result.';
  return out;
}
export const EXAMPLE_INPUT = {dodBuilding: true, leasedOffInstallation: false, newConstruction: true, majorInvestment: false, changeToInhabited: false, purchasedExisting: false, expeditionary: false, temporaryUnder7: false, persons: 40, grossSqft: 12000, lowOccHousing: false, fisherHouse: false, townCenter: false, enhancedUseLease: false, militaryProtective: false, parkingOnly: false};
