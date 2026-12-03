import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, parseScales, sheetSize, linesFromItems, toCsv, EXAMPLE_INPUT, ITEMS, MEASURE_RULES, CONFIRM_RULES, SPACING} from './core.mjs';
const ex = (o = {}) => ({...EXAMPLE_INPUT, ...o});
const rule = (r, k) => r.rules.find(x => x.key === k);
const conf = (r, k) => r.confirms.find(x => x.key === k);
const item = (r, k) => r.items.find(x => x.key === k);
const sheet = (o = {}) => ({...EXAMPLE_INPUT.sheet, ...o});
const lines = a => a.map(text => ({text, x: 0, y: 0}));
test('there are 12 site plan items, the 20 ft lane rule and the UFC measurement limits', () => {
  assert.equal(ITEMS.length, 12);
  const lim = Object.fromEntries(MEASURE_RULES.map(r => [r.k, r.limit]));
  assert.equal(lim.laneWidth, 20); assert.equal(lim.doorAccess, 33); assert.equal(lim.fdcSurface, 150); assert.equal(lim.hydrantFdc, 150); assert.equal(lim.hydrantExterior, 350); assert.equal(lim.lateralHydrants, 2);
  assert.deepEqual(SPACING, {warehouse: 300, storage: 300, famUnspr: 600, famSpr: 1000});
});
test('scale is read from printed text: engineering, architectural and ratio forms', () => {
  assert.equal(parseScales(lines(['SCALE: 1" = 40\'-0"'])).scales[0].feetPerInch, 40);
  assert.equal(parseScales(lines(['1 in = 50 ft'])).scales[0].feetPerInch, 50);
  assert.equal(parseScales(lines(['1/8" = 1\'-0"'])).scales[0].feetPerInch, 8);
  assert.ok(Math.abs(parseScales(lines(['3/32" = 1\'-0"'])).scales[0].feetPerInch - 32 / 3) < 1e-9);
  assert.equal(parseScales(lines(['SCALE 1:480'])).scales[0].feetPerInch, 40);
  assert.equal(parseScales(lines(['1” = 20’'])).scales[0].feetPerInch, 20);
  assert.equal(parseScales(lines(['Ratio 1:480 appears'])).scales.length, 0);
  assert.equal(parseScales(lines(['SCALE: 1" = 40\'', 'SCALE 1:480'])).scales.length, 1);
  assert.equal(parseScales(lines(['NOT TO SCALE'])).nts, true);
});
test('split text items rebuild into a line', () => {
  const L = linesFromItems([{str: 'SCALE: 1', x: 10, y: 100, w: 40, h: 8}, {str: '"', x: 50, y: 100, w: 3, h: 8}, {str: '= 40', x: 56, y: 100, w: 20, h: 8}, {str: "'", x: 76, y: 100, w: 2, h: 8}, {str: 'FDC', x: 10, y: 60, w: 20, h: 8}]);
  assert.equal(L.length, 2); assert.equal(parseScales(L).scales[0].feetPerInch, 40);
});
test('standard sheet sizes are recognized in either orientation', () => {
  assert.equal(sheetSize(2592, 1728).name, 'ARCH D'); assert.equal(sheetSize(1728, 2592).name, 'ARCH D'); assert.equal(sheetSize(2448, 1584).name, 'ANSI D');
  assert.equal(sheetSize(612, 792).name, 'Letter'); assert.equal(sheetSize(1000, 700).standard, false);
});
test('feet from clicked points use the printed scale', () => {
  const r = evaluate(ex({measurements: [{id: 'a', rule: 'laneWidth', pts: 36}, {id: 'b', rule: 'laneWidth', pts: 72}]}));
  assert.deepEqual(rule(r, 'laneWidth').measurements.map(m => m.value), [20, 40]); // 36 pt = 0.5 in = 20 ft at 1 in = 40 ft
  assert.equal(rule(r, 'laneWidth').status, 'PASS');
});
test('fire lane width: 20 ft passes, under 20 ft fails', () => {
  assert.equal(rule(evaluate(ex({measurements: [{id: 'a', rule: 'laneWidth', pts: 35}]})), 'laneWidth').status, 'FAIL');
  assert.equal(rule(evaluate(ex({measurements: [{id: 'a', rule: 'laneWidth', pts: 36}]})), 'laneWidth').status, 'PASS');
});
test('near the limit is flagged but not failed', () => {
  const r = rule(evaluate(ex({measurements: [{id: 'a', rule: 'laneWidth', pts: 37}]})), 'laneWidth'); assert.equal(r.status, 'PASS'); assert.ok(r.flags.some(f => /5 percent/.test(f)));
});
test('print size changes distances: a 50 percent print doubles them', () => {
  const r = evaluate(ex({sheet: sheet({printFactor: 0.5, calibration: {pts: 72, knownFeet: 80}}), measurements: [{id: 'a', rule: 'laneWidth', pts: 36}]}));
  assert.equal(rule(r, 'laneWidth').measurements[0].value, 40); assert.equal(r.sheet.calibration, 'CONFIRMED');
});
test('scale cross-check: within 2 percent confirms, otherwise mismatch', () => {
  assert.equal(evaluate(ex({sheet: sheet({calibration: {pts: 144, knownFeet: 81}})})).sheet.calibration, 'CONFIRMED');
  const bad = evaluate(ex({sheet: sheet({calibration: {pts: 144, knownFeet: 100}})}));
  assert.equal(bad.sheet.calibration, 'MISMATCH'); assert.ok(bad.crossChecks.some(x => x.level === 'error' && /cross-check disagrees/.test(x.text))); assert.equal(bad.readiness.ready, false);
  assert.equal(evaluate(ex({sheet: sheet({calibration: null})})).sheet.calibration, 'NOT_CHECKED');
});
test('a missing, ambiguous or not-to-scale sheet blocks measurement', () => {
  const none = evaluate(ex({sheet: sheet({scales: [], calibration: null}), measurements: [{id: 'a', rule: 'laneWidth', pts: 36}]}));
  assert.equal(none.sheet.scaleState, 'UNRESOLVED'); assert.equal(rule(none, 'laneWidth').status, 'UNRESOLVED');
  const two = evaluate(ex({sheet: sheet({scales: [{text: '1"=40\'', feetPerInch: 40}, {text: '1"=20\'', feetPerInch: 20}], calibration: null})}));
  assert.equal(two.sheet.feetPerInch, null); assert.ok(two.crossChecks.some(x => /2 different scales/.test(x.text)));
  assert.equal(evaluate(ex({sheet: sheet({scales: two.sheet.scalesFound ? [{text: 'a', feetPerInch: 40}, {text: 'b', feetPerInch: 20}] : [], scaleIndex: 1, calibration: null})})).sheet.feetPerInch, 20);
  assert.ok(evaluate(ex({sheet: sheet({nts: true})})).crossChecks.some(x => /not to scale/.test(x.text)));
  assert.equal(evaluate(ex({sheet: sheet({scales: [], manualFeetPerInch: 30, calibration: null})})).sheet.feetPerInch, 30);
});
test('a page that is not a standard size is an error; a half size sheet is warned about', () => {
  assert.ok(evaluate(ex({sheet: sheet({widthPt: 1000, heightPt: 700})})).crossChecks.some(x => x.level === 'error' && /not a standard sheet size/.test(x.text)));
  assert.ok(evaluate(ex({sheet: sheet({widthPt: 1224, heightPt: 792})})).crossChecks.some(x => /half-size/.test(x.text)));
});
test('rules switch on from facility facts and unknown is never no', () => {
  assert.equal(rule(evaluate(ex({grossSqft: 3000, stories: 1})), 'doorAccess').status, 'NA');
  assert.equal(rule(evaluate(ex({grossSqft: 6000, stories: 1})), 'doorAccess').status, 'INCOMPLETE');
  assert.equal(rule(evaluate(ex({grossSqft: null, stories: 1})), 'doorAccess').status, 'UNRESOLVED');
  assert.equal(rule(evaluate(ex({grossSqft: 3000, stories: 3})), 'doorAccess').status, 'INCOMPLETE');
  assert.equal(rule(evaluate(ex({fdc: false})), 'hydrantFdc').status, 'NA'); assert.equal(rule(evaluate(ex({fdc: null})), 'hydrantFdc').status, 'UNRESOLVED');
  assert.equal(conf(evaluate(ex({stories: 3, facilityKind: 'other'})), 'aerial').status, 'NA'); assert.equal(conf(evaluate(ex({stories: 4})), 'aerial').status, 'INCOMPLETE');
  assert.equal(conf(evaluate(ex({stories: 2, facilityKind: 'warehouse', isNew: true})), 'aerial').status, 'INCOMPLETE'); assert.equal(conf(evaluate(ex({stories: 2, facilityKind: 'warehouse', isNew: null})), 'aerial').status, 'UNRESOLVED');
  assert.equal(conf(evaluate(ex({freezing: true})), 'backflowFreeze').status, 'INCOMPLETE'); assert.equal(conf(evaluate(ex({hazmat: null})), 'spillNfpa400').status, 'UNRESOLVED');
});
test('hydrant distances: 150 ft FDC rules and 350 ft coverage', () => {
  const m = (rule_, pts) => ({id: rule_ + pts, rule: rule_, pts});
  const r = evaluate(ex({measurements: [m('hydrantFdc', 3 * 72 * 1), m('hydrantExterior', 8.75 * 72), m('fdcSurface', 3.75 * 72)]})); // 3 in = 120 ft; 8.75 in = 350 ft; 3.75 in = 150 ft
  assert.equal(rule(r, 'hydrantFdc').status, 'PASS'); assert.equal(rule(r, 'hydrantExterior').status, 'PASS'); assert.equal(rule(r, 'fdcSurface').status, 'PASS');
  assert.equal(rule(evaluate(ex({measurements: [m('hydrantExterior', 8.8 * 72)]})), 'hydrantExterior').status, 'FAIL');
  assert.equal(rule(evaluate(ex({measurements: [m('doorAccess', 33 / 40 * 72), m('doorAccess', 34 / 40 * 72)]})), 'doorAccess').status, 'FAIL');
});
test('hydrant spacing limit follows the facility type', () => {
  const m = pts => ({id: 'a', rule: 'hydrantSpacing', pts});
  const ft = f => f / 40 * 72;
  assert.equal(rule(evaluate(ex({facilityKind: 'warehouse', measurements: [m(ft(300))]})), 'hydrantSpacing').status, 'PASS');
  assert.equal(rule(evaluate(ex({facilityKind: 'warehouse', measurements: [m(ft(310))]})), 'hydrantSpacing').status, 'FAIL');
  assert.equal(rule(evaluate(ex({facilityKind: 'famUnspr', measurements: [m(ft(600))]})), 'hydrantSpacing').status, 'PASS');
  assert.equal(rule(evaluate(ex({facilityKind: 'famSpr', measurements: [m(ft(1000))]})), 'hydrantSpacing').status, 'PASS');
  assert.equal(rule(evaluate(ex({facilityKind: 'famSpr', measurements: [m(ft(1010))]})), 'hydrantSpacing').status, 'FAIL');
  assert.equal(rule(evaluate(ex({facilityKind: 'other'})), 'hydrantSpacing').status, 'NA');
});
test('no more than two hydrants per service lateral', () => {
  assert.equal(rule(evaluate(ex({measurements: [{id: 'a', rule: 'lateralHydrants', count: 2}]})), 'lateralHydrants').status, 'PASS');
  assert.equal(rule(evaluate(ex({measurements: [{id: 'a', rule: 'lateralHydrants', count: 3}]})), 'lateralHydrants').status, 'FAIL');
  assert.equal(rule(evaluate(ex({sheet: sheet({scales: []}), measurements: [{id: 'a', rule: 'lateralHydrants', count: 3}]})), 'lateralHydrants').status, 'FAIL');
});
test('N/A on a rule or item needs a reason', () => {
  assert.equal(rule(evaluate(ex({rules: {laneWidth: {na: true}}})), 'laneWidth').status, 'INCOMPLETE');
  assert.equal(rule(evaluate(ex({rules: {laneWidth: {na: true, naReason: 'Existing lane unchanged'}}})), 'laneWidth').status, 'NA');
  assert.equal(item(evaluate(ex({items: {frontage: {na: true}}})), 'frontage').status, 'INCOMPLETE'); assert.equal(item(evaluate(ex({items: {frontage: {na: true, naReason: 'No frontage increase taken'}}})), 'frontage').status, 'NA');
});
test('a label hit is a suggestion, never proof; the reviewer confirms', () => {
  const r = evaluate(ex()); assert.equal(item(r, 'fdc').status, 'INCOMPLETE'); assert.equal(item(r, 'fdc').hits, 1); assert.match(item(r, 'fdc').flags[0], /confirm it is the item/);
  assert.equal(item(r, 'hydrants').status, 'COMPLETE'); assert.equal(item(evaluate(ex({items: {hydrants: {shown: false}}})), 'hydrants').flags[0], 'Not shown on the sheet.');
});
test('items switch off from project facts', () => {
  assert.equal(item(evaluate(ex({fdc: false})), 'fdc').status, 'NA'); assert.equal(item(evaluate(ex({pump: false})), 'pumpRoom').status, 'NA'); assert.equal(item(evaluate(ex({tank: null})), 'tanks').status, 'UNRESOLVED');
  assert.equal(item(evaluate(ex({hazmat: true})), 'spill').status, 'INCOMPLETE');
});
test('non-water utility words on the sheet are flagged', () => {
  assert.ok(evaluate(ex({labels: {otherUtilities: [{word: 'storm'}, {word: 'sanitary'}]}})).crossChecks.some(x => x.level === 'warn' && /storm, sanitary/.test(x.text)));
  assert.ok(!evaluate(ex()).crossChecks.some(x => /non-water/.test(x.text)));
});
test('a clean, fully reviewed sheet is ready; any open item blocks', () => {
  const items = {}; for (const it of ITEMS) items[it.k] = {shown: true};
  const confirms = {}; for (const c of CONFIRM_RULES) confirms[c.k] = true;
  const ft = f => f / 40 * 72, ms = [['laneWidth', ft(24)], ['doorAccess', ft(20)], ['fdcSurface', ft(100)], ['hydrantFdc', ft(100)], ['hydrantExterior', ft(200)]].map(([rule_, pts], n) => ({id: 'm' + n, rule: rule_, pts})).concat([{id: 'c', rule: 'lateralHydrants', count: 1}]);
  const r = evaluate(ex({items, confirms, measurements: ms, facilityKind: 'other'})); assert.deepEqual(r.readiness.blockers, []); assert.equal(r.readiness.ready, true);
  assert.equal(evaluate(ex({items: {...items, backflow: {shown: null}}, confirms, measurements: ms})).readiness.ready, false);
  assert.equal(evaluate(ex({items, confirms, measurements: ms, sheet: sheet({calibration: null})})).readiness.ready, false);
});
test('bad numbers and a bad print size are errors', () => {
  assert.ok(evaluate({grossSqft: -5}).errors.length); assert.ok(evaluate(ex({sheet: sheet({printFactor: 0})})).errors.length); assert.ok(evaluate(ex({sheet: sheet({printFactor: 9})})).errors.length);
});
test('CSV has a row per item and rule, quoted safely', () => {
  const r = evaluate(ex({items: {frontage: {note: 'a, "b"'}}})); const rows = toCsv(r).split('\n');
  assert.equal(rows.length, 1 + r.items.length + r.rules.length + r.confirms.length); assert.ok(rows.some(x => x.includes('a, ""b""')));
});
test('not evaluated list is always present and names turnarounds', () => { const r = evaluate({}); assert.ok(r.notEvaluated.length >= 5); assert.ok(r.notEvaluated.some(n => /turnarounds/.test(n))); });
import {findLabels, hasWord} from './core.mjs';
test('label search uses whole words and keeps positions', () => {
  const L = findLabels([{text: 'FH-1 NEW HYDRANT', x: 5, y: 9, w: 40, h: 6}, {text: 'PRIVATE DRIVE', x: 0, y: 0, w: 1, h: 1}, {text: 'FDC', x: 1, y: 2, w: 3, h: 4}, {text: 'EXISTING STORM DRAIN', x: 0, y: 0, w: 1, h: 1}, {text: 'ELECTRICAL DUCTBANK', x: 0, y: 0, w: 1, h: 1}, {text: 'FIRE PUMP HOUSE', x: 0, y: 0, w: 1, h: 1}]);
  assert.equal(L.hydrants.length, 1); assert.deepEqual([L.hydrants[0].x, L.hydrants[0].y], [5, 9]); assert.equal(L.fdc.length, 1); assert.equal(L.pumpRoom.length, 1);
  assert.deepEqual(L.otherUtilities.map(o => o.word).sort(), ['ductbank', 'electrical', 'storm']);
  assert.equal(hasWord('PRIVATE', 'piv'), false); assert.equal(hasWord('NEW PIV AT MAIN', 'piv'), true); assert.equal(hasWord('FH-12', 'fh-'), true); assert.equal(hasWord('SEPTIC TANKLESS', 'tank'), false);
});
