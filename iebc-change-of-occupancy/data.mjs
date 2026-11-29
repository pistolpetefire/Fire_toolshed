// IEBC 2021 data: hazard-category tables and field list. Short paraphrases only; read the code text itself.
export const EDITION = '2021';
export const GROUPS = ['H','A-1','A-2','A-3','A-4','A-5','B','E','F-1','F-2','I-1','I-2','I-3','I-4','M','R-1','R-2','R-3','R-4-C1','R-4-C2','S-1','S-2','U'];
export const GROUP_LABEL = {'R-4-C1':'R-4 Condition 1','R-4-C2':'R-4 Condition 2'};
// Category 1 = highest hazard. A lower new number than old number = HIGHER hazard (stricter).
const A = ['A-1','A-2','A-3','A-4','A-5'], I = ['I-1','I-2','I-3','I-4'];
function t(map){ const o = {}; for (const [n, gs] of Object.entries(map)) for (const g of gs) o[g] = +n; return o; }
export const TABLES = {
  egress: { section: 'Table 1011.5', title: 'Means of egress hazard categories',
    cat: t({1:['H'], 2:['I-2','I-3','I-4'], 3:[...A,'E','I-1','M','R-1','R-2','R-4-C2'], 4:['B','F-1','R-3','R-4-C1','S-1'], 5:['F-2','S-2','U']}) },
  heightArea: { section: 'Table 1011.6', title: 'Heights and areas hazard categories',
    cat: t({1:['H'], 2:['A-1','A-2','A-3','A-4',...I,'R-1','R-2','R-4-C2'], 3:['E','F-1','S-1','M'], 4:['B','F-2','S-2','A-5','R-3','R-4-C1','U']}) },
  exterior: { section: 'Table 1011.7', title: 'Exterior wall hazard categories',
    cat: t({1:['H'], 2:['F-1','M','S-1'], 3:[...A,'B','E',...I,'R-1','R-2','R-3','R-4-C1','R-4-C2'], 4:['F-2','S-2','U']}) },
};
export const FIELDS = [
  // work
  {k:'alteration', s:'Work', label:'Is there an alteration (construction or renovation other than repair or addition)?', t:'tri'},
  {k:'levelTwoWork', s:'Work', label:'Does the work add or eliminate a door or window, reconfigure or extend a system, or install additional equipment?', t:'tri', note:'Section 603.1. "No" with an alteration means only same-purpose removal and replacement (Level 1).'},
  {k:'levelTwoOnlyNonfixed', s:'Work', label:'Is that work only movement or addition of nonfixed, movable fixtures, cases, racks, counters or partitions not over 5 ft 9 in high?', t:'tri', note:'Section 603.1 exception: such work is not Level 2.'},
  {k:'addition', s:'Work', label:'Is there an addition (more floor area, stories or height)?', t:'tri'},
  {k:'repair', s:'Work', label:'Is there repair (reconstruction, replacement or renewal to maintain or correct damage)?', t:'tri'},
  {k:'historic', s:'Work', label:'Is the building a historic building?', t:'tri'},
  {k:'workAreaSf', s:'Areas', label:'Work area (sq ft)', t:'num', note:'Reconfigured spaces on the construction documents, excluding incidental work and areas of code-required work not initially intended by the owner.'},
  {k:'buildingAreaSf', s:'Areas', label:'Building area (sq ft)', t:'num', note:'Not defined in Section 202 as loaded; use the area basis your AHJ accepts.'},
  // change
  {k:'oldGroup', s:'Change of occupancy', label:'Existing occupancy group', t:'group'},
  {k:'newGroup', s:'Change of occupancy', label:'New occupancy group', t:'group'},
  {k:'classChange', s:'Change of occupancy', label:'Classification changes (use only if you leave the groups blank)', t:'tri'},
  {k:'purposeChange', s:'Change of occupancy', label:'Change in the purpose of, or level of activity within, the building?', t:'tri'},
  {k:'useChange', s:'Change of occupancy', label:'Change of use (same group, different application of code requirements)?', t:'tri'},
  {k:'codeRequiresGreater', s:'Change of occupancy', label:'Does the current IBC require a greater degree of safety, accessibility, structural strength, fire protection, egress, ventilation or sanitation than the existing building has?', t:'tri'},
  {k:'differentThreshold', s:'Change of occupancy', label:'Space-level change where the new use has a different IBC Chapter 9 threshold?', t:'tri'},
  {k:'ch9SprinklerNew', s:'Change of occupancy', label:'Does IBC Chapter 9 require sprinklers for the new occupancy?', t:'tri', note:'Use the Sprinkler & Alarm Trigger Finder.'},
  {k:'ch9AlarmNew', s:'Change of occupancy', label:'Does IBC Chapter 9 require a fire alarm for the new occupancy?', t:'tri', note:'Use the Sprinkler & Alarm Trigger Finder.'},
  {k:'existingAlarm', s:'Change of occupancy', label:'Is there an existing fire alarm system?', t:'tri'},
  {k:'ircDwelling', s:'Change of occupancy', label:'One- or two-family dwelling built under the IRC?', t:'tri'},
  {k:'ircTownhouse', s:'Change of occupancy', label:'Townhouse under the IRC (or separated per IRC R302.2)?', t:'tri'},
  // building
  {k:'stories', s:'Building', label:'Stories above grade plane', t:'num'},
  {k:'occupantLoad', s:'Building', label:'New occupant load', t:'num'},
  {k:'sprinklered', s:'Building', label:'Sprinklered throughout per 903.3.1.1?', t:'tri'},
  {k:'highRisePriorPermit', s:'Building', label:'High-rise built under a previously issued permit?', t:'tri'},
  {k:'lotLine3ft', s:'Building', label:'Group R of 3 stories or less, at least 3 ft from the lot line?', t:'tri'},
  {k:'chemWaste', s:'Building', label:'Will the new use produce chemical wastes?', t:'tri'},
];
export const NOT_EVALUATED = [
  'Section 1011.1 also requires Sections 1002 to 1010 (special use, building elements, fire protection, egress, structural, electrical, mechanical, plumbing, other). Their text is not loaded; only parts of 1009, 1010 and 1011 are.',
  'Sections 1011.5.4 to 1011.5.6 (handrails, guards, emergency escape and rescue openings) are not evaluated.',
  'Chapters 4, 5, 7, 8, 9, 11, 12 and 13 and Section 301.3 are named as routes but their requirements are not loaded.',
  'The seven exceptions to 1011.5.1 and the stairway and shaft exceptions in 1011.8 are listed for review, not applied.',
  'The IBC itself, the IRC, local amendments and AHJ interpretation.',
];
