// Spill control and secondary containment volume (IFC Section 5004.2). Pure functions, no DOM, no network.
//
// What the code requires, and where each number comes from:
//   5004.2.1  Spill control: rooms, buildings or areas holding hazardous material liquids in an individual vessel of more
//             than 55 gallons, or an aggregate of more than 1,000 gallons, need the floor to contain a spill from the
//             largest single vessel.
//   5004.2.2  Secondary containment: required where Table 5004.2.2 calls for it AND the capacity is over the same 55 gallon
//             vessel / 1,000 gallon aggregate for liquids, or 550 pounds / 10,000 pounds for solids.
//   5004.2.2.3 Indoor capacity: a spill from the largest vessel plus the design flow volume of fire protection water for
//             20 minutes. The flow is the sprinkler design density over the design area, or the room area, whichever is
//             smaller.
//   5004.2.2.4 Outdoor capacity: a spill from the largest vessel, plus, where the area is open to rainfall, the volume of
//             a 24-hour rainfall from a 25-year storm.
//
// Which hazard classes need containment at all is Table 5004.2.2, not this module. Several of its rows are read through
// the ifc-hazmat-storage tool and some are marked "needs facts" there; this module sizes the containment once a person or
// that table says it is required. Nothing here is guessed: a missing input comes back as an unresolved line, never a zero.

export const LIQUID_VESSEL_GAL = 55;      // 5004.2.1, 5004.2.2: individual vessel, liquids
export const LIQUID_AGGREGATE_GAL = 1000; // 5004.2.1, 5004.2.2: aggregate, liquids
export const SOLID_VESSEL_LB = 550;       // 5004.2.2: individual vessel, solids
export const SOLID_AGGREGATE_LB = 10000;  // 5004.2.2: aggregate, solids
export const DISCHARGE_MINUTES = 20;      // 5004.2.2.3
export const GAL_PER_CUFT = 7.48052;      // 1 cubic foot of water

const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const up = v => Math.ceil(Math.round(v * 1000) / 1000); // whole gallons, without rounding 21,599.9996 up twice

/** 5004.2.1. Spill control for a room, building or area, from the liquid vessels in it. */
export function spillControl({largestVesselGal, aggregateGal} = {}) {
  const largest = num(largestVesselGal), agg = num(aggregateGal), unresolved = [];
  if (largest === null) unresolved.push('Largest single liquid vessel (gallons) is not entered, so IFC 5004.2.1 spill control could not be checked.');
  if (agg === null) unresolved.push('Total liquid capacity of the vessels in the area (gallons) is not entered, so the 1,000 gallon aggregate in IFC 5004.2.1 could not be checked.');
  const hits = [];
  if (largest !== null && largest > LIQUID_VESSEL_GAL) hits.push(`the largest vessel holds ${largest} gallons, over the ${LIQUID_VESSEL_GAL} gallon vessel size`);
  if (agg !== null && agg > LIQUID_AGGREGATE_GAL) hits.push(`the vessels hold ${agg} gallons in total, over the ${LIQUID_AGGREGATE_GAL} gallon aggregate`);
  const required = hits.length ? true : unresolved.length ? null : false;
  return {
    required, unresolved,
    capacityGal: largest === null ? null : up(largest),
    basis: hits.length
      ? `IFC 5004.2.1: ${hits.join(', and ')}. The floor must contain a spill from the largest single vessel, ${largest === null ? 'whose size is not entered' : largest + ' gallons'}.`
      : unresolved.length ? 'IFC 5004.2.1 could not be checked.'
      : `IFC 5004.2.1: no vessel is over ${LIQUID_VESSEL_GAL} gallons and the total is ${LIQUID_AGGREGATE_GAL} gallons or less, so spill control is not required by quantity.`,
  };
}

/** 5004.2.2. Whether the quantities reach the secondary containment thresholds, for liquids and for solids. */
export function containmentThreshold({largestVesselGal, aggregateGal, largestVesselLb, aggregateLb} = {}) {
  const lv = num(largestVesselGal), la = num(aggregateGal), sv = num(largestVesselLb), sa = num(aggregateLb);
  const liquids = [], solids = [];
  if (lv !== null && lv > LIQUID_VESSEL_GAL) liquids.push(`a liquid vessel of ${lv} gallons, over ${LIQUID_VESSEL_GAL} gallons`);
  if (la !== null && la > LIQUID_AGGREGATE_GAL) liquids.push(`${la} gallons of liquid in total, over ${LIQUID_AGGREGATE_GAL} gallons`);
  if (sv !== null && sv > SOLID_VESSEL_LB) solids.push(`a solid vessel of ${sv} pounds, over ${SOLID_VESSEL_LB} pounds`);
  if (sa !== null && sa > SOLID_AGGREGATE_LB) solids.push(`${sa} pounds of solid in total, over ${SOLID_AGGREGATE_LB} pounds`);
  const unresolved = [];
  if (lv === null && la === null && sv === null && sa === null) unresolved.push('No vessel sizes or totals are entered, so the IFC 5004.2.2 quantity thresholds could not be checked.');
  return {
    liquids: liquids.length > 0, solids: solids.length > 0,
    reached: liquids.length > 0 || solids.length > 0,
    unresolved,
    basis: liquids.length || solids.length
      ? 'IFC 5004.2.2 quantities are reached: ' + [...liquids, ...solids].join('; ') + '. Secondary containment is required where Table 5004.2.2 calls for it for these materials.'
      : unresolved.length ? 'IFC 5004.2.2 quantity thresholds could not be checked.'
      : 'IFC 5004.2.2: the quantities stay at or under 55 gallons per liquid vessel, 1,000 gallons of liquid in total, 550 pounds per solid vessel and 10,000 pounds of solid in total, so secondary containment is not required by quantity.',
  };
}

/**
 * 5004.2.2.3. The fire protection water a containment must hold indoors: the sprinkler design density over the smaller of
 * the sprinkler design area and the room area, held for 20 minutes. safetyFactor is the allowance the designer adds to the
 * calculated sprinkler flow (hose streams and system overage); it is the designer's figure, not a code value.
 */
export function sprinklerWater({designAreaSqft, roomAreaSqft, densityGpmSqft, minutes = DISCHARGE_MINUTES, safetyFactor = 0} = {}) {
  const design = num(designAreaSqft), room = num(roomAreaSqft), density = num(densityGpmSqft), mins = num(minutes), factor = num(safetyFactor) ?? 0;
  const unresolved = [];
  if (design === null && room === null) unresolved.push('Neither the sprinkler design area nor the room area (sq ft) is entered, so the fire protection water in IFC 5004.2.2.3 could not be calculated.');
  if (density === null) unresolved.push('Sprinkler design density (gpm per sq ft) is not entered, so the fire protection water in IFC 5004.2.2.3 could not be calculated.');
  if (mins === null) unresolved.push('Discharge time (minutes) is not a number.');
  if (unresolved.length) return {volumeGal: null, areaSqft: null, flowGpm: null, unresolved, basis: 'IFC 5004.2.2.3 fire protection water could not be calculated.'};
  const area = design === null ? room : room === null ? design : Math.min(design, room);
  const base = area * density;
  const flow = base * (1 + factor);
  return {
    volumeGal: up(flow * mins), areaSqft: area, flowGpm: Math.round(flow * 100) / 100, unresolved,
    basis: `IFC 5004.2.2.3: ${area} sq ft (the smaller of the sprinkler design area and the room area) at ${density} gpm per sq ft is ${Math.round(base * 100) / 100} gpm`
      + (factor ? `, plus a ${Math.round(factor * 100)}% design allowance, ${Math.round(flow * 100) / 100} gpm` : '')
      + `, held for ${mins} minutes: ${up(flow * mins)} gallons.`,
  };
}

/** 5004.2.2.4. The rainfall an outdoor containment open to the weather must hold: a 24-hour rainfall from a 25-year storm. */
export function rainfallWater({containmentAreaSqft, rainfallInches} = {}) {
  const area = num(containmentAreaSqft), rain = num(rainfallInches), unresolved = [];
  if (area === null) unresolved.push('Containment area (sq ft) is not entered, so the rainfall volume in IFC 5004.2.2.4 could not be calculated.');
  if (rain === null) unresolved.push('The 24-hour rainfall for a 25-year storm (inches) is not entered, so the rainfall volume in IFC 5004.2.2.4 could not be calculated. Take it from the jurisdiction or NOAA Atlas 14 for the site.');
  if (unresolved.length) return {volumeGal: null, unresolved, basis: 'IFC 5004.2.2.4 rainfall volume could not be calculated.'};
  const gal = area * (rain / 12) * GAL_PER_CUFT;
  return {
    volumeGal: up(gal), unresolved,
    basis: `IFC 5004.2.2.4: ${rain} inches of rain over ${area} sq ft is ${up(gal)} gallons (a 24-hour rainfall from a 25-year storm).`,
  };
}

/**
 * The containment volume for one area. Indoors it is the largest vessel plus 20 minutes of fire protection water
 * (5004.2.2.3). Outdoors it is the largest vessel, plus the 24-hour rainfall where the area is open to the weather
 * (5004.2.2.4). Set openToWeather false for an outdoor area under approved weather protection.
 */
export function containmentVolume({
  outdoor = false, openToWeather = true, largestVesselGal,
  designAreaSqft, roomAreaSqft, densityGpmSqft, minutes = DISCHARGE_MINUTES, safetyFactor = 0,
  containmentAreaSqft, rainfallInches,
} = {}) {
  const largest = num(largestVesselGal), parts = [], unresolved = [];
  if (largest === null) unresolved.push('Largest single vessel (gallons) is not entered, so the containment volume could not be calculated.');
  else parts.push({label: 'Spill from the largest vessel', gallons: up(largest), section: outdoor ? '5004.2.2.4' : '5004.2.2.3'});
  let water = null;
  if (outdoor) {
    if (openToWeather) {
      water = rainfallWater({containmentAreaSqft, rainfallInches});
      if (water.volumeGal !== null) parts.push({label: '24-hour rainfall, 25-year storm', gallons: water.volumeGal, section: '5004.2.2.4'});
    }
  } else {
    water = sprinklerWater({designAreaSqft, roomAreaSqft, densityGpmSqft, minutes, safetyFactor});
    if (water.volumeGal !== null) parts.push({label: 'Fire protection water, ' + (num(minutes) ?? DISCHARGE_MINUTES) + ' minutes', gallons: water.volumeGal, section: '5004.2.2.3'});
  }
  if (water) unresolved.push(...water.unresolved);
  const complete = !unresolved.length;
  return {
    outdoor, openToWeather: outdoor ? openToWeather : null,
    parts, unresolved, complete,
    totalGal: complete ? parts.reduce((t, p) => t + p.gallons, 0) : null,
    basis: [
      outdoor
        ? 'IFC 5004.2.2.4: an outdoor containment holds a spill from the largest individual vessel' + (openToWeather ? ', plus a 24-hour rainfall from a 25-year storm where it is open to rainfall.' : '. The area is under weather protection, so no rainfall is added.')
        : 'IFC 5004.2.2.3: an indoor containment holds a spill from the largest vessel plus the design flow of fire protection water for 20 minutes.',
      ...(water ? [water.basis] : []),
    ].join(' '),
  };
}

/** Everything for one area in one call: the spill control check, the quantity thresholds and the volume. */
export function assessArea(input = {}) {
  const spill = spillControl(input), threshold = containmentThreshold(input), volume = containmentVolume(input);
  return {spill, threshold, volume, unresolved: [...spill.unresolved, ...threshold.unresolved, ...volume.unresolved]};
}

/** The vessels in a set of inventory rows, for one area. Only rows that give a container size in gallons or pounds count. */
export function vesselsFromInventory(rows = []) {
  const gal = [], lb = [];
  for (const r of rows) {
    const size = num(r.containerSize), count = num(r.containerCount);
    const unit = String(r.containerUnit ?? '').trim().toLowerCase();
    if (size === null) continue;
    const n = count === null ? 1 : count;
    if (/^(gal|gallon|gallons|g)$/.test(unit)) gal.push([size, n]);
    else if (/^(lb|lbs|pound|pounds)$/.test(unit)) lb.push([size, n]);
  }
  const agg = pairs => pairs.reduce((t, [s, n]) => t + s * n, 0);
  return {
    largestVesselGal: gal.length ? Math.max(...gal.map(p => p[0])) : null,
    aggregateGal: gal.length ? agg(gal) : null,
    largestVesselLb: lb.length ? Math.max(...lb.map(p => p[0])) : null,
    aggregateLb: lb.length ? agg(lb) : null,
    counted: gal.length + lb.length, skipped: rows.length - gal.length - lb.length,
  };
}
