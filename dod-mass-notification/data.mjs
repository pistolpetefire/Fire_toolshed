// Is mass notification required? UFC 4-010-01 (12 Dec 2018, Change 3, 24 May 2024), Standard 21 and applicability Sections 1-6 to 1-8. No AI, no network.
export const EDITION = 'UFC 4-010-01 (2018, Change 3, 24 May 2024)';
export const SOURCE = 'UFC 4-010-01, DoD Minimum Antiterrorism Standards for Buildings, 12 December 2018, Change 3 (24 May 2024): Sections 1-6, 1-7, 1-8, 3-22 (Standard 21) and 4-3';
const S1 = 'Project type (Section 1-6)', S2 = 'Occupancy (Section 1-8 and definition of inhabited building)', S3 = 'Exceptions (Section 1-7)';
export const FIELDS = [
  {k:'dodBuilding', s:S1, label:'DoD building, inhabited tenant building on a DoD installation, high occupancy family housing, or DoD expeditionary structure?', t:'tri'},
  {k:'leasedOffInstallation', s:S1, label:'Leased space, or GSA space, not on DoD property?', t:'tri'},
  {k:'newConstruction', s:S1, label:'New construction, or an inhabited addition to an existing building?', t:'tri'},
  {k:'majorInvestment', s:S1, label:'Existing building: renovation, modification, repair, revitalization or restoration costing more than 50% of replacement cost (excluding the added AT costs)?', t:'tri'},
  {k:'changeToInhabited', s:S1, label:'Existing building or portion converted from low occupancy to inhabited?', t:'tri'},
  {k:'purchasedExisting', s:S1, label:'Existing inhabited building purchased by DoD?', t:'tri'},
  {k:'expeditionary', s:S1, label:'Expeditionary structure?', t:'tri'},
  {k:'temporaryUnder7', s:S1, label:'Transitional, temporary or relocatable building in a non-expeditionary environment, intended for seven years or less?', t:'tri'},
  {k:'persons', s:S2, label:'Personnel routinely occupying the building or the portion (count DoD personnel; visitors count only where Section 1-8 says so)', t:'num'},
  {k:'grossSqft', s:S2, label:'Gross area of that building or portion (sq ft)', t:'num'},
  {k:'housingUnits', s:S2, label:'Family housing only: units in the building (leave blank if not family housing)', t:'num'},
  {k:'lowOccHousing', s:S3, label:'Family housing building with 12 units or fewer?', t:'tri'},
  {k:'fisherHouse', s:S3, label:'Fisher house with 24 units or fewer?', t:'tri'},
  {k:'townCenter', s:S3, label:'Town center: retail, health or community services on the first floor and not more than 12 family housing units above (and no other occupancy)?', t:'tri'},
  {k:'enhancedUseLease', s:S3, label:'Facility associated with an enhanced use lease?', t:'tri'},
  {k:'militaryProtective', s:S3, label:'Military protective construction designed to NATO (or equivalent) standards?', t:'tri'},
  {k:'parkingOnly', s:S3, label:'Parking structure with no area that meets the definition of an inhabited building?', t:'tri'},
];
export const NOT_EVALUATED = [
  'This answers one question: is mass notification required (UFC 4-010-01 Standard 21)? How the system is designed is UFC 4-021-01 and, in the 2026 rewrite of UFC 3-600-01, that UFC. It is not applied here.',
  'The other 20 Standards and the antiterrorism recommendations in UFC 4-010-01 are not evaluated.',
  'Section 1-9: DoD, Service and installation antiterrorism authorities may add requirements. Section 1-11: where other criteria are more stringent, the most stringent applies.',
  'Occupancy: Section 1-8 explains when visitors count (gas stations, car care centers, visitor centers, museums, visitor control centers). Non-DoD tenant buildings are counted as if the occupants are DoD personnel. Confirm the count with the installation antiterrorism officer.',
  'Existing building additions: where an addition is 50% or more of the gross area of the existing building, the existing building also complies with the minimum standards for existing buildings (Section 1-6.3). Enter the existing building separately.',
  'UFC 4-010-01 is a living UFC on WBDG. This tool was built from Change 3 (24 May 2024); confirm that no later change exists.',
  'The Service, the DFPE and the installation antiterrorism officer decide compliance and any waiver.',
];
