// Fire areas, IBC Section 202 (definition), 901.7 and 707.3.10 / Table 707.3.10, 2021 and 2024 editions. The table reads the same in both
// (compared against both books with commentary). No AI, no network.
export const EDITIONS = ['2021', '2024'];
export const editionLabel = e => EDITIONS.includes(String(e)) ? `${e} IBC` : 'IBC (choose 2021 or 2024)';
export const sourceFor = e => `${editionLabel(e)}, Section 202 (fire area), 901.7 and 707.3.10 with Table 707.3.10.`;
// Table 707.3.10: minimum fire-resistance rating (hours) of fire walls, fire barriers or horizontal assemblies between fire areas.
export const TABLE_707_3_10 = [
  {hours: 4, groups: ['H-1', 'H-2']},
  {hours: 3, groups: ['F-1', 'H-3', 'S-1']},
  {hours: 2, groups: ['A', 'B', 'E', 'F-2', 'H-4', 'H-5', 'I', 'M', 'R', 'S-2']},
  {hours: 1, groups: ['U']},
];
export const NOT_EVALUATED = [
  'Whether a given wall is a legal fire wall, fire barrier or horizontal assembly (Sections 706, 707, 711), its construction, opening protection and penetrations are not checked. Only the rating you enter is compared.',
  'Areas without surrounding walls count in the fire area if they lie within the horizontal projection of the roof or floor above (Section 202). You must include them in the zone areas.',
  'Fire areas are not separate buildings. Only fire walls or exterior walls make separate buildings for height and area (Section 706 and 503.1.1). Use the Height & Area Calculator for that.',
  'This tool does not decide what a sprinkler or alarm system is required. Use the Trigger Finder with the fire areas this tool produces. A mixed-occupancy fire area needs the controlling group chosen there.',
  'Where an occupancy separation (Table 508.4) also defines a fire area, the higher of the two ratings governs (Table 508.4 note f). Check both.',
  'Pairs of zones you did not list are assumed not adjacent. Confirm the list is complete.',
  'The code official decides compliance. This covers the 2021 and 2024 IBC only; amendments will differ.',
];
