import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {draftRoomNotes, editionOf, sprinklerOf, isUntouched} from './hmis-draft.mjs';
import {fresh, material} from './core.mjs';
import {newRoom} from './hmis.mjs';
const engine = createRequire(import.meta.url)('../maq-control-area/assets/maq-engine.js');
function model(over = {}) {
  const m = fresh(); m.project.edition = '2024 IBC'; m.project.sprinkler = 'Yes'; m.project.name = 'Lab';
  const room = newRoom('r1'); room.number = '101'; room.name = 'Solvent store'; room.controlArea = 'CA-1'; m.hmis = {rooms: [room], changes: []};
  const x = material('m1'); Object.assign(x, {name: 'Acetone', roomId: 'r1', physicalState: 'liquid', storage: 300, closedUse: 0, openUse: 0, unit: 'gal', process: 'Storage', location: 'Room 101', sdsIds: ['S1'], hazards: [{type: 'Flammable liquid', classification: 'Class IB'}], ...over});
  m.materials = [x]; return {m, room};
}
test('edition and sprinkler parsing never guess', () => {
  assert.equal(editionOf({edition: '2024 IBC'}), '2024'); assert.equal(editionOf({edition: 'IBC'}), null);
  assert.equal(sprinklerOf({sprinkler: 'Yes, throughout'}), true); assert.equal(sprinklerOf({sprinkler: ''}), null);
});
test('over the MAQ: Group H, Section 415 provisions cited, unresolved items keep the placeholder', () => {
  const {m, room} = model(); const d = draftRoomNotes(engine, m, room);
  assert.deepEqual(d.groupH, ['H-3']); assert.ok(d.notes.includes('IBC 415.4')); assert.ok(d.notes.startsWith('DRAFT from code rules'));
  assert.ok(d.notes.includes('UNRESOLVED')); assert.ok(d.notes.includes('[Complete')); assert.ok(d.notes.includes('Acetone'));
});
test('within MAQ: no Group H; Section 415 sprinkler rule not cited', () => {
  const {m, room} = model({storage: 5}); const d = draftRoomNotes(engine, m, room);
  assert.deepEqual(d.groupH, []); assert.ok(!d.notes.includes('IBC 415.4:'));
});
test('edition not stated: nothing is evaluated and the room says so', () => {
  const {m, room} = model(); m.project.edition = ''; const d = draftRoomNotes(engine, m, room);
  assert.ok(d.unresolved.some(u => u.includes('edition'))); assert.deepEqual(d.provisions, []);
});
test('sprinklers not stated: conservative assumption is recorded', () => {
  const {m, room} = model(); m.project.sprinkler = ''; assert.ok(draftRoomNotes(engine, m, room).unresolved.some(u => u.includes('assumed not sprinklered')));
});
test('empty room is not drafted; untouched template detection', () => {
  const {m, room} = model(); m.materials[0].roomId = ''; assert.ok(draftRoomNotes(engine, m, room).unresolved[0].includes('No inventory'));
  assert.equal(isUntouched(room.notes), true); assert.equal(isUntouched('typed notes'), false);
});
test('IFC Section 5004 cited for 2024; 2021 says not loaded and cites nothing', () => {
  const a = model(), d = draftRoomNotes(engine, a.m, a.room);
  assert.ok(d.notes.includes('IFC 5004.2.1')); assert.ok(d.notes.includes('IFC 5004.3'));
  const b = model(); b.m.project.edition = '2021 IBC'; const e = draftRoomNotes(engine, b.m, b.room);
  assert.ok(e.notes.includes('2021 IFC is not loaded')); assert.ok(!e.notes.includes('IFC 5004.2.1'));
});
