// IFC Chapter 50 storage requirements (Section 5004). 2024 IFC is loaded; 2021 IFC is an empty slot (see ifc-2021.mjs). No AI, no network.
export const EDITIONS = ['2021', '2024'];
export const editionLabel = e => EDITIONS.includes(String(e)) ? `${e} IFC` : 'IFC (choose 2021 or 2024)';
export const sourceFor = e => `${editionLabel(e)}, Chapter 50 Section 5004 (storage of hazardous materials over the maximum allowable quantity per control area).`;
const S0 = 'Code edition', S1 = 'Storage situation', S2 = 'Spill control and secondary containment (5004.2)', S3 = 'Systems (5004.3 to 5004.13)';
const tri = (k, s, label) => ({k, s, label, t: 'tri'}), num = (k, s, label) => ({k, s, label, t: 'num'});
// Table 5004.2.2 rows. cell values: R = required, N = not required, A = not applicable, 57/55/56 = see that IFC chapter.
// verify: true = the table's cell grouping was read from flattened text and must be confirmed against the printed table, so the tool reports "needs facts".
export const TABLE_5004_2_2 = [
  {k: 'fl_comb_liquid', row: 'Flammable liquids (Class IA, IB, IC) and combustible liquids (Class II, IIIA, IIIB)', cells: {inSol: 'A', inLiq: '57', outSol: 'A', outLiq: '57'}},
  {k: 'cryogenic', row: 'Cryogenic fluids', cells: {inSol: '55', inLiq: '55', outSol: '55', outLiq: '55'}},
  {k: 'explosives', row: 'Explosives', cells: {inSol: '56', inLiq: '56', outSol: '56', outLiq: '56'}},
  {k: 'flam_solid', row: 'Flammable solids', cells: {inSol: 'N', inLiq: 'A', outSol: 'N', outLiq: 'A'}},
  {k: 'pyrophoric', row: 'Pyrophorics', cells: {inSol: 'N', inLiq: 'R', outSol: 'N', outLiq: 'R'}},
  {k: 'corrosive', row: 'Corrosives', cells: {inSol: 'N', inLiq: 'R', outSol: 'N', outLiq: 'R'}},
  {k: 'toxic', row: 'Highly toxics and toxics', cells: {inSol: 'R', inLiq: 'R', outSol: 'R', outLiq: 'R'}},
  {k: 'orgperox', row: 'Organic peroxides (unclassified detonable, Class I to V)', verify: true, cells: null, why: 'The class groupings in this row are not readable with certainty in the flattened text.'},
  {k: 'oxidizer', row: 'Oxidizers (Class 1 to 4)', verify: true, cells: null, why: 'The class groupings in this row (likely Class 4 and 3 required indoors, Class 2 and 1 not required) are not readable with certainty in the flattened text.'},
  {k: 'unstable', row: 'Unstable (reactive) (Class 1 to 4)', verify: true, cells: null, why: 'The class groupings in this row (likely Class 4 and 3 required, Class 2 and 1 not required) are not readable with certainty in the flattened text.'},
  {k: 'waterreactive', row: 'Water reactives (Class 1 to 3)', verify: true, cells: null, why: 'The class groupings in this row (likely Class 3 required, Class 2 and 1 not required) are not readable with certainty in the flattened text.'},
];
export const FIELDS = [
  {k: 'edition', s: S0, label: 'IFC edition adopted by the jurisdiction', t: 'edition'},
  tri('exceedsMAQ', S1, 'Is the storage over the maximum allowable quantity per control area (Section 5003.1)? (Use the MAQ Control Area tool or the H-Class Assigner)'),
  tri('indoor', S1, 'Indoor storage room, area or building?'), tri('outdoor', S1, 'Outdoor storage area?'),
  num('storageAreaSqft', S1, 'Floor area of the indoor storage area (sq ft)'),
  tri('hasLiquids', S2, 'Hazardous material liquids stored?'), tri('hasSolids', S2, 'Hazardous material solids stored?'),
  num('liqLargestGal', S2, 'Largest single liquid vessel (gallons)'), num('liqAggGal', S2, 'Total liquid capacity of all vessels in the room, building or area (gallons)'),
  num('solLargestLb', S2, 'Largest single solid vessel (pounds)'), num('solAggLb', S2, 'Total solid capacity of all vessels (pounds)'),
  {k: 'material', s: S2, label: 'Material for the Table 5004.2.2 check (run once per material)', t: 'sel', options: TABLE_5004_2_2.map(r => [r.k, r.row])},
  tri('palletsOutdoor', S2, 'Outdoor containers on containment pallets that meet 5004.2.3 (66 gal sump, visual inspection, protected from rainwater)?'),
  tri('incompatible', S3, 'Incompatible hazardous materials stored in the area?'),
  tri('electricSystems', S3, 'Are mechanical ventilation, treatment, temperature control, alarm, detection or other electrically operated systems required?'),
  tri('failSafe', S3, 'Approved fail-safe engineered system installed in place of standby power for ventilation, treatment or temperature control (5004.7.2)?'),
  tri('ventExemptStorage', S3, 'Ventilation only: storage is solely closed containers of Class IB or IC flammable or Class II or III combustible liquid of 6.5 gal or less, Class 1 or 2 oxidizers, Class II to V organic peroxides, or asphyxiant, irritant or radioactive gases (5004.7.1)?'),
  tri('tempSensitive', S3, 'Materials that must be kept at other than ambient temperature to prevent a hazardous reaction?'),
  tri('pressureTanks', S3, 'Stationary tanks or equipment with liquids that can exceed design pressure from an exposure fire or internal reaction?'),
  tri('weatherCover', S3, 'Outdoor storage under noncombustible overhead weather protection built as the IBC requires?'),
];
export const NOT_EVALUATED = [
  'Sections 5001 (general) and 5003 (general requirements: signs, SDS, ignition sources, construction, safety precautions, retail and wholesale storage 5003.11, outdoor control areas 5003.12, incompatible separation 5003.9.8) are not applied here.',
  'Section 5005 (use, dispensing and handling over the maximum allowable quantity) is not applied. Only storage (5004) is.',
  'Material chapters 51 to 67 (for example Chapter 57 flammable and combustible liquids, Chapter 55 cryogenic fluids, Chapter 56 explosives) are not applied. They decide the secondary containment rows of Table 5004.2.2 that say "See Chapter 57, 55 or 56", and the material specific limits that override Chapter 50.',
  'Explosion control (Section 911 and Table 911.1), sprinkler design (NFPA 13 and 903.3.1.1), standby power (Section 1203), IMC ventilation and IPC drainage design are named by Section 5004 but are not designed or checked here.',
  'Spill control construction (5004.2.1 methods), the secondary containment sizing (20 minutes of fire protection water indoors, 24-hour 25-year storm outdoors, 5004.2.2.3 and 5004.2.2.4), monitoring (5004.2.2.5) and drainage design (5004.2.2.6) are reported as requirements, not designed.',
  'Table 5004.2.2 rows for organic peroxides, oxidizers, unstable (reactive) and water reactive materials are marked "needs facts" because their class groupings could not be read with certainty from the library text. Confirm them in the printed table.',
  'The code official decides compliance. Jurisdictional amendments will differ.',
];
