// Florida Fire Prevention Code layer for the Trigger Finder.
// The IBC edition picks the FFPC edition, as Florida pairs them: 2021 IBC = FBC 8th = FFPC 8th Edition (NFPA 1 and NFPA 101, 2021);
// 2024 IBC = FBC 9th = FFPC 9th Edition (NFPA 1 and NFPA 101, 2024), effective 12/31/2026 for buildings whose permit is issued on or after it (F.S. 633.208(4)).
// Sources: the Florida amendment files in code-library/florida (8th and 9th Edition, NFPA 1 and NFPA 101), read page by page; NFPA 1 and NFPA 101
// 2021 and 2024 base text read on NFPA LiNK on 12/26/2026 (13.3.2.4, 13.3.2.5, 12.3.5.1, 13.3.5.1, 15.3.4.3.1.2, 42.8.3.5); NFPA 88A-2023 1.1, 1.1.1,
// 1.1.2 and 6.4.1 read on NFPA LiNK on 12/28/2026.
// "text" fields are short paraphrases, not code text. Same three-valued logic as rules.mjs.
import {T} from './rules.mjs';

export const FFPC_EDITION = {'2021': 'FFPC 8th Edition (NFPA 1 and NFPA 101, 2021)', '2024': 'FFPC 9th Edition (NFPA 1 and NFPA 101, 2024)'};
export const FFPC_NOTE = 'The FFPC applies the new edition to buildings whose building permit is issued on or after its effective date (F.S. 633.208(4)); many fire departments use the permit application date to match the Florida Building Code.';

const A = ['A-1', 'A-2', 'A-3', 'A-4', 'A-5'];
export const FFPC_FIELDS = {
  ffpcExisting: {scope: 'b', florida: true, drives: true, label: 'Existing building (FFPC existing-occupancy chapters apply)', type: 'bool', help: 'No for new construction. Yes for work in an existing building.'},
  ffpcOneTwoFamily: {scope: 'b', florida: true, label: 'Building is a one- or two-family dwelling', type: 'bool'},
  ffpcLocalOrdinance: {scope: 'b', florida: true, since: '2024', label: 'The local government has adopted an ordinance requiring sprinklers in one- and two-family dwellings', type: 'bool'},
  ffpcDetachedOpenParking: {scope: 'b', florida: true, until: '2021', label: 'Building is a stand-alone open parking structure detached from other occupancies', type: 'bool'},
  ffpcFacuReplaced: {scope: 'b', florida: true, since: '2024', label: 'The fire alarm control unit is being replaced', type: 'bool'},
  ffpcAssemblyUse: {scope: 'fa', florida: true, label: 'Assembly use (FFPC)', type: 'select', options: ['dance hall, discotheque or nightclub', 'bar or restaurant', 'festival seating', 'other assembly use']},
  ffpcPrivateResGarage: {scope: 'fa', florida: true, since: '2024', label: 'Private garage of 1,000 sq ft or less serving a residential building', type: 'bool'},
  ffpcCarport: {scope: 'fa', florida: true, since: '2024', label: 'Free-standing one-story covered structure open on at least two sides (carport)', type: 'bool'}
};

const c = (label, t) => ({label, t});
const ex = (n, text, t) => ({n, text, effect: 'exempt', t});
const isNew = b => T.not(b.ffpcExisting);
const parking = fa => T.or(T.is(fa.parkingType, 'enclosed'), T.is(fa.parkingType, 'open'));
const parkingExempt = [
  ex('42.8.3.5.3(1)', 'Private garages of 1,000 sq ft or less serving residential buildings. NFPA 88A-2023 1.1.1 also leaves these garages out of its scope, so 88A 6.4.1 does not reach them.', fa => T.is(fa.ffpcPrivateResGarage, true)),
  ex('42.8.3.5.3(2)', 'Free-standing one-story covered structures open on at least two sides (carports). NFPA 88A-2023 1.1.2 also leaves these structures out of its scope, so 88A 6.4.1 does not reach them.', fa => T.is(fa.ffpcCarport, true))
];
const listedNew = ['dance hall, discotheque or nightclub', 'bar or restaurant', 'festival seating'];
const listedExisting = ['dance hall, discotheque or nightclub', 'festival seating'];
const inList = (v, list) => v == null ? null : list.includes(v);

export const FFPC_RULES = [
  {kind: 'sprinkler', id: 'NFPA 1 13.3.2.4', title: 'FFPC: new buildings three or more stories above grade', groups: null, building: true,
    scope: 'Throughout the building (NFPA 13).',
    when: (_, b) => isNew(b),
    any: [c('New building three or more stories above grade', (_, b) => T.ge(b.storiesAboveGradePlane, 3))],
    exceptions: [
      {n: 'NFPA 1-2021 13.3.2.5', until: '2021', text: 'Stand-alone open parking structures detached from other occupancies (8th Edition only; removed in NFPA 1-2024).', effect: 'exempt', t: (_, b) => T.is(b.ffpcDetachedOpenParking, true)},
      {n: 'FL 13.3.2.4.1', since: '2024', text: 'One- and two-family dwellings, unless the local government has adopted a sprinkler ordinance for them (F.S. 633.208).', effect: 'exempt', t: (_, b) => T.and(T.is(b.ffpcOneTwoFamily, true), T.is(b.ffpcLocalOrdinance, false))},
      {n: 'One- and two-family dwellings', until: '2021', text: 'The 8th Edition has no Florida 13.3.2.4.1. How 13.3.2.4 applies to a one- or two-family dwelling rests with the AHJ and F.S. 633.208.', effect: 'review', t: null}
    ],
    needs: ['storiesAboveGradePlane_b', 'ffpcExisting', 'ffpcOneTwoFamily', 'ffpcLocalOrdinance', 'ffpcDetachedOpenParking']},
  {kind: 'sprinkler', id: 'NFPA 101 42.8.3.5.1', since: '2024', title: 'FFPC: new parking structures', groups: ['S-2'],
    scope: 'Throughout the parking structure, of any size, open or enclosed (no area threshold, unlike IBC 903.2.10). NFPA 1 29.1.2 also sends new parking garages to NFPA 88A, and 88A-2023 6.4.1 requires sprinklers in all parking structures within its scope (NFPA 13 or 13R).',
    when: (fa, b) => T.and(isNew(b), parking(fa)),
    any: [c('New parking structure', fa => parking(fa))],
    exceptions: parkingExempt,
    needs: ['parkingType', 'ffpcExisting', 'ffpcPrivateResGarage', 'ffpcCarport']},
  {kind: 'standpipe', id: 'NFPA 101 42.8.3.5.2', since: '2024', title: 'FFPC: Class I standpipes in new parking structures (Florida)', groups: ['S-2'],
    scope: 'Class I standpipe system throughout the parking structure (Section 9.10), regardless of height.',
    when: (fa, b) => T.and(isNew(b), parking(fa)),
    any: [c('New parking structure', fa => parking(fa))],
    exceptions: parkingExempt,
    needs: ['parkingType', 'ffpcExisting', 'ffpcPrivateResGarage', 'ffpcCarport']},
  {kind: 'sprinkler', id: 'NFPA 101 12.3.5.1', title: 'FFPC: new assembly, Florida threshold', groups: A,
    scope: 'Throughout the building, with an electrically supervised system' + ' (2024 wording; cites 9.7.1.1(1) and 9.7.2).',
    when: (fa, b) => isNew(b),
    all: [c('Dance hall, discotheque, nightclub, bar, restaurant or festival seating', fa => inList(fa.ffpcAssemblyUse, listedNew)), c('Occupant load exceeds 100', fa => T.gt(fa.occupantLoad, 100))],
    needs: ['ffpcExisting', 'ffpcAssemblyUse', 'occupantLoad']},
  {kind: 'sprinkler', id: 'NFPA 101 13.3.5.1', title: 'FFPC: existing assembly, Florida threshold', groups: A,
    scope: 'Throughout the building, with a supervised system. Bars and restaurants are not in the existing list.',
    when: (fa, b) => T.is(b.ffpcExisting, true),
    all: [c('Dance hall, discotheque, nightclub or festival seating', fa => inList(fa.ffpcAssemblyUse, listedExisting)), c('Occupant load exceeds 300', fa => T.gt(fa.occupantLoad, 300))],
    needs: ['ffpcExisting', 'ffpcAssemblyUse', 'occupantLoad']},
  {kind: 'alarm', id: 'NFPA 101 15.3.4.3.1.2', since: '2024', title: 'FFPC: existing educational, voice alarm on panel replacement', groups: ['E'],
    scope: 'Emergency voice/alarm communication system per 9.6.3 when the fire alarm control unit is replaced.',
    when: (_, b) => T.is(b.ffpcExisting, true),
    all: [c('Occupant load exceeds 100', fa => T.gt(fa.occupantLoad, 100)), c('Fire alarm control unit is being replaced', (_, b) => T.is(b.ffpcFacuReplaced, true))],
    needs: ['ffpcExisting', 'occupantLoad', 'ffpcFacuReplaced']}
];
