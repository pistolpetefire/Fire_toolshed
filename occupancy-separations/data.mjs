// Occupancy separations, IBC Section 508 (Table 508.4 and 508.2 to 508.4.4), 2021 and 2024. Table 508.4 reads identically in both editions
// (compared cell by cell against both books with commentary). No AI, no network.
export const EDITIONS = ['2021', '2024'];
export const editionLabel = e => EDITIONS.includes(String(e)) ? `${e} IBC` : 'IBC (choose 2021 or 2024)';
export const sourceFor = e => `${editionLabel(e)}, Section 508 and Table 508.4.`;
// Groups a user can say are present, and the Table 508.4 row/column each belongs to.
export const GROUPS = [
  ['A', 'AE'], ['E', 'AE'], ['I-1', 'I134'], ['I-3', 'I134'], ['I-4', 'I134'], ['I-2', 'I2'], ['R', 'R'], ['F-2', 'F2S2U'], ['S-2', 'F2S2U'], ['U', 'F2S2U'],
  ['B', 'BFMS1'], ['F-1', 'BFMS1'], ['M', 'BFMS1'], ['S-1', 'BFMS1'], ['H-1', 'H1'], ['H-2', 'H2'], ['H-3', 'H34'], ['H-4', 'H34'], ['H-5', 'H5']];
export const TG = {AE: 'A, E', I134: 'I-1, I-3, I-4', I2: 'I-2', R: 'R', F2S2U: 'F-2, S-2, U', BFMS1: 'B, F-1, M, S-1', H1: 'H-1', H2: 'H-2', H34: 'H-3, H-4', H5: 'H-5'};
export const ORDER = ['AE', 'I134', 'I2', 'R', 'F2S2U', 'BFMS1', 'H1', 'H2', 'H34', 'H5'];
// Each row lists, in ORDER, [sprinklered throughout (S), not sprinklered throughout (NS)]. 'N' none, 'NP' not permitted, else hours.
const T = {
  AE:     [['N','N'],[1,2],[2,'NP'],[1,2],['N',1],[1,2],['NP','NP'],[3,4],[2,3],[2,'NP']],
  I134:   [[1,2],['N','N'],[2,'NP'],[1,'NP'],[1,2],[1,2],['NP','NP'],[3,'NP'],[2,'NP'],[2,'NP']],
  I2:     [[2,'NP'],[2,'NP'],['N','N'],[2,'NP'],[2,'NP'],[2,'NP'],['NP','NP'],[3,'NP'],[2,'NP'],[2,'NP']],
  R:      [[1,2],[1,'NP'],[2,'NP'],['N','N'],[1,2],[1,2],['NP','NP'],[3,'NP'],[2,'NP'],[2,'NP']],
  F2S2U:  [['N',1],[1,2],[2,'NP'],[1,2],['N','N'],[1,2],['NP','NP'],[3,4],[2,3],[2,'NP']],
  BFMS1:  [[1,2],[1,2],[2,'NP'],[1,2],[1,2],['N','N'],['NP','NP'],[2,3],[1,2],[1,'NP']],
  H1:     [['NP','NP'],['NP','NP'],['NP','NP'],['NP','NP'],['NP','NP'],['NP','NP'],['N','NP'],['NP','NP'],['NP','NP'],['NP','NP']],
  H2:     [[3,4],[3,'NP'],[3,'NP'],[3,'NP'],[3,4],[2,3],['NP','NP'],['N','NP'],[1,'NP'],[1,'NP']],
  H34:    [[2,3],[2,'NP'],[2,'NP'],[2,'NP'],[2,3],[1,2],['NP','NP'],[1,'NP'],[1,'NP'],[1,'NP']],
  H5:     [[2,'NP'],[2,'NP'],[2,'NP'],[2,'NP'],[2,'NP'],[1,'NP'],['NP','NP'],[1,'NP'],[1,'NP'],['N','NP']],
};
export const TABLE_508_4 = Object.fromEntries(Object.entries(T).map(([r, cells]) => [r, Object.fromEntries(ORDER.map((c, i) => [c, cells[i]]))]));
// Footnotes that attach to a cell.
export function cellNotes(r, c) {
  const n = [], has = k => r === k || c === k;
  if (has('I134') || has('R')) n.push('Note a: dwelling units and sleeping units in Group I-1, R-1, R-2, R-3 and R-4 are separated under Section 420.');
  if (r === 'F2S2U' || c === 'F2S2U') n.push('Note b: the separation from areas used only for private or pleasure vehicles is reduced by 1 hour, but not to less than 1 hour.');
  if ((r === 'R' && c === 'F2S2U') || (r === 'F2S2U' && c === 'R')) n.push('Note c: see Sections 406.3.2 and 406.6.4 (private garages and carports).');
  if (r === 'H34' && c === 'H34') n.push('Note d: separation is not required between occupancies of the same classification (H-3 with H-3, or H-4 with H-4).');
  if (r === 'BFMS1' || c === 'BFMS1') n.push('Note e: see Section 422.2 for ambulatory care facilities.');
  n.push('Note f: where the separation also defines a fire area limit for Chapter 9, it also meets Section 707.3.10 and Table 707.3.10 (Section 901.7).');
  return n;
}
const S0 = 'Code edition', S1 = 'Building', S2 = 'Occupancy groups in the building (Section 302.1)', S3 = 'Accessory occupancy test (508.2)';
const tri = (k, s, label) => ({k, s, label, t: 'tri'}), num = (k, s, label) => ({k, s, label, t: 'num'});
export const FIELDS = [
  {k: 'edition', s: S0, label: 'IBC edition adopted by the jurisdiction', t: 'edition'},
  tri('sprinklered', S1, 'Is the building equipped throughout with an automatic sprinkler system per Section 903.3.1.1? (NFPA 13; 13R and 13D count as not sprinklered here)'),
  ...GROUPS.map(([g]) => ({k: 'g_' + g, s: S2, label: 'Group ' + g, t: 'check'})),
  tri('groupsComplete', S2, 'Is the list above every occupancy group in the building? (Unticked groups count as absent only if you answer Yes)'),
  {k: 'mainGroup', s: S3, label: 'Main occupancy (the one the others serve)', t: 'sel', options: GROUPS.map(([g]) => [g, 'Group ' + g])},
  num('accessoryAreaSqft', S3, 'Aggregate floor area of the accessory occupancies on the story (sq ft)'), num('storyAreaSqft', S3, 'Floor area of that story (sq ft)'),
  num('accessoryTabularSqft', S3, 'Largest tabular nonsprinklered Table 506.2 area among the accessory occupancies for this construction type (sq ft). Use the Height & Area Calculator'),
];
export const NOT_EVALUATED = [
  'Section 508.4.2 (allowable area: the sum of actual area over allowable area for each separated occupancy not exceeding 1), 508.4.3 (height and stories), 508.3.2 (most restrictive height and area) and the 508.2.2 and 508.2.3 area tables are not calculated here. Use the Height & Area Calculator.',
  'Section 508.3.1: the most restrictive Chapter 9 provisions of the nonseparated occupancies apply to the whole nonseparated area, and Section 508.4.1 sends fire area limits to 901.7 and Table 707.3.10. Fire area determination and sprinkler or alarm triggers are not evaluated here. Use the Trigger Finder.',
  'Dwelling unit and sleeping unit separations (Section 420), ambulatory care (422.2), private garages and carports (406.3.2, 406.6.4), live/work units (508.5) and the Section 510 special provisions are not evaluated. They are cited where a table note points to them.',
  'Fire barrier and horizontal assembly construction (Sections 707 and 711, including the mass timber thermal barrier of 508.4.4.1) is not designed or checked.',
  'Group H-1, H-2 and H-3 detached building rules (Table 415.6.5) override this table. Use the Group H Requirements tool. Incidental uses (Section 509) are part of their occupancy and are not mixed occupancies.',
  'Pairs involving a Group answered "unknown" are not evaluated.',
  'The code official decides compliance. This covers the 2021 and 2024 IBC only; amendments will differ.',
];
