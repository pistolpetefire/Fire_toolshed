// Carbon monoxide (CO) detection layer for a Florida project in the Trigger Finder.
// Sources, read on NFPA LiNK on 12/28/2026: NFPA 101-2021 and NFPA 101-2024 (every section a "carbon monoxide" search of each edition returns),
// and F.S. 553.885 (Florida Senate, 2026 statutes). The Florida amendment files in code-library/florida (FFPC 8th and 9th Edition, NFPA 1 and
// NFPA 101) have no carbon monoxide text, so the NFPA 101 base text applies as written. FBC-Building Section 915 (Carbon Monoxide Protection)
// is where F.S. 553.885 says alarms may also be placed; its text is not loaded here.
// The IBC edition picks the NFPA 101 edition, as in ffpc.mjs: 2021 = FFPC 8th Edition (NFPA 101-2021), 2024 = FFPC 9th Edition (NFPA 101-2024).
// "text" and "scope" fields are short paraphrases, not code text. Same three-valued logic as rules.mjs.
import {T} from './rules.mjs';

export const OCC = {
  assembly: 'assembly', educational: 'educational', dayCare: 'day care (more than 12 clients)', dayCareHome: 'day-care home',
  healthCare: 'health care (hospital, nursing home, limited care)', ambulatory: 'ambulatory health care', detention: 'detention and correctional',
  oneTwo: 'one- and two-family dwelling', lodging: 'lodging or rooming house', hotel: 'hotel or dormitory', apartment: 'apartment building',
  bcSmall: 'residential board and care, small (16 or fewer residents)', bcLarge: 'residential board and care, large (more than 16 residents)',
  other: 'business, mercantile, industrial, storage or other'
};
const GARAGE = {none: 'no attached garage', comm: 'attached garage, communicating', gyp: 'attached garage, separated by a gypsum-panel wall', other: 'attached garage, other separation'};
const FACILITY = ['hospital', 'inpatient hospice', 'nursing home', 'state correctional institution', 'none of these'];
// IBC groups that can only be an "other" NFPA 101 occupancy for this check, so the question is not asked.
const OTHER_GROUPS = ['F-1', 'F-2', 'H-1', 'H-2', 'H-3', 'H-4', 'H-5', 'M', 'S-1', 'S-2', 'U'];

export const CO_FIELDS = {
  ffpcNfpaOcc: {scope: 'fa', florida: true, drives: true, label: 'NFPA 101 occupancy of this fire area (for the CO check)', type: 'select', options: Object.values(OCC)},
  ffpcSleeping: {scope: 'fa', florida: true, drives: true, label: 'Has rooms used for sleeping', type: 'bool', help: 'Clients in a day-care home, or any sleeping room for F.S. 553.885.'},
  ffpcFuel: {scope: 'fa', florida: true, label: 'Permanently installed fuel-burning appliance, heater or fireplace, or a fuel-burning HVAC system, in or serving this fire area', type: 'bool'},
  ffpcFuelInUnits: {scope: 'fa', florida: true, label: 'Fuel-burning appliance or fireplace inside the dwelling units or guest rooms', type: 'bool'},
  ffpcFuelOutsideUnits: {scope: 'fa', florida: true, label: 'Fuel-burning appliance, fireplace or fuel-burning HVAC elsewhere in the building, outside the units', type: 'bool'},
  ffpcGarage: {scope: 'fa', florida: true, drives: true, label: 'Attached garage next to this fire area', type: 'select', options: Object.values(GARAGE)},
  ffpcGarageOpen: {scope: 'fa', florida: true, label: 'That garage is an open parking structure', type: 'bool'},
  ffpcGarageMechVent: {scope: 'fa', florida: true, label: 'That garage is mechanically ventilated per the mechanical code', type: 'bool'},
  ffpcHcFireplace: {scope: 'fa', florida: true, label: 'Direct-vent gas fireplace or solid fuel-burning fireplace in the building', type: 'bool'},
  ffpcStatFacility: {scope: 'fa', florida: true, label: 'Facility type named in F.S. 553.885', type: 'select', options: FACILITY},
  ffpcAddition: {scope: 'b', florida: true, label: 'The work in the existing building includes an addition (more floor area, stories or height)', type: 'bool'}
};

export const occOf = fa => fa.ffpcNfpaOcc ?? (OTHER_GROUPS.includes(fa.group) ? OCC.other : null);
const isOcc = (...o) => fa => { const v = occOf(fa); return v == null ? null : o.includes(v); };
const isNew = b => T.not(b.ffpcExisting);
const isExisting = b => T.is(b.ffpcExisting, true);
const UNIT_OCC = [OCC.hotel, OCC.apartment];
const SLEEP_OCC = [OCC.healthCare, OCC.detention, OCC.oneTwo, OCC.lodging, OCC.hotel, OCC.apartment, OCC.bcSmall, OCC.bcLarge];
const sleeping = fa => { const v = occOf(fa); return v == null ? null : SLEEP_OCC.includes(v) ? true : fa.ffpcSleeping; };
const g = (fa, k) => fa.ffpcGarage == null ? null : fa.ffpcGarage === GARAGE[k];
const attached = fa => fa.ffpcGarage == null ? null : fa.ffpcGarage !== GARAGE.none;
const vented = fa => T.or(fa.ffpcGarageOpen, fa.ffpcGarageMechVent);
// A garage trigger counts only when the garage is neither an open parking structure nor mechanically ventilated (the exemption lists of each section).
const garageHazard = (sel) => fa => { const s = sel(fa); return s === false ? false : T.and(s, T.not(vented(fa))); };
const commHazard = garageHazard(fa => g(fa, 'comm'));
const gypHazard = garageHazard(fa => g(fa, 'gyp'));
const attachedHazard = garageHazard(attached);
const fuelAny = fa => { const v = occOf(fa); return v == null ? null : UNIT_OCC.includes(v) ? T.or(fa.ffpcFuelInUnits, fa.ffpcFuelOutsideUnits) : fa.ffpcFuel; };
const facility = fa => { const v = occOf(fa); if (v == null) return null; if (![OCC.healthCare, OCC.detention].includes(v)) return 'none of these'; return fa.ffpcStatFacility ?? null; };
const statInstitution = fa => { const f = facility(fa); return f == null ? null : f !== 'none of these'; };
const statExcluded = fa => { const f = facility(fa); return f == null ? null : ['hospital', 'inpatient hospice', 'nursing home'].includes(f); };

const c = (label, t) => ({label, t});
const garageKeys = fa => fa.ffpcGarage && fa.ffpcGarage !== GARAGE.none ? ['ffpcGarage', 'ffpcGarageOpen', 'ffpcGarageMechVent'] : ['ffpcGarage'];
const occKey = fa => OTHER_GROUPS.includes(fa.group) && fa.ffpcNfpaOcc == null ? [] : ['ffpcNfpaOcc'];
// needs(fa, b): the questions this rule asks for one fire area. Only the occupancy is asked until it is known, and nothing else when it does not match.
const needs = (occs, keysFor, building = ['ffpcExisting']) => Object.assign((fa, b) => {
  const bk = typeof building === 'function' ? building(b || {}) : building;
  const v = occOf(fa || {});
  if (v == null) return [...occKey(fa || {}), ...bk];
  if (occs && !occs.includes(v)) return occKey(fa);
  return [...occKey(fa), ...bk, ...keysFor(fa, b || {})];
}, {occs});
// occs: the NFPA 101 occupancies a rule covers (null = all); the engine skips a rule for a fire area whose occupancy is known and not listed.
const R = (o) => ({kind: 'co', groups: 'any', occs: o.needs.occs, ...o});

const assemblyScope = 'CO detection and warning equipment per 9.12 (NFPA 72): on the ceilings of rooms with permanently installed fuel-burning appliances or fireplaces; centrally in occupiable spaces served by the first supply air register of a fuel-burning HVAC system; centrally in occupiable spaces next to the attached garage. Not required in the garage itself.';
const edScope = (s1, s2) => `CO detectors per 9.12 (NFPA 72): on the ceilings of rooms with permanently installed fuel-burning appliances; centrally in occupiable spaces served by the first supply air register of a fuel-burning HVAC system; centrally in occupiable spaces next to a communicating attached garage or a garage behind a gypsum-panel wall. Detectors in appliance rooms send their signal to an approved on-site or off-premises location per NFPA 72 (${s1}). Not required in garages (${s2}).`;
const edConds = [c('Permanently installed fuel-burning appliance, or fuel-burning HVAC serving the space', fa => fa.ffpcFuel),
  c('Next to a communicating attached garage that is neither open nor mechanically ventilated', commHazard),
  c('Next to an attached garage behind a gypsum-panel wall that is neither open nor mechanically ventilated', gypHazard)];
const edKeys = fa => ['ffpcFuel', ...garageKeys(fa)];
const hcScope = (s) => `CO detection per 9.12 (NFPA 72) on the ceilings of rooms with permanently installed fuel-burning appliances, including fireplaces, and within 36 in. of the first supply air register of a fuel-burning HVAC system (${s}).`;
const dwellingScope = (s, unit) => `CO alarms or CO detectors per 9.12 outside each separate ${unit} sleeping area in the immediate vicinity of the sleeping rooms, and on every occupiable level, including basements and excluding attics and crawl spaces (${s}).`;
const dwellingConds = (what) => [c(`${what} with a communicating attached garage that is neither open nor mechanically ventilated`, commHazard), c(`${what} with fuel-burning appliances or fireplaces`, fa => fa.ffpcFuel)];
const unitConds = (what) => [c(`${what} with a communicating attached garage that is neither open nor mechanically ventilated`, commHazard), c(`${what} with a permanently installed fuel-burning appliance or fireplace`, fa => fa.ffpcFuelInUnits)];
const unitKeys = fa => ['ffpcFuelInUnits', ...garageKeys(fa)];
const outsideScope = (s4, s5) => `Where fuel-burning appliances or fireplaces are outside the units: CO detectors per the manufacturer's instructions on the ceilings of rooms with permanently installed fuel-burning appliances or fireplaces, centrally in occupiable spaces served by the first supply air register of a fuel-burning HVAC system, and centrally in occupiable spaces next to a communicating attached garage (${s4}). Their signal goes to an approved on-site or off-premises location per NFPA 72 (${s5}).`;

export const CO_RULES = [
  R({id: 'NFPA 101 12.3.4.4.1', title: 'CO: new assembly', scope: assemblyScope,
    when: (fa, b) => T.and(isOcc(OCC.assembly)(fa), isNew(b)),
    any: [c('Permanently installed fuel-burning appliance or fireplace, or fuel-burning HVAC serving the space', fa => fa.ffpcFuel), c('Next to an attached garage that is neither open nor mechanically ventilated', attachedHazard)],
    needs: needs([OCC.assembly], edKeys)}),
  R({id: 'NFPA 101 14.3.4.4.1', title: 'CO: new educational', scope: edScope('14.3.4.4.2', '14.3.4.4.3'),
    when: (fa, b) => T.and(isOcc(OCC.educational)(fa), isNew(b)), any: edConds, needs: needs([OCC.educational], edKeys)}),
  R({id: 'NFPA 101 15.3.4.4.1', since: '2024', title: 'CO: existing educational (new in the 9th Edition)', scope: edScope('15.3.4.4.2', '15.3.4.4.3'),
    when: (fa, b) => T.and(isOcc(OCC.educational)(fa), isExisting(b)), any: edConds, needs: needs([OCC.educational], edKeys)}),
  R({id: 'NFPA 101 16.3.4.5.1.1', since: '2024', title: 'CO: new day care (new in the 9th Edition)', scope: edScope('16.3.4.5.1.2', '16.3.4.5.1.3'),
    when: (fa, b) => T.and(isOcc(OCC.dayCare)(fa), isNew(b)), any: edConds, needs: needs([OCC.dayCare], edKeys)}),
  R({id: 'NFPA 101 17.3.4.5.1', since: '2024', title: 'CO: existing day care (new in the 9th Edition)', scope: edScope('17.3.4.5.2', '17.3.4.5.3'),
    when: (fa, b) => T.and(isOcc(OCC.dayCare)(fa), isExisting(b)), any: edConds, needs: needs([OCC.dayCare], edKeys)}),
  ...[['16.6.3.4.6', null, isNew, 'new'], ['17.6.3.4.6', '2024', isExisting, 'existing']].map(([s, since, age, w]) => R({id: 'NFPA 101 ' + s, since, title: `CO: ${w} day-care home with client sleeping` + (since ? ' (new in the 9th Edition)' : ''),
    scope: `Single-station or multiple-station CO alarms or detectors per 9.12 (${s}).`,
    when: (fa, b) => T.and(isOcc(OCC.dayCareHome)(fa), age(b)),
    all: [c('Clients sleep there', fa => fa.ffpcSleeping), c('Fuel-fired equipment, or an enclosed (not open) parking structure attached', fa => T.or(fa.ffpcFuel, (() => { const a = attached(fa); return a === false ? false : T.and(a, T.not(fa.ffpcGarageOpen)); })()))],
    needs: needs([OCC.dayCareHome], fa => ['ffpcSleeping', 'ffpcFuel', ...(fa.ffpcGarage && fa.ffpcGarage !== GARAGE.none ? ['ffpcGarage', 'ffpcGarageOpen'] : ['ffpcGarage'])])})),
  R({id: 'NFPA 101 18.3.4.6.2', since: '2024', title: 'CO: new health care (new in the 9th Edition)', scope: hcScope('18.3.4.6.2'),
    when: (fa, b) => T.and(isOcc(OCC.healthCare)(fa), isNew(b)), any: [c('Permanently installed fuel-burning appliance or fireplace, or fuel-burning HVAC', fa => fa.ffpcFuel)],
    needs: needs([OCC.healthCare], () => ['ffpcFuel'])}),
  ...[['18.5.2.3', isNew, 'new'], ['19.5.2.3', isExisting, 'existing']].map(([s, age, w]) => R({id: 'NFPA 101 ' + s, title: `CO: fireplace in a ${w} health care occupancy`,
    scope: `Electrically supervised CO detection per 9.12 in the room with the direct-vent gas fireplace or solid fuel-burning fireplace (${s}(2)(f) and (3)(d)). The other fireplace conditions in ${s} apply too.`,
    when: (fa, b) => T.and(isOcc(OCC.healthCare)(fa), age(b)), any: [c('Direct-vent gas or solid fuel-burning fireplace', fa => fa.ffpcHcFireplace)],
    needs: needs([OCC.healthCare], () => ['ffpcHcFireplace'])})),
  R({id: 'NFPA 101 20.3.4.5.2', since: '2024', title: 'CO: new ambulatory health care (new in the 9th Edition)', scope: hcScope('20.3.4.5.2'),
    when: (fa, b) => T.and(isOcc(OCC.ambulatory)(fa), isNew(b)), any: [c('Permanently installed fuel-burning appliance or fireplace, or fuel-burning HVAC', fa => fa.ffpcFuel)],
    needs: needs([OCC.ambulatory], () => ['ffpcFuel'])}),
  ...[['22.3.4.5.1', isNew, 'new'], ['23.3.4.5.1', isExisting, 'existing']].map(([s, age, w]) => R({id: 'NFPA 101 ' + s, since: '2024', title: `CO: ${w} detention and correctional (new in the 9th Edition)`,
    scope: `CO detection and warning equipment per 9.12: on the ceilings of rooms with permanently installed fuel-burning appliances or fireplaces; centrally in occupiable spaces served by the first supply air register of fuel-burning HVAC; centrally in occupiable spaces next to an attached garage that holds equipment that could produce CO (${s}). Not required in garages.`,
    when: (fa, b) => T.and(isOcc(OCC.detention)(fa), age(b)),
    any: [c('Permanently installed fuel-burning appliance or fireplace, or fuel-burning HVAC', fa => fa.ffpcFuel), c('Next to an attached garage that is neither open nor mechanically ventilated', attachedHazard)],
    needs: needs([OCC.detention], edKeys)})),
  // One- and two-family and lodging: new only in 2021, new and existing in 2024.
  ...[['24.3.4.2.1', OCC.oneTwo, 'one- and two-family dwelling', 'Dwelling unit', 'dwelling unit'], ['26.3.4.6.1', OCC.lodging, 'lodging or rooming house', 'Lodging or rooming house', '']].flatMap(([s, o, name, what, unit]) => [
    R({id: 'NFPA 101 ' + s, until: '2021', title: `CO: new ${name}`, scope: dwellingScope(s.replace(/1$/, '2'), unit ? unit : '').replace('  ', ' '),
      when: (fa, b) => T.and(isOcc(o)(fa), isNew(b)), any: dwellingConds(what), needs: needs([o], edKeys)}),
    R({id: 'NFPA 101 ' + s, since: '2024', title: `CO: new or existing ${name}`, scope: dwellingScope(s.replace(/1$/, '2'), unit ? unit : '').replace('  ', ' ') + ' The 9th Edition adds existing buildings.',
      when: fa => isOcc(o)(fa), any: dwellingConds(what), needs: needs([o], edKeys)})]),
  // Hotels and apartments: one rule for the units, one for fuel-burning equipment outside them.
  ...[['28.3.4.7', OCC.hotel, isNew, 'new hotel or dormitory', 'Guest rooms or suites', null], ['29.3.4.6', OCC.hotel, isExisting, 'existing hotel or dormitory', 'Guest rooms or suites', null],
    ['30.3.4.6', OCC.apartment, isNew, 'new apartment building', 'Dwelling units', null], ['31.3.4.6', OCC.apartment, isExisting, 'existing apartment building', 'Dwelling units', '2024']].flatMap(([s, o, age, name, what, since]) => [
    R({id: `NFPA 101 ${s}.1`, since, title: `CO: ${name}, inside the units` + (since ? ' (new in the 9th Edition)' : ''),
      scope: o === OCC.hotel ? `CO alarms or detectors per 9.12 on every occupiable level of the guest room or suite and in the immediate vicinity of the sleeping rooms (${s}.2).` : dwellingScope(`${s}.2`, 'dwelling unit').replace(', including basements and excluding attics and crawl spaces', ' of the dwelling unit'),
      when: (fa, b) => T.and(isOcc(o)(fa), age(b)), any: unitConds(what), needs: needs([o], unitKeys)}),
    R({id: `NFPA 101 ${s}.4`, since, title: `CO: ${name}, fuel-burning equipment outside the units` + (since ? ' (new in the 9th Edition)' : ''), scope: outsideScope(`${s}.4`, `${s}.5`),
      when: (fa, b) => T.and(isOcc(o)(fa), age(b)), any: [c('Fuel-burning appliance, fireplace or fuel-burning HVAC outside the units', fa => fa.ffpcFuelOutsideUnits)],
      needs: needs([o], () => ['ffpcFuelOutsideUnits'])})]),
  R({id: 'NFPA 101 32.2.3.4.4.1', title: 'CO: new small residential board and care',
    scope: 'CO alarms or detectors per 9.12 outside each separate sleeping area near the sleeping rooms, in sleeping rooms with fuel-burning appliances or fireplaces, on every occupiable level including basements, and centrally in occupiable spaces next to a communicating attached garage (32.2.3.4.4.2).',
    when: (fa, b) => T.and(isOcc(OCC.bcSmall)(fa), isNew(b)), any: dwellingConds('Facility'), needs: needs([OCC.bcSmall], edKeys)}),
  R({id: 'NFPA 101 32.3.3.4.9.1', title: 'CO: new large residential board and care',
    scope: 'CO detectors per 9.12 in rooms with fuel-burning appliances or fireplaces (CO alarms are permitted inside resident units, 32.3.3.4.9.4), centrally in occupiable spaces served by the first supply air register of fuel-burning HVAC, on every occupiable level, and in occupiable spaces next to an attached garage (32.3.3.4.9.2).',
    when: (fa, b) => T.and(isOcc(OCC.bcLarge)(fa), isNew(b)), any: dwellingConds('Facility'), needs: needs([OCC.bcLarge], edKeys)}),
  // Florida statute: applies under both FFPC editions.
  R({id: 'F.S. 553.885(1)', title: 'CO: Florida statute, alarm near sleeping rooms',
    scope: 'An approved, operational CO alarm within 10 ft of each room used for sleeping, or where the Florida Building Code requires (FBC-Building Section 915). A hard-wired or battery-powered CO alarm, or a combination CO and smoke alarm, satisfies it.',
    when: (fa, b) => T.and(T.or(isNew(b), T.and(isExisting(b), T.is(b.ffpcAddition, true))), T.not(statExcluded(fa))),
    all: [c('Has rooms used for sleeping', sleeping), c('Fossil-fuel-burning heater or appliance, fireplace, or attached garage', fa => T.or(fuelAny(fa), attached(fa)))],
    exceptions: [{n: 'F.S. 553.885(1)', text: 'Applies to new buildings and additions built on or after July 1, 2008. Alterations and repairs of an existing building are not covered unless the work is an addition.', effect: 'review', t: null}],
    needs: needs(null, (fa, b) => !SLEEP_OCC.includes(occOf(fa)) && fa.ffpcSleeping !== true ? ['ffpcSleeping'] : [...([OCC.healthCare, OCC.detention].includes(occOf(fa)) ? ['ffpcStatFacility'] : []), ...(SLEEP_OCC.includes(occOf(fa)) ? [] : ['ffpcSleeping']),
      ...(UNIT_OCC.includes(occOf(fa)) ? ['ffpcFuelInUnits', 'ffpcFuelOutsideUnits'] : ['ffpcFuel']), ...garageKeys(fa).slice(0, 1)], b => ['ffpcExisting', ...(b && b.ffpcExisting === true ? ['ffpcAddition'] : [])])}),
  R({id: 'F.S. 553.885(1) institutions', title: 'CO: Florida statute, hospitals, inpatient hospice, nursing homes and state prisons',
    scope: 'A CO detector in or directly outside each room or area with a fossil-fuel-burning heater, engine or appliance, connected to the fire alarm system as a supervisory signal.',
    when: (fa, b) => T.and(T.or(isNew(b), T.and(isExisting(b), T.is(b.ffpcAddition, true))), statInstitution(fa)),
    any: [c('Fossil-fuel-burning heater, engine or appliance', fa => fa.ffpcFuel)],
    needs: needs([OCC.healthCare, OCC.detention], () => ['ffpcStatFacility', 'ffpcFuel'], b => ['ffpcExisting', ...(b && b.ffpcExisting === true ? ['ffpcAddition'] : [])])})
];

export const CO_NOT_EVALUATED = 'CO: NFPA 72 Chapter 17 design and placement details, FBC-Building Section 915 text, and NFPA 101 chapters with no CO section (existing assembly, existing ambulatory health care, existing board and care, business, mercantile, industrial, storage).';
