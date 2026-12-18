import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  spillControl, containmentThreshold, sprinklerWater, rainfallWater, containmentVolume, assessArea, vesselsFromInventory,
  LIQUID_VESSEL_GAL, LIQUID_AGGREGATE_GAL, SOLID_VESSEL_LB, SOLID_AGGREGATE_LB,
} from './containment.mjs';

// The thresholds are the ones printed in IFC 5004.2.1 and 5004.2.2: 55 gallons per liquid vessel, 1,000 gallons of liquid
// in aggregate, 550 pounds per solid vessel, 10,000 pounds of solid in aggregate.
test('the code thresholds are the printed ones', () => {
  assert.equal(LIQUID_VESSEL_GAL, 55);
  assert.equal(LIQUID_AGGREGATE_GAL, 1000);
  assert.equal(SOLID_VESSEL_LB, 550);
  assert.equal(SOLID_AGGREGATE_LB, 10000);
});

test('spill control turns on above a vessel of 55 gallons, and at 55 it does not', () => {
  assert.equal(spillControl({largestVesselGal: 55, aggregateGal: 1000}).required, false);
  const r = spillControl({largestVesselGal: 275, aggregateGal: 550});
  assert.equal(r.required, true);
  assert.equal(r.capacityGal, 275);
  assert.match(r.basis, /275 gallons, over the 55 gallon vessel size/);
});

test('spill control turns on above 1,000 gallons in total even with small vessels', () => {
  const r = spillControl({largestVesselGal: 5, aggregateGal: 1200});
  assert.equal(r.required, true);
  assert.equal(r.capacityGal, 5); // the floor contains the largest vessel, not the aggregate
  assert.match(r.basis, /1200 gallons in total, over the 1000 gallon aggregate/);
});

test('a missing vessel size is unresolved, never a no', () => {
  const r = spillControl({aggregateGal: 100});
  assert.equal(r.required, null);
  assert.equal(r.capacityGal, null);
  assert.equal(r.unresolved.length, 1);
});

test('the secondary containment thresholds separate liquids from solids', () => {
  assert.deepEqual(
    (({liquids, solids, reached}) => ({liquids, solids, reached}))(containmentThreshold({largestVesselGal: 55, aggregateGal: 1000, largestVesselLb: 550, aggregateLb: 10000})),
    {liquids: false, solids: false, reached: false});
  const solid = containmentThreshold({largestVesselGal: 5, aggregateGal: 10, largestVesselLb: 2000, aggregateLb: 4000});
  assert.equal(solid.solids, true);
  assert.equal(solid.liquids, false);
  const agg = containmentThreshold({largestVesselLb: 100, aggregateLb: 12000});
  assert.equal(agg.solids, true);
});

// Hand calc: 3,000 sq ft at 0.30 gpm/sq ft is 900 gpm; 900 x 20 minutes is 18,000 gallons.
test('fire protection water is density x area x 20 minutes', () => {
  const r = sprinklerWater({roomAreaSqft: 3000, densityGpmSqft: 0.3});
  assert.equal(r.flowGpm, 900);
  assert.equal(r.volumeGal, 18000);
  assert.equal(r.areaSqft, 3000);
});

// Hand calc: the smaller area governs. 1,500 sq ft at 0.30 is 450 gpm; 450 x 20 is 9,000 gallons.
test('the smaller of the design area and the room area governs', () => {
  assert.equal(sprinklerWater({designAreaSqft: 3000, roomAreaSqft: 1500, densityGpmSqft: 0.3}).volumeGal, 9000);
  assert.equal(sprinklerWater({designAreaSqft: 1500, roomAreaSqft: 3000, densityGpmSqft: 0.3}).volumeGal, 9000);
});

// Hand calc with the designer's allowance: 900 gpm plus 20% is 1,080 gpm; 1,080 x 20 is 21,600 gallons.
test('a design allowance is applied to the flow and named in the basis', () => {
  const r = sprinklerWater({roomAreaSqft: 3000, densityGpmSqft: 0.3, safetyFactor: 0.2});
  assert.equal(r.flowGpm, 1080);
  assert.equal(r.volumeGal, 21600);
  assert.match(r.basis, /plus a 20% design allowance/);
});

test('fire protection water without a density is unresolved, not zero', () => {
  const r = sprinklerWater({roomAreaSqft: 3000});
  assert.equal(r.volumeGal, null);
  assert.equal(r.unresolved.length, 1);
});

// Hand calc: 6 inches over 1,000 sq ft is 500 cubic feet; 500 x 7.48052 is 3,740.26 gallons, so 3,741 whole gallons.
test('rainfall is depth over the containment area', () => {
  const r = rainfallWater({containmentAreaSqft: 1000, rainfallInches: 6});
  assert.equal(r.volumeGal, 3741);
  assert.match(r.basis, /6 inches of rain over 1000 sq ft/);
});

// Hand calc: 550 gallon vessel + 18,000 gallons of fire water = 18,550 gallons.
test('an indoor containment holds the largest vessel plus the fire protection water', () => {
  const r = containmentVolume({largestVesselGal: 550, roomAreaSqft: 3000, densityGpmSqft: 0.3});
  assert.equal(r.complete, true);
  assert.equal(r.totalGal, 18550);
  assert.deepEqual(r.parts.map(p => [p.label, p.gallons]), [['Spill from the largest vessel', 550], ['Fire protection water, 20 minutes', 18000]]);
});

// Hand calc: 275 gallon vessel + 3,741 gallons of rain = 4,016 gallons.
test('an outdoor containment open to rain holds the largest vessel plus the 24-hour rainfall', () => {
  const r = containmentVolume({outdoor: true, largestVesselGal: 275, containmentAreaSqft: 1000, rainfallInches: 6});
  assert.equal(r.totalGal, 4016);
  assert.match(r.basis, /5004\.2\.2\.4/);
  assert.ok(!r.parts.some(p => /Fire protection water/.test(p.label)));
});

test('an outdoor containment under weather protection adds no rainfall', () => {
  const r = containmentVolume({outdoor: true, openToWeather: false, largestVesselGal: 275});
  assert.equal(r.totalGal, 275);
  assert.equal(r.complete, true);
  assert.match(r.basis, /under weather protection/);
});

test('a missing rainfall depth leaves the outdoor volume unresolved', () => {
  const r = containmentVolume({outdoor: true, largestVesselGal: 275, containmentAreaSqft: 1000});
  assert.equal(r.totalGal, null);
  assert.equal(r.complete, false);
  assert.match(r.unresolved.join(' '), /25-year storm/);
});

test('assessArea gathers the spill control check, the thresholds and the volume', () => {
  const r = assessArea({largestVesselGal: 275, aggregateGal: 1100, roomAreaSqft: 2000, densityGpmSqft: 0.2});
  assert.equal(r.spill.required, true);
  assert.equal(r.threshold.reached, true);
  assert.equal(r.volume.totalGal, 275 + 8000); // 2,000 sq ft x 0.20 gpm x 20 min = 8,000 gallons
  assert.deepEqual(r.unresolved, []);
});

test('vessels are read from the inventory container columns, in gallons and pounds', () => {
  const v = vesselsFromInventory([
    {containerSize: 55, containerCount: 4, containerUnit: 'gal'},
    {containerSize: 275, containerCount: 2, containerUnit: 'GAL'},
    {containerSize: 50, containerCount: 20, containerUnit: 'lb'},
    {containerSize: 5, containerCount: 1, containerUnit: 'L'},
    {containerSize: '', containerCount: 3, containerUnit: 'gal'},
  ]);
  assert.equal(v.largestVesselGal, 275);
  assert.equal(v.aggregateGal, 55 * 4 + 275 * 2);
  assert.equal(v.largestVesselLb, 50);
  assert.equal(v.aggregateLb, 1000);
  assert.equal(v.counted, 3);
  assert.equal(v.skipped, 2);
});

test('an inventory with no container sizes gives no vessels and no false zero', () => {
  const v = vesselsFromInventory([{containerSize: '', containerUnit: ''}]);
  assert.equal(v.largestVesselGal, null);
  assert.equal(v.aggregateGal, null);
  assert.equal(containmentThreshold(v).reached, false);
  assert.equal(containmentThreshold(v).unresolved.length, 1);
});
