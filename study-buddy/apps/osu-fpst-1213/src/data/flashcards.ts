import type { Flashcard, UnitId } from '../types';
import { TOP50 } from './top50';

const baseCards: Flashcard[] = [
  { id: 'fc-acr-01', unitId: 'unit-5', tags: ['acronym'], front: 'What does NFPA stand for?', back: 'National Fire Protection Association. Writes model codes/standards and the Fire Protection Handbook. Not the same as SFPE.' },
  { id: 'fc-acr-02', unitId: 'unit-1', tags: ['acronym'], front: 'What does SFPE stand for?', back: 'Society of Fire Protection Engineers. The fire-protection engineering professional society.' },
  { id: 'fc-acr-03', unitId: 'unit-1', tags: ['acronym'], front: 'What does ASSP stand for?', back: 'American Society of Safety Professionals. The safety professional society in the Week 1 reading list.' },
  { id: 'fc-acr-04', unitId: 'unit-1', tags: ['acronym'], front: 'What does BLS stand for?', back: 'Bureau of Labor Statistics. Federal occupational outlook / employment data — not a code body.' },
  { id: 'fc-acr-05', unitId: 'unit-1', tags: ['acronym'], front: 'What does ABET stand for?', back: 'Accreditation Board for Engineering and Technology. Accredits OSU FPSET. That is why the curriculum looks the way it does.' },
  { id: 'fc-acr-06', unitId: 'unit-1', tags: ['acronym'], front: 'What does FPSET stand for?', back: 'Fire Protection and Safety Engineering Technology. The OSU BSET program nickname “West Point of the Fire Service” lives here.' },
  { id: 'fc-acr-07', unitId: 'unit-1', tags: ['acronym'], front: 'What does IFSTA / FPP stand for?', back: 'International Fire Service Training Association / Fire Protection Publications. World-scale fire-service manuals published from the OSU campus.' },
  { id: 'fc-acr-08', unitId: 'unit-1', tags: ['acronym'], front: 'What does FPHB stand for?', back: 'NFPA Fire Protection Handbook. Assigned chapters only: 1-1, 1-3, 1-5, 1-7, 3-1, 3-3 for Exam 1.' },
  { id: 'fc-acr-09', unitId: 'unit-5', tags: ['acronym'], front: 'What does AHJ stand for?', back: 'Authority Having Jurisdiction. Whoever interprets and enforces the adopted code — fire marshal, building official, federal agency, sometimes insurance.' },
  { id: 'fc-acr-10', unitId: 'unit-5', tags: ['acronym'], front: 'What does ICC stand for?', back: 'International Code Council. Publishes IBC, IFC, IRC, IWUIC. Rival model-code family to NFPA.' },
  { id: 'fc-acr-11', unitId: 'unit-5', tags: ['acronym'], front: 'What does IBC stand for?', back: 'International Building Code. ICC model building code. Law only after adoption.' },
  { id: 'fc-acr-12', unitId: 'unit-5', tags: ['acronym'], front: 'What does IFC stand for?', back: 'International Fire Code. ICC model fire code. Pair with IBC.' },
  { id: 'fc-acr-13', unitId: 'unit-5', tags: ['acronym'], front: 'What does IRC stand for?', back: 'International Residential Code. ICC model code for one- and two-family dwellings.' },
  { id: 'fc-acr-14', unitId: 'unit-4', tags: ['acronym'], front: 'What does IWUIC stand for?', back: 'International Wildland-Urban Interface Code. ICC model code aimed at WUI construction and vegetation.' },
  { id: 'fc-acr-15', unitId: 'unit-5', tags: ['acronym'], front: 'What does NFPA 1 stand for?', back: 'Fire Code. NFPA’s model fire code. Do not mix up with 101.' },
  { id: 'fc-acr-16', unitId: 'unit-5', tags: ['acronym'], front: 'What does NFPA 101 stand for?', back: 'Life Safety Code. Means of egress, occupancy, protection features. Not the Fire Code.' },
  { id: 'fc-acr-17', unitId: 'unit-2', tags: ['acronym'], front: 'What does NFPA 13 stand for?', back: 'Standard for the Installation of Sprinkler Systems. Know the name. Design math is later.' },
  { id: 'fc-acr-18', unitId: 'unit-5', tags: ['acronym'], front: 'What does NFPA 70 stand for?', back: 'National Electrical Code (NEC). Electrical installation model code.' },
  { id: 'fc-acr-19', unitId: 'unit-5', tags: ['acronym'], front: 'What does NFPA 72 stand for?', back: 'National Fire Alarm and Signaling Code. Detection and notification. Not 70.' },
  { id: 'fc-acr-20', unitId: 'unit-4', tags: ['acronym'], front: 'What does WUI stand for?', back: 'Wildland–Urban Interface. Where structures meet or intermingle with wildland vegetation.' },
  { id: 'fc-acr-21', unitId: 'unit-6', tags: ['acronym'], front: 'What does NFIRS stand for?', back: 'National Fire Incident Reporting System. How most U.S. fire incident reports become national statistics.' },
  { id: 'fc-acr-22', unitId: 'unit-6', tags: ['acronym'], front: 'What does USFA stand for?', back: 'United States Fire Administration. Federal fire-data / fire-problem home. Confirm how class pairs it with NFIRS.' },
  { id: 'fc-acr-23', unitId: 'unit-2', tags: ['acronym'], front: 'What does NFPA 921 stand for?', back: 'Guide for Fire and Explosion Investigations. Guide — not a code. Only if class named it.' },
  { id: 'fc-v-01', unitId: 'unit-5', tags: ['vocab'], front: 'Code vs standard vs regulation?', back: 'A code can be adopted as law. A standard is a consensus technical document often referenced by a code. A regulation is an adopted legal requirement. A guide is not law by itself.' },
  { id: 'fc-v-02', unitId: 'unit-5', tags: ['vocab'], front: 'When does a model code have the force of law?', back: 'When a jurisdiction adopts it, often with local amendments.' },
  { id: 'fc-v-03', unitId: 'unit-5', tags: ['vocab'], front: 'Who is the AHJ?', back: 'Authority Having Jurisdiction — fire marshal, building official, federal agency, sometimes an insurance engineer.' },
  { id: 'fc-v-04', unitId: 'unit-4', tags: ['vocab'], front: 'Define WUI.', back: 'Wildland–Urban Interface: where structures meet or intermingle with wildland vegetation.' },
  { id: 'fc-v-05', unitId: 'unit-4', tags: ['vocab'], front: 'Three WUI structure-ignition pathways?', back: 'Embers, radiant heat, and direct flame contact.' },
  { id: 'fc-v-06', unitId: 'unit-4', tags: ['vocab'], front: 'What is defensible space?', back: 'Managed vegetation and ignition-resistant details around a structure so it is less likely to ignite.' },
  { id: 'fc-v-07', unitId: 'unit-3', tags: ['vocab'], front: 'Where do most U.S. civilian fire deaths occur?', back: 'Home structure fires. Confirm the class / FPHB 3-1 number.' },
  { id: 'fc-v-08', unitId: 'unit-3', tags: ['vocab'], front: 'Typical leading cause of home fires vs home fire deaths?', back: 'Cooking often leads home fires; smoking often leads home fire deaths. Confirm on slides.' },
  { id: 'fc-v-09', unitId: 'unit-3', tags: ['vocab'], front: 'Long-term U.S. fire-problem trend?', back: 'Incidence and death rate down over decades; remaining problems include older adults and WUI.' },
  { id: 'fc-v-10', unitId: 'unit-6', tags: ['vocab'], front: 'What is NFIRS?', back: 'National Fire Incident Reporting System — local incident reports feeding national statistics.' },
  { id: 'fc-v-11', unitId: 'unit-6', tags: ['vocab'], front: 'Name two limitations of fire data.', back: 'Incomplete reporting and large undetermined-cause buckets. The form cannot answer every research question.' },
  { id: 'fc-v-12', unitId: 'unit-7', tags: ['vocab'], front: 'Prevention tools besides inspection?', back: 'Engineering, education, enforcement, and economic incentives.' },
  { id: 'fc-v-13', unitId: 'unit-7', tags: ['vocab'], front: 'Code-enforcement cycle in order?', back: 'Adopt → plan review → permit → inspect → occupancy → ongoing inspection / violation / abatement.' },
  { id: 'fc-v-14', unitId: 'unit-1', tags: ['vocab'], front: 'Why “West Point of the Fire Service”?', back: 'Horatio Bond, NFPA Chief Engineer, coined it in 1943 after a summer on campus. Do not answer with only “oldest program.”' },
  { id: 'fc-v-15', unitId: 'unit-2', tags: ['vocab'], front: 'Thesis of the history unit?', back: 'Today’s codes and systems were written after specific large-loss events and inventions.' },
  { id: 'fc-v-16', unitId: 'unit-1', tags: ['vocab'], front: 'OA&M to OSU — what and when?', back: 'Oklahoma Agricultural & Mechanical College became Oklahoma State University in 1957. The fire program started at OA&M in 1937 as a two-year A.S.' },
  { id: 'fc-v-17', unitId: 'unit-1', tags: ['vocab'], front: 'When was safety added to the OSU fire program?', back: 'Early 1970s: B.S. in Fire Protection and Safety Engineering Technology ~1972; department name Fire Protection and Safety Technology 1973–2013.' },
  { id: 'fc-v-18', unitId: 'unit-1', tags: ['vocab'], front: 'What were/are the degrees?', back: '1937 two-year A.S. Firemanship Training. Later B.S. / BSET in Fire Protection and Safety Engineering Technology (ABET ETAC). Prefix FIRET → FPST in 1999.' },
  { id: 'fc-v-19', unitId: 'unit-2', tags: ['vocab'], front: 'What is a fire mark?', back: 'Metal plaque on a building showing which insurance company covered it. Private fire companies often fought only their own insureds.' },
  { id: 'fc-v-20', unitId: 'unit-4', tags: ['vocab'], front: 'Interface vs intermix?', back: 'Interface: a defined edge where development meets wildland. Intermix: homes scattered through wildland fuels. Both are WUI.' },
  { id: 'fc-v-21', unitId: 'unit-5', tags: ['vocab'], front: 'Prescriptive vs performance-based code?', back: 'Prescriptive tells you how (sizes, materials, spacing). Performance tells you the required outcome and you show how you meet it.' },
  { id: 'fc-v-22', unitId: 'unit-7', tags: ['vocab'], front: 'What is a red tag? What is a certificate of occupancy?', back: 'Red tag: impaired / do-not-use equipment or system. Certificate of occupancy: AHJ document that the building may be occupied.' },
  { id: 'fc-v-23', unitId: 'unit-3', tags: ['vocab'], front: 'What was America Burning?', back: '1973 National Commission on Fire Prevention and Control report. Pushed prevention, USFA, and treating fire as a national problem — not only suppression.' },
  { id: 'fc-v-24', unitId: 'unit-7', tags: ['vocab'], front: 'What does EDITH stand for?', back: 'Exit Drills In The Home.' },
  { id: 'fc-fire-01', unitId: 'unit-2', tags: ['history'], front: 'Great Chicago Fire — year, what kind of fire, code lesson?', back: '1871 Chicago. Wooden-city conflagration (~300 dead). Same day as Peshtigo. Led to fire limits, fire-resistive construction, water supply / building codes.' },
  { id: 'fc-fire-02', unitId: 'unit-2', tags: ['history'], front: 'Peshtigo — year, why it matters vs Chicago?', back: '1871 Wisconsin, same day as Chicago. Deadliest U.S. wildfire (~1,200–2,500). Logging town + slash. WUI lesson, not downtown building codes.' },
  { id: 'fc-fire-03', unitId: 'unit-2', tags: ['history'], front: 'Iroquois Theatre — year, what killed people, code change?', back: '1903 Chicago theatre. Asbestos curtain failed; unmarked/blocked exits; ~600 dead. Exit lighting, panic hardware, occupancy, fire curtains.' },
  { id: 'fc-fire-04', unitId: 'unit-2', tags: ['history'], front: 'Triangle Shirtwaist — year, ignition, life loss, codes?', back: '1911 NYC garment factory. Scrap/smoking; locked doors and failed fire escape; 146 dead. Factory laws, unlocked exits, sprinklers, drills.' },
  { id: 'fc-fire-05', unitId: 'unit-2', tags: ['history'], front: 'Cocoanut Grove — year, building, what jammed, codes?', back: '1942 Boston nightclub. Combustible décor, overcrowding, revolving door jammed, hidden exits; ~492 dead. Interior finish, exit capacity, revolving-door rules.' },
  { id: 'fc-fire-06', unitId: 'unit-2', tags: ['history'], front: 'Beverly Hills Supper Club — year, location, lesson?', back: '1977 Southgate, Kentucky nightclub. Electrical + overcrowding, delayed alarm, no sprinklers; 165 dead. Assembly sprinklers and occupant notification.' },
  { id: 'fc-fire-07', unitId: 'unit-2', tags: ['history'], front: 'Station Nightclub — year, ignition, codes?', back: '2003 West Warwick, Rhode Island. Pyrotechnics ignited polyurethane foam; no sprinklers; 100 dead. NFPA 101 nightclub sprinklers, foam limits, crowd managers, pyro permits.' },
];

const finalCards: Flashcard[] = TOP50.map((t) => ({
  id: `fc-top-${t.n}`,
  unitId: t.unitId,
  tags: ['final'],
  front: `${t.title}: what is it and why does it matter?`,
  back: `${t.what} ${t.why} Limits: ${t.limits}`,
}));

export const builtInFlashcards: Flashcard[] = [...baseCards, ...finalCards];

export function getFlashcardsForUnit(unitId: UnitId, extras: Flashcard[] = []): Flashcard[] {
  return [...builtInFlashcards, ...extras].filter((c) => c.unitId === unitId);
}

export function unitFlashcardCount(unitId: UnitId): number {
  return builtInFlashcards.filter((c) => c.unitId === unitId).length;
}
