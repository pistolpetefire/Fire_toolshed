// Incidental uses, IBC Section 509 and Table 509.1, 2021 and 2024 editions. Read from both books with commentary. No AI, no network.
export const EDITIONS = ['2021', '2024'];
export const editionLabel = e => EDITIONS.includes(String(e)) ? `${e} IBC` : 'IBC (choose 2021 or 2024)';
export const sourceFor = e => `${editionLabel(e)}, Section 509 and Table 509.1 (incidental uses).`;
export const OCCUPANCIES = ['A', 'B', 'E', 'F', 'I-1', 'I-2', 'I-3', 'I-4', 'M', 'R', 'S', 'U'];
const S0 = 'Code edition', S1 = 'The incidental use', S2 = 'Building and room', S3 = 'What is provided';
const tri = (k, s, label) => ({k, s, label, t: 'tri'}), num = (k, s, label) => ({k, s, label, t: 'num'});
// Rows of Table 509.1. need = the quantity fields that decide whether the row applies.
export const ROWS = [
  {k: 'furnace', row: 'Furnace room where any piece of equipment is over 400,000 Btu per hour input'},
  {k: 'boiler', row: 'Rooms with boilers where the largest piece of equipment is over 15 psi and 10 horsepower'},
  {k: 'refrigerant', row: 'Refrigerant machinery room'},
  {k: 'hydrogen', row: 'Hydrogen fuel gas rooms, not classified as Group H'},
  {k: 'incinerator', row: 'Incinerator rooms'},
  {k: 'paint', row: 'Paint shops, not classified as Group H, located in occupancies other than Group F'},
  {k: 'labE', row: 'In Group E occupancies, laboratories and vocational shops not classified as Group H'},
  {k: 'labI2', row: 'In Group I-2 occupancies, laboratories not classified as Group H'},
  {k: 'labAmb', row: 'In ambulatory care facilities, laboratories not classified as Group H'},
  {k: 'laundry', row: 'Laundry rooms over 100 square feet'},
  {k: 'laundryI2', row: 'In Group I-2, laundry rooms over 100 square feet'},
  {k: 'padded', row: 'Group I-3 cells and Group I-2 patient rooms equipped with padded surfaces'},
  {k: 'plantI2', row: 'In Group I-2, physical plant maintenance shops'},
  {k: 'wasteAmbI2', row: 'In ambulatory care facilities or Group I-2 occupancies, waste and linen collection rooms with containers that have an aggregate volume over the threshold'},
  {k: 'wasteOther', row: 'In other than ambulatory care facilities and Group I-2 occupancies, waste and linen collection rooms over 100 square feet'},
  {k: 'storeAmbI2', row: 'In ambulatory care facilities or Group I-2 occupancies, storage rooms over the threshold area'},
  {k: 'electrical', row: 'Electrical installations and transformers'},
];
export const FIELDS = [
  {k: 'edition', s: S0, label: 'IBC edition adopted by the jurisdiction', t: 'edition'},
  {k: 'use', s: S1, label: 'Incidental use (Table 509.1 row). Run once per room', t: 'sel', options: ROWS.map(r => [r.k, r.row])},
  num('furnaceBtuh', S1, 'Furnace room: largest piece of equipment (Btu per hour input)'),
  num('boilerPsi', S1, 'Boiler room: largest piece of equipment (psi)'), num('boilerHp', S1, 'Boiler room: largest piece of equipment (horsepower)'),
  num('wasteCuFt', S1, 'Waste and linen collection room: aggregate volume of containers (cubic feet)'),
  tri('notGroupH', S1, 'The room is not classified as Group H (hydrogen, paint shop and laboratory rows)?'),
  tri('padded', S1, 'Cells or patient rooms have padded surfaces?'),
  {k: 'occupancy', s: S2, label: 'Occupancy group of the building or area the room serves', t: 'sel', options: OCCUPANCIES.map(o => [o, 'Group ' + o])},
  tri('ambulatory', S2, 'Ambulatory care facility?'), tri('dwellingUnit', S2, 'Room is within and serves a dwelling unit?'),
  num('roomAreaSqft', S2, 'Area of the incidental use room (sq ft)'), num('storyAreaSqft', S2, 'Building area of the story the room is on (sq ft)'),
  num('hoursProvided', S3, 'Fire-resistance rating of the room enclosure (hours; 0 = none)'), tri('roomSprinklered', S3, 'Is the incidental use room protected by an automatic sprinkler system?'),
];
export const NOT_EVALUATED = [
  'The fire barrier and horizontal assembly construction (Sections 707, 711), opening protection and penetrations are not designed or checked here.',
  'The electrical installations row sends the user to NFPA 70 (110.26 to 110.34 and 450.8 to 450.48). It is not evaluated here.',
  'Rooms that are Group H, boiler and furnace code (IMC and NFPA), refrigeration (Chapter 11 of the IMC and IFC) and the Group H rules are separate. Use the Group H and Hazmat tools.',
  'Section 509.3 is applied to the story area you enter. Where two or more tenants share a story, the commentary reads the 10 percent limit per tenant; enter that tenant area if so.',
  'Type IV-B and IV-C mass timber thermal barriers (509.4.1.1) are not evaluated unless noted in the result.',
  'The code official decides compliance. This covers the 2021 and 2024 IBC only; amendments will differ.',
];
