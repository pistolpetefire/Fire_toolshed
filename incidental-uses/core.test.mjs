import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, EXAMPLE_INPUT} from './core.mjs';
const P = (r, id) => r.provisions.find(p => p.id === id);
const ex = (o = {}) => ({...EXAMPLE_INPUT, ...o});
const opts = r => P(r, 'inc-509-4').exceptions.map(e => e.text + '|' + e.state);
test('no edition or no use: nothing evaluated', () => { assert.equal(evaluate({}).provisions.length, 0); assert.equal(evaluate({edition: '2024'}).provisions.length, 0); });
test('bad edition, use or numbers are errors', () => { assert.ok(evaluate({edition: '2018'}).errors.length); assert.ok(evaluate(ex({use: 'x'})).errors.length); assert.ok(evaluate(ex({roomAreaSqft: -1})).errors.length); });
test('laundry: threshold is over 100 sq ft; blank is unknown', () => {
  assert.equal(P(evaluate(ex({roomAreaSqft: 100})), 'inc-509-1').status, 'DOES_NOT_APPLY');
  assert.equal(P(evaluate(ex({roomAreaSqft: 101})), 'inc-509-1').status, 'APPLIES');
  assert.equal(P(evaluate(ex({roomAreaSqft: null})), 'inc-509-1').status, 'UNRESOLVED');
});
test('dwelling unit exception', () => assert.equal(P(evaluate(ex({dwellingUnit: true})), 'inc-509-1').status, 'DOES_NOT_APPLY'));
test('1 hour or sprinkler: sprinklered room meets it, bare room does not', () => {
  assert.ok(P(evaluate(ex({roomSprinklered: true, hoursProvided: 0})), 'inc-509-4').exceptions.some(e => e.state === 'MET'));
  const r = evaluate(ex({roomSprinklered: false, hoursProvided: 0})); assert.ok(P(r, 'inc-509-4').finding);
  assert.ok(opts(evaluate(ex({roomSprinklered: false, hoursProvided: 1}))).some(t => t.includes('1 hour') && t.endsWith('MET')));
});
test('area limit: 10 percent of the story', () => {
  assert.equal(P(evaluate(ex({roomAreaSqft: 500, storyAreaSqft: 5000})), 'inc-509-3').finding, undefined);
  assert.ok(P(evaluate(ex({roomAreaSqft: 501, storyAreaSqft: 5000})), 'inc-509-3').finding.includes('Over'));
  assert.equal(P(evaluate(ex({storyAreaSqft: null})), 'inc-509-3').status, 'UNRESOLVED');
});
test('2024 vs 2021: Group I-2 laundry needs 1 hour AND sprinkler in 2024, 1 hour only in 2021', () => {
  const b = {use: 'laundryI2', occupancy: 'I-2', roomAreaSqft: 150, storyAreaSqft: 5000, hoursProvided: 1, roomSprinklered: false};
  assert.ok(P(evaluate({...b, edition: '2024'}), 'inc-509-4').finding);
  assert.equal(P(evaluate({...b, edition: '2021'}), 'inc-509-4').finding, undefined);
});
test('waste room in I-2: threshold 8.67 cu ft in 2024, 10 in 2021', () => {
  const b = {use: 'wasteAmbI2', occupancy: 'I-2', wasteCuFt: 9, roomAreaSqft: 80, storyAreaSqft: 5000};
  assert.equal(P(evaluate({...b, edition: '2024'}), 'inc-509-1').status, 'APPLIES');
  assert.equal(P(evaluate({...b, edition: '2021'}), 'inc-509-1').status, 'DOES_NOT_APPLY');
});
test('storage room in I-2 or ambulatory care: over 50 sq ft in 2024, over 100 in 2021', () => {
  const b = {use: 'storeAmbI2', occupancy: 'I-2', roomAreaSqft: 75, storyAreaSqft: 5000};
  assert.equal(P(evaluate({...b, edition: '2024'}), 'inc-509-1').status, 'APPLIES');
  assert.equal(P(evaluate({...b, edition: '2021'}), 'inc-509-1').status, 'DOES_NOT_APPLY');
});
test('boiler needs both over 15 psi and over 10 hp', () => {
  const b = {edition: '2024', use: 'boiler'};
  assert.equal(P(evaluate({...b, boilerPsi: 20, boilerHp: 10}), 'inc-509-1').status, 'DOES_NOT_APPLY');
  assert.equal(P(evaluate({...b, boilerPsi: 20, boilerHp: 11}), 'inc-509-1').status, 'APPLIES');
  assert.equal(P(evaluate({...b, boilerPsi: 20}), 'inc-509-1').status, 'UNRESOLVED');
});
test('furnace over 400,000 Btu/h', () => { assert.equal(P(evaluate({edition: '2021', use: 'furnace', furnaceBtuh: 400001}), 'inc-509-1').status, 'APPLIES'); assert.equal(P(evaluate({edition: '2021', use: 'furnace', furnaceBtuh: 400000}), 'inc-509-1').status, 'DOES_NOT_APPLY'); });
test('hydrogen room: 1 hour in B, 2 hours in R, no sprinkler alternative; occupancy blank is open', () => {
  const b = {edition: '2024', use: 'hydrogen', notGroupH: true, hoursProvided: 1};
  assert.ok(opts(evaluate({...b, occupancy: 'B'}))[0].endsWith('MET'));
  assert.ok(opts(evaluate({...b, occupancy: 'R'}))[0].endsWith('NOT_MET'));
  assert.equal(P(evaluate(b), 'inc-509-4').status, 'UNRESOLVED');
});
test('incinerator needs 2 hours and sprinklers; paint shop in Group F is not listed', () => {
  assert.ok(P(evaluate({edition: '2024', use: 'incinerator', hoursProvided: 2, roomSprinklered: false}), 'inc-509-4').finding);
  assert.equal(P(evaluate({edition: '2024', use: 'paint', notGroupH: true, occupancy: 'F'}), 'inc-509-1').status, 'DOES_NOT_APPLY');
});
test('paint shop: 2 hours, or 1 hour and sprinklers', () => {
  const b = {edition: '2024', use: 'paint', notGroupH: true, occupancy: 'B'};
  assert.ok(P(evaluate({...b, hoursProvided: 1, roomSprinklered: true}), 'inc-509-4').exceptions.some(e => e.state === 'MET'));
  assert.ok(P(evaluate({...b, hoursProvided: 1, roomSprinklered: false}), 'inc-509-4').finding);
});
test('sprinkler-only option brings the smoke-resisting enclosure rule', () => assert.equal(P(evaluate(ex()), 'inc-509-4-2').status, 'APPLIES'));
test('electrical installations are sent to NFPA 70, never decided', () => assert.equal(P(evaluate({edition: '2024', use: 'electrical'}), 'inc-509-1').status, 'UNRESOLVED'));
import {evaluateRooms, matchUse} from './core.mjs';
test('room names match Table 509.1 rows without retyping', () => {
  assert.equal(matchUse('Boiler Room'), 'boiler'); assert.equal(matchUse('LAUNDRY'), 'laundry'); assert.equal(matchUse('Conference'), null); assert.equal(matchUse(''), null);
});
test('room list: one result per room, unmatched names need facts, never not-incidental', () => {
  const o = evaluateRooms({edition: '2024', occupancy: 'B', ambulatory: false, storyAreaSqft: 10000, roomSprinklered: false}, [
    {name: '1', use: 'Refrigerant machinery room', roomAreaSqft: 200}, {name: '2', use: 'Laundry', roomAreaSqft: 80}, {name: '3', use: 'Conference'}, {name: '4', use: 'Incinerator', hoursProvided: 2}]);
  assert.equal(o.rooms.length, 4);
  assert.deepEqual(o.rooms.map(r => r.status), ['APPLIES', 'DOES_NOT_APPLY', 'UNRESOLVED', 'APPLIES']);
  assert.equal(o.rooms[0].rated, 'OPTIONAL'); assert.equal(o.rooms[3].rated, 'REQUIRED'); assert.equal(o.rooms[3].sprinkler, 'REQUIRED');
  assert.equal(o.totals.unresolved, 1); assert.equal(o.totals.none, 1);
});
test('room list: I-2 laundry uses the stricter I-2 row; waste room row follows occupancy', () => {
  const o = evaluateRooms({edition: '2024', occupancy: 'I-2', ambulatory: false}, [{use: 'Laundry', roomAreaSqft: 150}, {use: 'Soiled linen', wasteCuFt: 12}]);
  assert.equal(o.rooms[0].sprinkler, 'REQUIRED'); assert.equal(o.rooms[1].sprinkler, 'REQUIRED');
  const b = evaluateRooms({edition: '2024', occupancy: 'B', ambulatory: false}, [{use: 'Trash room', roomAreaSqft: 150}]);
  assert.equal(b.rooms[0].rated, 'OPTIONAL');
});
test('room list needs an edition', () => assert.ok(evaluateRooms({}, [{use: 'boiler'}]).errors.length));
import {parseRoomSchedule} from './core.mjs';
test('Revit room schedule export parses: separate number and name, "SF" areas, title line, tabs, quotes', () => {
  const csv = 'Room Schedule\nNumber,Name,Area,Department\n101,"Boiler Room",300 SF,Mechanical\n102,Laundry,"1,150 SF",\n';
  const r = parseRoomSchedule(csv);
  assert.equal(r.length, 2); assert.equal(r[0].name, '101 Boiler Room'); assert.equal(r[0].use, 'Boiler Room'); assert.equal(r[1].roomAreaSqft, 1150); assert.equal(r[1].use, 'Laundry');
  assert.equal(parseRoomSchedule('Number\tName\tArea\n1\tTrash room\t90 SF').length, 1);
  assert.deepEqual(parseRoomSchedule('nothing useful'), []);
});
test('room schedule keeps occupancy and level columns', () => {
  const r = parseRoomSchedule('Number,Name,Area,Occupancy,Level\n1,Lobby,200 SF,A-3,L1\n');
  assert.equal(r[0].occupancy, 'A-3'); assert.equal(r[0].level, 'L1');
});
