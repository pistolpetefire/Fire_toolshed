// Group H occupancy requirements, 2021 and 2024 IBC Section 415 (and 903.2.5, Table 508.4). Read from both editions with commentary in the library. No AI, no network.
export const EDITIONS = ['2021', '2024'];
export const editionLabel = e => EDITIONS.includes(String(e)) ? `${e} IBC` : 'IBC (choose 2021 or 2024)';
export const sourceFor = e => `${editionLabel(e)}, Section 415 (Group H), Sections 903.2.5 and 903.2.5.1, Table 415.6.5 and Table 508.4. Section 415 and these tables read the same in the 2021 and 2024 editions for every rule in this tool, except where a result says otherwise.`;
export const EDITION = editionLabel(null);
export const SOURCE = sourceFor(null);
const S0 = 'Code edition', S1 = 'Group H occupancies present (Section 307; use the H-Class Assigner first)', S2 = 'Separation from other occupancies in the building (Table 508.4)',
  S3 = 'Emergency alarms (415.5)', S4 = 'Location on the property (415.6)', S5 = 'Detached building (Table 415.6.5)', S6 = 'Special provisions by hazard (415.7 to 415.10)';
const tri = (k, s, label) => ({k, s, label, t: 'tri'}), num = (k, s, label) => ({k, s, label, t: 'num'});
export const FIELDS = [
  {k:'edition', s:S0, label:'IBC edition adopted by the jurisdiction', t:'edition'},
  tri('h1', S1, 'Group H-1 (detonation hazard)?'), tri('h2', S1, 'Group H-2 (deflagration or accelerated burning hazard)?'), tri('h3', S1, 'Group H-3 (readily support combustion or physical hazard)?'),
  tri('h4', S1, 'Group H-4 (health hazard)?'), tri('h5', S1, 'Group H-5 (semiconductor and similar HPM facilities)?'),
  tri('sprinklered', S2, 'Is the building sprinklered throughout per Section 903.3.1.1?'),
  tri('occAE', S2, 'Group A or E in the same building?'), tri('occI134', S2, 'Group I-1, I-3 or I-4 in the same building?'), tri('occI2', S2, 'Group I-2 in the same building?'),
  tri('occR', S2, 'Group R in the same building?'), tri('occF2S2U', S2, 'Group F-2, S-2 or U in the same building?'), tri('occBFMS1', S2, 'Group B, F-1, M or S-1 in the same building?'),
  tri('storage', S3, 'Hazardous materials stored in the building, room or area?'), tri('rank34Transport', S3, 'Materials with NFPA 704 hazard ranking 3 or 4 transported through corridors, interior exit stairways or ramps, or exit passageways?'),
  num('perimeterExteriorPct', S4, 'H-2 or H-3: percent of the occupancy perimeter wall that is exterior wall'),
  tri('exLiquidOpen500', S4, 'Room of 500 sq ft or less for flammable or combustible liquid use, dispensing or mixing in open systems, in accordance with the IFC and NFPA 30?'),
  tri('exLiquidClosed1000', S4, 'Liquid storage room, or closed-system use room, of 1,000 sq ft or less, in accordance with the IFC and NFPA 30?'),
  tri('exSprayBooth', S4, 'Spray paint booth that complies with the IFC?'),
  num('setbackFt', S4, 'Distance from the walls enclosing the H occupancy to the nearest lot line, including a public way (ft)'),
  num('h2AreaSqft', S4, 'H-2 only: area of the occupancy (sq ft)'), tri('explosiveMaterials', S4, 'H-2 or H-3 containing materials with explosive characteristics?'),
  tri('expl_maq', S5, 'Explosives (Divisions 1.1, 1.2, 1.3, 1.4, 1.5 or 1.6, solids and liquids) over the maximum allowable quantity (Table 307.1(1))?'),
  num('expl14c_tons', S5, 'Division 1.4C explosives (tons)'), tri('ox4_maq', S5, 'Class 4 oxidizers (solids, liquids or gases) over the maximum allowable quantity?'),
  tri('unstDet_maq', S5, 'Class 3 or 4 unstable (reactive) detonable materials (solids, liquids or gases) over the maximum allowable quantity?'),
  num('ox3_tons', S5, 'Class 3 oxidizer liquids and solids (tons)'), num('ox2_tons', S5, 'Class 2 oxidizer liquids and solids (tons)'),
  tri('opDet_maq', S5, 'Detonable organic peroxides over the maximum allowable quantity?'), tri('opI_maq', S5, 'Class I organic peroxides over the maximum allowable quantity?'),
  num('opII_tons', S5, 'Class II organic peroxides (tons)'), num('opIII_tons', S5, 'Class III organic peroxides (tons)'),
  num('un3_tons', S5, 'Class 3 unstable (reactive) nondetonable solids and liquids (tons)'), num('un3_cf', S5, 'Class 3 unstable (reactive) nondetonable gases (cubic feet)'),
  num('un2_tons', S5, 'Class 2 unstable (reactive) nondetonable solids and liquids (tons)'), num('un2_cf', S5, 'Class 2 unstable (reactive) nondetonable gases (cubic feet)'),
  num('wr3_tons', S5, 'Class 3 water-reactive solids and liquids (tons)'), num('wr2_tons', S5, 'Class 2 water-reactive solids and liquids (tons)'),
  num('pyroGas_cf', S5, 'Pyrophoric gases (cubic feet)'),
  tri('multipleHazards', S6, 'Materials that are both physical and health hazards, over the Table 307.1(2) maximum allowable quantity per control area?'),
  tri('waterReactives', S6, 'Water-reactive materials present?'), tri('floorMaterials', S6, 'Storage of organic peroxides, oxidizers, pyrophoric, unstable (reactive) or water-reactive materials?'),
  tri('tanksInBuilding', S6, 'Flammable or combustible liquid storage tanks inside the building?'), tri('tankMixedOcc', S6, 'Tank area in a building of two or more occupancies, with the quantity over the maximum allowable quantity for one control area?'),
  tri('tankOneStory', S6, 'Tanks in a building not more than one story above grade plane?'), tri('tankClassI_II_IIIA', S6, 'Tanks storing Class I, II or IIIA liquids?'), tri('tankClassI', S6, 'Tanks storing Class I liquids?'),
  tri('lpg', S6, 'Liquefied petroleum gas facility?'), tri('dryCleaning', S6, 'Dry cleaning plant?'), tri('gasRooms', S6, 'Gas rooms provided?'),
  tri('corrosiveToxicStorage', S6, 'Storage of corrosive liquids or highly toxic or toxic materials?'), tri('highlyToxicOpen', S6, 'Highly toxic solids or liquids not stored in approved hazardous materials storage cabinets?'),
];
export const NOT_EVALUATED = [
  'Separation between different Group H occupancies in the same building (the H rows against H columns of Table 508.4) is not evaluated. Read Table 508.4.',
  'Group H-5 (semiconductor and HPM facilities): the detailed requirements of Sections 415.11.1 to 415.11.12 are not loaded. They are numerous; read them. Only the sprinkler and separation rules here cover H-5.',
  'The International Fire Code: Section 415 sends many Group H requirements to the IFC (Chapters 50 to 67 and Section 414 of the IBC for control areas). Nothing from the IFC is applied here; the 2024 IFC is in the library but is not applied, and the 2021 IFC (which pairs with the 2021 IBC) is not in the library.',
  'Height and area: the Group H limits in Tables 504.3, 504.4 and 506.2 are not evaluated here. Use the Height & Area Calculator. Note Section 415.9.1.1.1 in this tool, which lifts the Section 504 height limit for storage tank areas.',
  'Egress for Group H (Chapter 10, including travel distance, common path, exit doors and panic hardware), Section 307 classification itself, and Group H fire-resistance and exterior wall rules (Chapter 6 and 7) are not evaluated. Section 415.6.4 setbacks override the usual fire separation distance rules.',
  'Group H sprinkler design density (903.2.5.2 for H-5 and NFPA 13 hazard classification) is not evaluated.',
  'Table 415.6.5 footnote d (gas rooms supporting H-5 fabrication) and the exceptions to Sections 415.6.4.1 (fireworks manufacturing buildings) are not applied. Read them.',
  'The code official decides compliance. This covers the 2021 and 2024 IBC only; a jurisdiction on a different edition or with amendments will differ.',
];
