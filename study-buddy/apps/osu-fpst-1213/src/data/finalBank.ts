import type { MCQuestion, UnitId } from '../types';
import type { Row } from './final/types';
import { rowsA } from './final/bankWeeks1to5';
import { rowsB } from './final/bankFireScience';
import { rowsC } from './final/bankMaterials';
import { rowsD } from './final/bankSafety';
import { rowsE } from './final/bankLifeBuilding';
import { rowsF } from './final/bankSystems';
import { rowsG } from './final/bankKeyTerms';
import { rowsH } from './final/bankScenarios';

/**
 * Reading groups from the F26 final review. Topic names follow the course outline;
 * the handbook text itself was not available when the questions were written.
 */
export const READINGS: { key: string; label: string; weeks: '1-5' | '6-10' | '11-15'; unitId: UnitId }[] = [
  { key: '1-1', label: 'FPH 1-1* · Fire & life safety', weeks: '1-5', unitId: 'unit-1' },
  { key: '1-3', label: 'FPH 1-3 · Codes and standards', weeks: '1-5', unitId: 'unit-5' },
  { key: '1-5', label: 'FPH 1-5* · Prevention and enforcement', weeks: '1-5', unitId: 'unit-7' },
  { key: '1-7', label: 'FPH 1-7 · Wildland / WUI', weeks: '1-5', unitId: 'unit-4' },
  { key: '3-1', label: 'FPH 3-1 · The fire problem', weeks: '1-5', unitId: 'unit-3' },
  { key: '3-3', label: 'FPH 3-3 · Fire data', weeks: '1-5', unitId: 'unit-6' },
  { key: 'History', label: 'History and historical fires', weeks: '1-5', unitId: 'unit-2' },
  { key: 'Enforcement', label: 'Enforcement and organizations', weeks: '1-5', unitId: 'unit-7' },
  { key: 'Safety Ch1', label: 'Canvas · History of safety', weeks: '6-10', unitId: 'unit-8' },
  { key: 'HazRec', label: 'Canvas · Hazard recognition and control', weeks: '6-10', unitId: 'unit-9' },
  { key: 'OSHA', label: 'OSHA', weeks: '6-10', unitId: 'unit-8' },
  { key: 'HazCom', label: 'Hazard communication, SDS, pictograms', weeks: '6-10', unitId: 'unit-11' },
  { key: '2-1', label: 'FPH 2-1 · Chemistry and physics of fire', weeks: '6-10', unitId: 'unit-10' },
  { key: '2-2', label: 'FPH 2-2 · Fire configuration, plumes', weeks: '6-10', unitId: 'unit-10' },
  { key: '2-3', label: 'FPH 2-3* · Products of combustion', weeks: '6-10', unitId: 'unit-10' },
  { key: '2-4', label: 'FPH 2-4 · Compartment fires', weeks: '6-10', unitId: 'unit-10' },
  { key: '2-8', label: 'FPH 2-8 · Explosions', weeks: '6-10', unitId: 'unit-10' },
  { key: '3-6', label: 'FPH 3-6* · Risk analysis methods', weeks: '6-10', unitId: 'unit-9' },
  { key: '6-1', label: 'FPH 6-1 · Fire hazards of materials', weeks: '6-10', unitId: 'unit-11' },
  { key: '6-9', label: 'FPH 6-9 · Dusts', weeks: '6-10', unitId: 'unit-11' },
  { key: '6-10', label: 'FPH 6-10 · Metals', weeks: '6-10', unitId: 'unit-11' },
  { key: '6-11', label: 'FPH 6-11 · Gases', weeks: '6-10', unitId: 'unit-11' },
  { key: '6-13', label: 'FPH 6-13 · Ignitible liquids', weeks: '6-10', unitId: 'unit-11' },
  { key: '6-18', label: 'FPH 6-18* · Oxidizers', weeks: '6-10', unitId: 'unit-11' },
  { key: '7-1', label: 'FPH 7-1* · Solid fuel storage', weeks: '6-10', unitId: 'unit-11' },
  { key: '7-2', label: 'FPH 7-2 · Liquid storage', weeks: '6-10', unitId: 'unit-11' },
  { key: '7-3', label: 'FPH 7-3 · Gas storage', weeks: '6-10', unitId: 'unit-11' },
  { key: '7-4', label: 'FPH 7-4* · Chemical storage', weeks: '6-10', unitId: 'unit-11' },
  { key: '14-8', label: 'FPH 14-8* · Gas detection', weeks: '6-10', unitId: 'unit-15' },
  { key: '2-5', label: 'FPH 2-5 · Fire containment', weeks: '11-15', unitId: 'unit-15' },
  { key: '2-6', label: 'FPH 2-6 · Fire detection basics', weeks: '11-15', unitId: 'unit-15' },
  { key: '2-7', label: 'FPH 2-7* · Extinguishment', weeks: '11-15', unitId: 'unit-15' },
  { key: '3-5', label: 'FPH 3-5* · Fire hazard analysis', weeks: '11-15', unitId: 'unit-9' },
  { key: '4-1', label: 'FPH 4-1 · Human behavior in fire', weeks: '11-15', unitId: 'unit-12' },
  { key: '20-1', label: 'FPH 20-1 · Assessing life safety', weeks: '11-15', unitId: 'unit-12' },
  { key: 'Occupancy', label: 'Occupancy types', weeks: '11-15', unitId: 'unit-13' },
  { key: 'Construction', label: 'Construction types', weeks: '11-15', unitId: 'unit-13' },
  { key: 'Components', label: 'Building components and walls', weeks: '11-15', unitId: 'unit-13' },
  { key: 'Egress', label: 'Canvas Ch7 · Means of egress', weeks: '11-15', unitId: 'unit-13' },
  { key: '18-1', label: 'FPH 18-1 · Confinement, doors, finish', weeks: '11-15', unitId: 'unit-13' },
  { key: '19-2', label: 'FPH 19-2 · Structural integrity', weeks: '11-15', unitId: 'unit-13' },
  { key: '11-2', label: 'FPH 11-2 · Housekeeping', weeks: '11-15', unitId: 'unit-14' },
  { key: '11-4', label: 'FPH 11-4 · Construction-site fires', weeks: '11-15', unitId: 'unit-14' },
  { key: '11-5', label: 'FPH 11-5 · Hot work', weeks: '11-15', unitId: 'unit-14' },
  { key: 'Audit', label: 'Inspections and audits', weeks: '11-15', unitId: 'unit-14' },
  { key: 'COPE', label: 'COPE', weeks: '11-15', unitId: 'unit-14' },
  { key: 'Risk', label: 'Risk basics', weeks: '6-10', unitId: 'unit-9' },
  { key: '14-1', label: 'FPH 14-1* · Alarm systems', weeks: '11-15', unitId: 'unit-15' },
  { key: '14-2', label: 'FPH 14-2* · Detectors', weeks: '11-15', unitId: 'unit-15' },
  { key: '16-1', label: 'FPH 16-1 · Sprinkler performance', weeks: '11-15', unitId: 'unit-15' },
  { key: '16-2', label: 'FPH 16-2 · Sprinklers', weeks: '11-15', unitId: 'unit-15' },
  { key: '16-3', label: 'FPH 16-3 · Sprinkler systems', weeks: '11-15', unitId: 'unit-15' },
];

export const finalRows: Row[] = [...rowsA, ...rowsB, ...rowsC, ...rowsD, ...rowsE, ...rowsF, ...rowsG, ...rowsH];

/** Option order is [best, close, throwaway, throwaway]; it is shuffled when a deck is built. */
export const finalQuestions: MCQuestion[] = finalRows.map((r, i) => {
  const [reading, prompt, best, close, junk1, junk2, why] = r;
  const meta = READINGS.find((x) => x.key === reading);
  return {
    id: `fx-${String(i + 1).padStart(3, '0')}`,
    type: 'multiple-choice',
    unitId: meta?.unitId ?? 'unit-16',
    reading,
    prompt,
    options: [best, close, junk1, junk2],
    correctIndex: 0,
    explanation: why,
  };
});
