// Fire-resistance ratings by construction type (IBC Table 601), exterior walls by fire separation distance (Table 705.5) and
// maximum exterior wall openings (Table 705.8 in the 2021 IBC, Table 705.9 in the 2024 IBC). Read from both editions with commentary in the library. No AI, no network.
export const EDITIONS = ['2021', '2024'];
export const editionLabel = e => EDITIONS.includes(String(e)) ? `${e} IBC` : 'IBC (choose 2021 or 2024)';
export const sourceFor = e => `${editionLabel(e)}, Table 601, Table 705.5 and ${String(e) === '2024' ? 'Table 705.9' : String(e) === '2021' ? 'Table 705.8' : 'the exterior wall openings table (705.8 in 2021, 705.9 in 2024)'}. The table values are the same in 2021 and 2024; section references and a few footnotes differ and follow the edition you choose.`;
export const EDITION = editionLabel(null);
export const SOURCE = sourceFor(null);
export const TYPES = ['IA', 'IB', 'IIA', 'IIB', 'IIIA', 'IIIB', 'IVA', 'IVB', 'IVC', 'IVHT', 'VA', 'VB'];
export const GROUPS = ['A', 'B', 'E', 'F-1', 'F-2', 'H-1', 'H-2', 'H-3', 'H-4', 'H-5', 'I', 'M', 'R-3', 'R (other than R-3)', 'S-1', 'S-2', 'U'];
const S0 = 'Code edition', S1 = 'Building', S2 = 'Structural elements (Table 601 footnotes)', S3 = 'Exterior wall (Table 705.5)', S4 = 'Exterior wall openings';
const tri = (k, s, label) => ({k, s, label, t: 'tri'}), num = (k, s, label) => ({k, s, label, t: 'num'});
export const FIELDS = [
  {k: 'edition', s: S0, label: 'IBC edition adopted by the jurisdiction', t: 'edition'},
  {k: 'type', s: S1, label: 'Type of construction (Chapter 6)', t: 'select', options: TYPES},
  {k: 'group', s: S1, label: 'Occupancy group of the building or story', t: 'select', options: GROUPS},
  tri('sprinklered', S1, 'Equipped throughout with an automatic sprinkler system per Section 903.3.1.1?'),
  tri('roofOnly', S2, 'Primary frame or bearing wall supports a roof only?'),
  tri('roof20ft', S2, 'Every part of the roof construction is 20 ft or more above any floor (or mezzanine, 2024) immediately below?'),
  tri('htRoof', S2, 'Roof uses heavy timber complying with Section 2304.11, where 1 hour or less is required?'),
  tri('htBearingWalls', S2, 'Type IV-HT: heavy timber bearing walls support more than two floors, or more than a floor and a roof?'),
  num('fsd', S3, 'Fire separation distance of the exterior wall, X (ft)'),
  tri('bearing', S3, 'Is the exterior wall load-bearing?'),
  tri('openParking', S3, 'Open parking garage complying with Section 406?'),
  tri('uGarageOnly', S3, 'Building contains only a Group U private garage or carport?'),
  tri('unlimitedOpeningsAllowed', S3, 'Nonbearing exterior wall permitted unlimited unprotected openings (footnote g)?'),
  tri('r3Accessory', S4, 'Building is accessory to Group R-3 (footnote h)?'),
  tri('openingsProtected', S4, 'Openings protected with an opening protective assembly (Section 705.8.2 in 2021, 705.9.2 in 2024)?'),
  num('openingPct', S4, 'Openings as a percent of the exterior wall area, per story'),
];
export const NOT_EVALUATED = [
  'Table 601 column choice itself: this tool takes your Type of construction. Whether the building qualifies for that type, and its height and area, are in Chapter 5 (use the Height & Area Calculator).',
  'Section 704 (the specific rules for each element), Section 706 (fire walls), 707 to 709 (barriers and partitions), the incidental uses of Section 509, and rated assemblies (Chapter 7 and Table 721) are not evaluated.',
  'Section 705.2 to 705.4 (projections and combustible materials on exterior walls), Section 705.9.1 (2024) or 705.8.1 (2021) conditions for unlimited unprotected openings, and the opening protective assembly ratings (Section 716) are not evaluated. Footnote g and the unlimited-openings question rely on your answer.',
  'Group H occupancies also have Section 415.6 (setbacks and exterior wall percentage); use the Group H Requirements tool. Group S aircraft hangars have Section 412.3.1.',
  'Table 601 footnotes that need a project decision (for example the roof exceptions) are shown as options, not applied for you. Rating reductions are permitted, not required.',
  'The code official decides compliance. This covers the 2021 and 2024 IBC only; a jurisdiction on a different edition or with amendments will differ.',
];
