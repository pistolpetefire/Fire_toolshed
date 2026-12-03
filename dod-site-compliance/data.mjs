// DoD site compliance plan review, UFC 3-600-01. No AI, no network. Reviews a to-scale PDF print of the Code Compliance Site Plan; it does not build one.
// Numbers were read from UFC 3-600-01 (8 Aug 2016, Change 6, 6 May 2021) Sections 9-1 and 9-3.5. The 2026 reform modified 9-1 and 9-3.5, but the 4 May 2026
// change summary is unreliable on detail (it calls rules "new" that are already in Change 6 and says it was drafted with an AI tool), so on the 2026 basis the
// same numbers are used and marked "confirm in the live UFC".
// The 20 ft fire lane width was supplied by the user (NFPA 1 sets lane dimensions; UFC 3-600-01 9-1 points to NFPA 1).
export const EDITION = 'UFC 3-600-01 (2016, Change 6) Sections 9-1 and 9-3.5; 2026* numbers to confirm';
export const SOURCE = 'UFC 3-600-01 8 Aug 2016 Change 6 (6 May 2021): 1-7 Code Compliance Site Plan (items a to l), 9-1, 9-3.5, 9-4, 9-5, 9-6 backflow; UFS 3-600-01 (12 Jun 2026) 2-1.5.2; fire lane width supplied by the user';
export const LAST_CONFIRMED = '*2026 values are the 2016 Change 6 numbers, not yet confirmed against the live UFC 3-600-01, which is a living web document with no PDF.';
export const BASES = {ufc2016: {label: 'UFC 3-600-01 (2016, Change 6)', short: '2016 C6'}, ufc2026: {label: 'UFC 3-600-01 (2026)*: confirm numbers in the live UFC', short: '2026*'}};
export const FACILITY_KINDS = [['other', 'Other facility'], ['warehouse', 'Warehouse'], ['storage', 'Exterior storage or military/tactical vehicle parking'], ['famUnspr', 'Family housing, not sprinklered'], ['famSpr', 'Family housing, all sprinklered']];
// Header facts (user entered; blank = unknown)
export const FIELDS = [
  {k: 'basis', label: 'Criteria basis', t: 'sel', opts: [['ufc2016', BASES.ufc2016.label], ['ufc2026', BASES.ufc2026.label]]},
  {k: 'projectName', label: 'Project name', t: 'text'},
  {k: 'facilityKind', label: 'Facility type (sets the hydrant spacing limit)', t: 'sel', opts: FACILITY_KINDS},
  {k: 'grossSqft', label: 'Facility gross area (sq ft)', t: 'num'},
  {k: 'stories', label: 'Stories above grade', t: 'num'},
  {k: 'isNew', label: 'New facility?', t: 'tri'},
  {k: 'freezing', label: 'Is there a danger of freezing at the site?', t: 'tri'},
  {k: 'hazmat', label: 'Hazardous materials storage above the maximum allowable quantities on the site?', t: 'tri'},
  {k: 'fdc', label: 'Does the facility have a fire department connection?', t: 'tri'},
  {k: 'pump', label: 'Is there a fire pump?', t: 'tri'},
  {k: 'tank', label: 'Is there fire protection water storage?', t: 'tri'}
];
// The 12 Code Compliance Site Plan items (2016 1-7 a to l; UFS 2-1.5.2). Keywords search the printed text of the sheet. A hit is a suggestion, never proof.
export const ITEMS = [
  {k: 'encroach', t: 'Line of encroachment, assumed property lines, minimum separation from adjacent buildings', words: ['encroachment', 'property line', 'separation'], gate: null},
  {k: 'frontage', t: 'Building perimeter used for frontage increases', words: ['frontage', 'open perimeter'], gate: null},
  {k: 'fdAccess', t: 'Fire department access', words: ['fire department access', 'fd access', 'all-weather', 'all weather', 'emergency vehicle'], gate: null},
  {k: 'lanes', t: 'Fire lane width, marking and locations, approach roads, turn radius and location', words: ['fire lane', 'turn radius', 'turnaround', 'approach road'], gate: null},
  {k: 'atAccess', t: 'Type and quantity of antiterrorism secure access', words: ['antiterrorism', 'secure access', 'bollard', 'vehicle barrier', 'at/fp', 'atfp'], gate: null},
  {k: 'fdEntrance', t: 'Intended fire department main entrance to the facility', words: ['fire department entrance', 'fd entrance', 'fd main entrance', 'main entrance'], gate: null},
  {k: 'fdc', t: 'Location of fire department connections', words: ['fdc', 'fire department connection'], gate: 'fdc'},
  {k: 'hydrants', t: 'Fire hydrants, post indicator valves and their connected water distribution mains serving the facility', words: ['hydrant', 'piv', 'post indicator', 'water main', 'fire main', 'fh-'], gate: null},
  {k: 'pumpRoom', t: 'Fire pump room', words: ['fire pump', 'pump house', 'pump room'], gate: 'pump'},
  {k: 'tanks', t: 'Water storage tanks', words: ['water storage', 'storage tank', 'fire water tank', 'reservoir', 'tank'], gate: 'tank'},
  {k: 'spill', t: 'Hazardous material spill containment', words: ['spill', 'containment'], gate: 'hazmat'},
  {k: 'backflow', t: 'Backflow prevention assemblies serving water-based fire protection (if outside the building)', words: ['backflow', 'bfp', 'rpz', 'dcva', 'double check'], gate: null}
];
// Words that suggest non-water utilities were left on a sheet that should show water utilities only.
export const OTHER_UTILITY_WORDS = ['storm', 'sanitary', 'sewer', 'manhole', 'catch basin', 'culvert', 'electric', 'electrical', 'ductbank', 'natural gas', 'telecom', 'telephone', 'communication', 'irrigation', 'overhead line'];
// Rules checked by measuring on the sheet. op 'max' or 'min'. gate names a function key in core (appliesWhen).
export const MEASURE_RULES = [
  {k: 'laneWidth', t: 'Fire lane width', op: 'min', limit: 20, unit: 'ft', ref: '9-1 (dimensions per NFPA 1); 20 ft minimum supplied by the user', how: 'Measure across the lane, edge of pavement to edge of pavement.'},
  {k: 'doorAccess', t: 'All-weather access ends within 33 ft of a fire department entry door', op: 'max', limit: 33, unit: 'ft', ref: '9-1.1', gate: 'allWeather', how: 'Measure from where the paved access ends to the nearest exterior door that gives fire department entry.'},
  {k: 'fdcSurface', t: 'All-weather surface within 150 ft of the fire department connection', op: 'max', limit: 150, unit: 'ft', ref: '9-1.4', gate: 'fdc', how: 'Measure from the FDC to the nearest all-weather surface an apparatus can use.'},
  {k: 'hydrantFdc', t: 'A hydrant within 150 ft of the fire department connection', op: 'max', limit: 150, unit: 'ft', ref: '9-3.5 spacing a', gate: 'fdc', how: 'Measure from the FDC to the nearest hydrant.'},
  {k: 'hydrantExterior', t: 'Every part of the facility exterior within 350 ft of a hydrant', op: 'max', limit: 350, unit: 'ft', ref: '9-3.5 spacing', how: 'Measure from the farthest point of the exterior to the nearest hydrant, considering access and obstructions. Add one measurement per area you check.'},
  {k: 'hydrantSpacing', t: 'Hydrant spacing', op: 'max', limitBy: 'spacing', unit: 'ft', ref: '9-3.5 spacing b to e', how: 'Measure between adjacent hydrants. Limit: 300 ft warehouses and exterior storage or tactical parking; 600 ft unsprinklered family housing; 1,000 ft sprinklered family housing.', gate: 'spacing'},
  {k: 'lateralHydrants', t: 'Hydrants on a single service lateral', op: 'max', limit: 2, unit: 'count', ref: '9-3 Service Laterals', how: 'Enter the number of hydrants on each service lateral.', kind: 'count'}
];
// Rules confirmed by the reviewer on the sheet or in the design. Not measurable from a plan at scale.
export const CONFIRM_RULES = [
  {k: 'allWeatherPaved', t: 'All-weather access is paved and starts from the road (engineered unpaved surface needs DFPE approval)', ref: '9-1.1', gate: 'allWeather'},
  {k: 'aerial', t: 'Aerial apparatus access on at least two sides; for four stories or more, parallel to a full side with openings; distance approved by the DFPE', ref: '9-1.2', gate: 'aerial'},
  {k: 'onePerson', t: 'Gates and bollards need no more than one person to open; locks controlled by the fire department or 24-hour security', ref: '9-1.3', gate: null},
  {k: 'hydrantMarks', t: 'Hydrants show an Installation ID number and fire-flow marking; barrel colors identify the water type', ref: '9-3.5', gate: null},
  {k: 'hydrantProtect', t: 'Hydrants near traffic are protected by bollards, not in front of an outlet; nothing within 24 in. of the hydrant centerline', ref: '9-3.5', gate: null},
  {k: 'lateralSize', t: 'Hydrant laterals are 6 in. minimum and valved at the main; fire sprinkler service laterals are 6 in. minimum', ref: '9-3', gate: null},
  {k: 'backflowFreeze', t: 'Where freezing is a danger, backflow preventers are inside the facility or a heated enclosure, with a low temperature supervisory alarm to the FACP', ref: '9-6 Installation of Backflow Preventers', gate: 'freezing'},
  {k: 'pumpHouse', t: 'Fire pump is in a detached noncombustible pump house or a fire-rated room with direct exterior access', ref: '9-5.1', gate: 'pump'},
  {k: 'tankVolume', t: 'Water storage follows NFPA 22; usable volume is 120 percent of the Fire Water Demand plus domestic and industrial demand (check in the Fire Tank Sizer)', ref: '9-4', gate: 'tank'},
  {k: 'spillNfpa400', t: 'Spill control and containment comply with NFPA 400 for hazardous materials storage areas', ref: '4-20 Hazardous Materials and Hazardous Waste (spill control)', gate: 'hazmat'}
];
export const SHEETS = [[8.5, 11, 'Letter'], [11, 17, 'ANSI B / tabloid'], [12, 18, 'ARCH B'], [18, 24, 'ARCH C'], [22, 34, 'ANSI D'], [24, 36, 'ARCH D'], [30, 42, 'ARCH E1'], [34, 44, 'ANSI E'], [36, 48, 'ARCH E']];
export const NOT_EVALUATED = [
  'Whether the sheet is correct. The tool checks that required items are shown, that the scale reads and cross-checks, and that distances you measure meet the numbers. Every measurement is your click.',
  'Fire lane turnarounds and dead-end limits (set by NFPA 1; no numbers supplied) and aerial lane widths wider than 20 ft. Turnarounds are label checks only.',
  'Antiterrorism standoff and secure access design (UFC 4-010-01). Only whether the sheet shows the access is checked.',
  'Building separation and frontage increase values (IBC). Only whether the sheet shows them is checked.',
  'Fire flow, hydrant flow capacity (1,250 gpm per hydrant limit) and water supply adequacy. Use the Fire Flow and Water Supply tools.',
  'Sheets that are scanned images: the printed scale and labels cannot be read without text in the PDF.',
  'The 2026 numbers, which are the 2016 Change 6 numbers until confirmed in the live UFC.'
];
