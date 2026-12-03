// DoD fire protection design analysis checklist. UFC 3-600-01. No AI, no network. Every line below was read from the UFC text kept in code-library/ufc.
// Two criteria bases, chosen by the user:
//  ufc2016: UFC 3-600-01 (8 Aug 2016, Change 6, 6 May 2021), paragraph 1-7. Mandatory ("must"). 23 items (a to w).
//  ufc2026: UFC 3-600-01 as reformed 4 May 2026 plus UFS 3-600-01 (12 Jun 2026) 2-1.1. The UFC now only says the analysis must address the project's
//           fire protection requirements; the item list moved to the UFS, which is For Information Only. 22 bullets.
export const EDITION = 'UFC 3-600-01 (2016, Change 6) or UFC 3-600-01 (2026)* with UFS 3-600-01 (12 Jun 2026)';
export const SOURCE = 'UFC 3-600-01 8 Aug 2016 Change 6 (6 May 2021) paragraphs 1-7 to 1-10; UFC 3-600-01 change summary 4 May 2026 (Chapter 2); UFS 3-600-01, 12 June 2026, 2-1.1 and 2-1.2';
export const LAST_CONFIRMED = '*Last confirmed against the UFC change summary dated 4 May 2026 and UFS 3-600-01 dated 12 June 2026. UFC 3-600-01 is now a living web document with no PDF: check the live version.';
export const BASES = {
  ufc2016: {label: 'UFC 3-600-01 (2016, Change 6): mandatory checklist, items a to w', short: '2016 C6', binding: true,
    note: 'Paragraph 1-7 says the design analysis "must" discuss these items where applicable (required vs. provided).'},
  ufc2026: {label: 'UFC 3-600-01 (2026)* with UFS 3-600-01 (12 Jun 2026): advisory checklist', short: '2026*', binding: false,
    note: 'The 2026 UFC deleted the item checklist. The UFS list is For Information Only and binds only if the contract says so. The UFC itself requires the analysis to address the fire protection requirements of the project.'}
};
export const SERVICES = ['Army', 'Navy', 'Air Force', 'Marine Corps', 'Other DoD'];
// Header and gating facts. t: text, tri (yes/no/unknown), sel (select), area.
export const FIELDS = [
  {k: 'basis', s: 'Project and criteria basis', label: 'Criteria basis (use the one your contract names)', t: 'sel', opts: [['ufc2016', BASES.ufc2016.label], ['ufc2026', BASES.ufc2026.label]]},
  {k: 'projectName', s: 'Project and criteria basis', label: 'Project name', t: 'text'},
  {k: 'location', s: 'Project and criteria basis', label: 'Installation and location', t: 'text'},
  {k: 'service', s: 'Project and criteria basis', label: 'Service', t: 'sel', opts: SERVICES.map(x => [x, x])},
  {k: 'phase', s: 'Project and criteria basis', label: 'Submission this analysis is for', t: 'sel', opts: [['initial', 'Initial design submission'], ['final', 'Final design submission (100 percent)']]},
  {k: 'delivery', s: 'Project and criteria basis', label: 'Delivery method', t: 'sel', opts: [['dbb', 'Design-bid-build'], ['db', 'Design-build']]},
  {k: 'qfpeName', s: 'Project and criteria basis', label: 'QFPE (name and license state)', t: 'text'},
  {k: 'dfpeName', s: 'Project and criteria basis', label: 'DFPE / CFPE (name)', t: 'text'},
  {k: 'qfpeEngaged', s: 'Project and criteria basis', label: 'Is a QFPE engaged for design, construction and testing? (Major Projects require one)', t: 'tri'},
  {k: 'outsideUS', s: 'Facts that switch checklist lines on or off', label: 'Is the project outside the United States and its territories and possessions?', t: 'tri'},
  {k: 'integrated', s: 'Facts that switch checklist lines on or off', label: 'Do multiple systems across multiple trades rely on an integrated operation to perform the desired result?', t: 'tri'},
  {k: 'hazmat', s: 'Facts that switch checklist lines on or off', label: 'Are there hazardous materials, lithium batteries, flammable or combustible liquids, or industrial processes?', t: 'tri'},
  {k: 'perfBased', s: 'Facts that switch checklist lines on or off', label: 'Is performance-based fire safety design used anywhere on the project?', t: 'tri'},
  {k: 'perfAuthorized', s: 'Facts that switch checklist lines on or off', label: 'If so, has the CFPE authorized it?', t: 'tri'},
  {k: 'exemptions', s: 'Facts that switch checklist lines on or off', label: 'Are any exemptions to UFC criteria being requested or already approved?', t: 'tri'},
  {k: 'addition', s: 'Is it a Major Project?', label: 'Adding to an existing Facility?', t: 'tri'},
  {k: 'half', s: 'Is it a Major Project?', label: 'Work to a facility that is 50 percent or more of the total floor area of an existing Facility?', t: 'tri'},
  {k: 'newFacility', s: 'Is it a Major Project?', label: 'Design or construction of a new Facility?', t: 'tri'},
  {k: 'workOver5000', s: 'Is it a Major Project?', label: 'New installation or work over 5,000 sq ft of floor area that involves fire barriers or fire-rated construction, life safety systems, modifying, moving or adding 20 or more sprinklers, fire alarm or detection, or fire suppression?', t: 'tri'},
  {k: 'hvacOver5000', s: 'Is it a Major Project?', label: 'New or existing HVAC work that removes or installs duct through fire-rated or smoke partitions or barriers, or interconnected plenums, serving over 5,000 sq ft?', t: 'tri'},
  {k: 'dfpeWaives', s: 'Is it a Major Project?', label: 'Has the DFPE directed that this project, with little or no fire protection considerations, does not need a design analysis or life safety plans?', t: 'tri'}
];
const L = (t, u) => [t, u];
// Design analysis lines, in UFS 2-1.1 order. a2016 = letter in the 2016 list (null = not in it). u = UFS bullet (null = not in it).
// gate: null (always where applicable) or a header key the line depends on.
export const ITEMS = [
  {k: 'codes', t: 'Codes and standards', a: 'a', u: 1, text: 'All fire protection and life safety codes and standards that apply, with the edition. Includes Host Nation requirements.', links: [L('Code library', '../code-library/')]},
  {k: 'bldg', t: 'Building code analysis', a: 'b', u: 2, text: 'Type of construction, height and area limits, building separation, exposure protection and similar.', links: [L('Height and Area', '../height-area/')]},
  {k: 'occ', t: 'Occupancy classification (IBC and NFPA 101)', a: 'c', u: 3, text: 'Classify the occupancy under both the IBC and NFPA 101.', links: [L('Occupancy Separations', '../occupancy-separations/')]},
  {k: 'barriers', t: 'Fire walls, barriers, partitions, smoke barriers, compartmentation, special hazards', a: 'd', u: 4, text: 'Requirements for fire walls, fire barriers, fire partitions, smoke barriers and smoke partitions, compartmentation and special hazard protection, horizontal and vertical, with the fire resistance rating.', links: [L('Fire Resistance Ratings', '../fire-resistance-ratings/')]},
  {k: 'penetrations', t: 'Protection of penetrations and openings', a: 'e', u: 5, text: 'Protection of horizontal and vertical penetrations and openings, with the fire resistance rating.', links: [L('Rated Wall Openings', '../rated-wall-opening-screener/')]},
  {k: 'hazSep', t: 'Separation from hazards (NFPA 101)', a: 'f', u: 6, text: 'Separation from hazards per NFPA 101.', links: [L('Incidental Uses', '../incidental-uses/')]},
  {k: 'finish', t: 'Interior finish ratings', a: 'g', u: 7, text: 'Interior finish ratings.', links: []},
  {k: 'egress', t: 'Means of egress', a: 'h', u: 8, text: 'Occupant load, exit capacity, exit width, travel distance, common path of travel, dead-end corridors, use of suites and similar. Required vs. provided. For UFC facilities the UFC 3-600-01 Table 10-1 occupant load factors take precedence.', links: [L('Occupant Egress', '../occupant-egress/'), L('Travel Distance', '../travel-distance/')]},
  {k: 'water', t: 'Water supplies, distribution, hydrants, fire flow', a: 'i', u: 9, text: 'Water supplies, water distribution, location of fire hydrants and fire flow calculations. (Site layout drawings belong to the future Site Compliance app.)', links: [L('Water Supply', '../water-supply/'), L('Fire Flow', '../fire-flow/')]},
  {k: 'fdc', t: 'Fire department connections (FDC)', a: 'j', u: 10, text: 'Location of fire department connections.', links: []},
  {k: 'piv', t: 'Post indicator valves and isolation valves', a: 'k', u: 11, text: 'Location of post indicator valves and other control or isolation valves.', links: []},
  {k: 'suppression', t: 'Automatic sprinkler and suppression systems', a: 'l', u: 12, text: 'Analysis of automatic sprinkler and suppression systems and the protected areas, with the calculations that set system performance, such as hydraulic analysis of water demand or agent concentration and quantity.', links: [L('Sprinkler System Estimator', '../sprinkler-system-estimator/'), L('Fire Pump Sizer', '../fire-pump-sizer/')]},
  {k: 'standpipe', t: 'Standpipe systems', a: 'm', u: 13, text: 'Standpipe systems.', links: [L('Standpipe Calc', '../standpipe-calc/')]},
  {k: 'extinguishers', t: 'Portable fire extinguishers', a: 'n', u: 14, text: 'Portable fire extinguishers.', links: []},
  {k: 'detection', t: 'Fire detection', a: 'o', u: 15, text: 'The type of detection and the type and location of detectors.', links: [L('DoD Fire Alarm', '../dod-fire-alarm/')], tool: 'fireAlarm'},
  {k: 'alarm', t: 'Fire alarm system and mass notification', a: 'p', u: 16, text: 'The type of alarm system, location of the fire alarm equipment, and mass notification.', links: [L('DoD Fire Alarm', '../dod-fire-alarm/'), L('DoD Mass Notification', '../dod-mass-notification/'), L('FA Power Extenders', '../fa-power-extenders/')], tool: 'fireAlarm+mns'},
  {k: 'hazmat', t: 'Hazardous materials, lithium batteries, flammable and combustible liquids, industrial processes', a: null, u: 17, gate: 'hazmat', text: 'Location of hazardous materials, lithium batteries, flammable and combustible liquids, industrial processes and similar materials and processes. (In the 2016 list this appears only on the life safety plans.)', links: [L('Hazardous Materials', '../hazardous-materials/')]},
  {k: 'smoke', t: 'Smoke management or control', a: 'q', u: 18, text: 'Smoke management or control methods.', links: [L('Smoke and Heat Removal', '../smoke-heat-removal-screener/')]},
  {k: 'fars', t: 'Connection to the base fire alarm reporting system', a: 'r', u: 19, text: 'Connection to, and description of, the base fire alarm reporting system.', links: []},
  {k: 'security', t: 'Security and antiterrorism coordination, installation mass notification', a: 's', u: 20, text: 'Coordination with security and antiterrorism requirements, including connection to the installation-wide mass notification system.', links: [L('DoD Mass Notification', '../dod-mass-notification/')], tool: 'mns'},
  {k: 'fdAccess', t: 'Fire department access', a: 't', u: 21, text: 'Fire department access. (Site layout drawings belong to the future Site Compliance app.)', links: []},
  {k: 'equiv', t: 'Approved equivalencies', a: 'u', u: 22, text: 'Approved equivalencies. Record each one in the equivalency register below.', links: []},
  {k: 'hostNation', t: 'Projects outside the United States: code and criteria conflicts', a: 'v', u: null, gate: 'outsideUS', text: 'Identify code and criteria conflicts and the approved design solutions or equivalencies to DoD or Host Nation criteria needed to resolve them. The analysis must also identify the cost impact.', links: []},
  {k: 'integrated', t: 'Integrated performance verification and testing plan', a: 'w', u: null, gate: 'integrated', text: 'An initial, or draft, integrated performance verification and testing plan where multiple systems across multiple trades rely on an integrated operation.', links: []}
];
// Life safety plans (same seven items in both bases).
export const LIFE_SAFETY = [
  {k: 'ls1', t: 'All design analysis provisions on a separate code summary sheet', text: 'Every minimum provision in the design analysis list, repeated on a separate code summary sheet.'},
  {k: 'ls2', t: 'Capacity and number of occupants at each major egress component', text: 'Stairs, stair doors, exterior doors and assembly exit doors.'},
  {k: 'ls3', t: 'Travel distance, dead-end, common path, accessible means of egress', text: 'Maximum travel distance, dead-end corridor, common path of travel, accessible means of egress and exit components for each floor and occupancy classification. Where suites are used, show type, location, area and arrangement.'},
  {k: 'ls4', t: 'Occupancy classification and occupant load of each room or area (IBC and NFPA)', text: 'On the drawings or in a table. Similar occupancies can be grouped for occupant load calculations.'},
  {k: 'ls5', t: 'Location and rating of fire walls, barriers, partitions, smoke barriers', text: 'Horizontal and vertical. Barriers needing fire-rated supporting construction must be identified for coordination with the structural design.'},
  {k: 'ls6', t: 'Hazardous materials storage, handling and use above the maximum allowable quantities', text: 'Locations of storage, handling and use that exceed the MAQs.'},
  {k: 'ls7', t: 'Structural fireproofing locations and ratings', text: 'Where structural fireproofing is and its rating.'}
];
// Submittal package lines. only: basis list the line is verified for; phase: when it applies.
export const PACKAGE = [
  {k: 'pDA', t: 'Fire protection design analysis, separate from other disciplines', phase: 'both', refs: {ufc2016: '1-7, Fire Protection Design Analysis and Life Safety Plans', ufc2026: 'UFC 3-600-01 (2026) 2-2.3 per the 4 May 2026 change summary'}, text: 'Submitted with the initial design submission, separate from other disciplines.'},
  {k: 'pLS', t: 'Life safety plans, separate from other disciplines', phase: 'both', refs: {ufc2016: '1-7, Fire Protection Design Analysis and Life Safety Plans', ufc2026: 'UFC 3-600-01 (2026) 2-2.3; UFS 2-1.2.1'}, text: 'Submitted with the initial design submission, separate from other disciplines.'},
  {k: 'pSheet', t: 'Code compliance summary sheet (general sheet)', phase: 'both', refs: {ufc2016: '1-7, Code Compliance Summary Sheet', ufc2026: 'UFS 2-1.2.1, Code Compliance General Sheet'}, text: 'The building code and life safety code analyses, calling out any approved criteria exemptions. For projects outside the United States, the code and criteria conflicts and proposed solutions.'},
  {k: 'pSite', t: 'Code compliance site plan (reviewed in the Site Compliance tool)', phase: 'both', refs: {ufc2016: '1-7, Code Compliance Site Plan (items a to l)', ufc2026: 'UFS 2-1.5.2'}, text: 'The site plan is built in Revit and reviewed in the Site Compliance tool from a to-scale PDF print (12 items, lane width, hydrant and FDC distances). Load its saved review above to see the result here, then mark the status.'},
  {k: 'pHyd', t: 'Preliminary hydraulic analysis', phase: 'both', refs: {ufc2016: '1-7, Preliminary Hydraulic Analysis', ufc2026: 'UFC 3-600-01 (2026) 2-2.5 per the 4 May 2026 change summary'}, text: {ufc2016: 'Shows that the water supply meets the fire, domestic and industrial demand. Includes the minimum required capacity, flow rate and pressure, with assumptions defined and referenced, and a graph of Fire Water Demand against the available supply. For design-build, prepare it before the request for proposal is advertised.', ufc2026: 'The QFPE prepares an analysis showing that the water supply satisfies the demands, with a flow test per NFPA 291.'}},
  {k: 'pSeal', t: 'Final design analysis and life safety plans signed and sealed by the QFPE', phase: 'final', refs: {ufc2016: '1-7, Fire Protection Design Analysis and Life Safety Plans', ufc2026: 'UFC 3-600-01 (2026) 2-2.6 per the 4 May 2026 change summary'}, text: 'Signature and professional seal of the QFPE.'},
  {k: 'pQfpeReview', t: 'QFPE written review of the 100 percent drawings and specifications', phase: 'final', refs: {ufc2016: '1-7, Final Design Submission', ufc2026: 'UFC 3-600-01 (2026) 2-2.6 per the 4 May 2026 change summary'}, text: {ufc2016: 'The QFPE reviews the complete 100 percent drawings and specifications (all disciplines) and documents in writing that the design complies with this UFC and the applicable criteria. Verifies every design analysis item is correctly shown on the drawings and in the specifications. Lists approved equivalencies and deviations. Signed and sealed, as part of the design analysis.', ufc2026: 'The final submission should include verification of the design analysis items, a list of approved equivalencies or deviations, and the QFPE signature and seal ("should include" in 2026; "must" in 2016).'}},
  {k: 'pHost', t: 'Host Nation code compliance certification', phase: 'both', only: 'ufc2016', gate: 'outsideUS', refs: {ufc2016: '1-7, Host Nation'}, text: 'Prepared by a Host Nation fire protection consultant. For each conflict: the item, a translation of the Host Nation requirement into English, the recommended resolution, and the added cost of the engineering and the construction. Not found in the 2026 sources read: check the live UFC.'}
];
// Equivalency register: written request contents required by 1-8 (2016). Approval authority differs by basis.
export const EQUIV_REQUIRES = ['justification', 'hazardAnalysis', 'compensating', 'costFirst', 'costLife', 'criteriaUsed'];
export const EQUIV_LABELS = {justification: 'Written justification for the deviation', hazardAnalysis: 'Hazard analysis', compensating: 'Compensatory features', costFirst: 'Comparative first cost', costLife: 'Comparative life cycle cost', criteriaUsed: 'Criteria used'};
export const APPROVER = {ufc2016: 'the CFPE (1-8)', ufc2026: 'the AHJ in collaboration with the CFPE (2-3, per the 4 May 2026 change summary)'};
export const NOT_EVALUATED = [
  'Whether the required and provided values you type are correct. The app tracks that they are stated and linked to a source. It does not check engineering.',
  'The Code Compliance Site Plan checklist (planned as a separate Site Compliance app). Only its status is tracked here.',
  'Technical criteria in UFC 3-600-01 beyond Sections 9-18, 9-19 (DoD Fire Alarm tool) and the mass notification trigger (UFC 4-010-01 tool). The other chapters are not evaluated.',
  'The 2026 UFC text itself. The 2026 basis relies on the 4 May 2026 change summary and the 12 June 2026 UFS, which are summaries. Read the live UFC.',
  'Revit room schedule import and occupant load roll-up. Use the Occupant Egress tool and enter its result under Means of egress.',
  'Contract-specific requirements, Service supplements (Army ER 1110-345-700, Navy FC 1-300-09N) and local DFPE direction.'
];
