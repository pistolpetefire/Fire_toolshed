// Fire alarm system features, 2024 IFC Sections 907.3 to 907.10. No AI, no network. Blank = unknown, never zero or "no".
import {EDITION, SOURCE, GROUPS, FIELDS, NOT_EVALUATED} from './data.mjs';
export {EDITION, SOURCE, GROUPS, FIELDS, NOT_EVALUATED};
const tri = v => v === true || v === 'yes' ? true : v === false || v === 'no' ? false : null;
const num = v => (v === '' || v == null || !Number.isFinite(+v)) ? null : +v;
const any3 = a => a.includes(true) ? true : a.every(x => x === false) ? false : null;
const all3 = a => a.includes(false) ? false : a.every(x => x === true) ? true : null;
const not3 = x => x === null ? null : !x;
const ST = {true: 'APPLIES', false: 'DOES_NOT_APPLY', null: 'UNRESOLVED'};
const st = t => ST[t];
const ex = (text, t) => ({text, state: t === true ? 'MET' : t === false ? 'NOT_MET' : 'UNKNOWN'});

// Table 907.5.2.3.2: visible alarms in sleeping accommodations (Groups I-1 and R-1).
export function visibleAlarmCount(n) {
  if (n == null) return null;
  if (n < 6) return {text: 'The table starts at 6 sleeping units; there is no row for fewer.', count: null};
  const rows = [[25, 2], [50, 4], [75, 7], [100, 9], [150, 12], [200, 14], [300, 17], [400, 20], [500, 22]];
  for (const [max, c] of rows) if (n <= max) return {text: `${c} sleeping accommodations with visible alarms.`, count: c};
  if (n <= 1000) return {text: `5 percent of the total, which is ${n * 0.05} for ${n} units (rounding is not stated in the table).`, count: null, exact: n * 0.05};
  const over = n - 1000;
  return {text: `50 plus 3 for each 100 over 1,000: ${50 + 3 * (over / 100)} for ${n} units, counting ${over / 100} hundreds (a part-hundred is not addressed in the table).`, count: null, exact: 50 + 3 * (over / 100)};
}

export function evaluate(input = {}) {
  const errors = [], i = input;
  const ed = String(i.edition || EDITION);
  if (ed !== EDITION) errors.push(`Edition "${ed}" is not loaded. Only the 2024 IFC is available.`);
  const out = {edition: EDITION, source: SOURCE, errors, provisions: [], notEvaluated: NOT_EVALUATED, visibleAlarms: null};
  if (errors.length) return out;
  const alarm = tri(i.alarmRequired), manual = tri(i.manualRequired), spr = tri(i.sprinklered), sup = tri(i.supervisedStation);
  const g = GROUPS.includes(i.occGroup) ? i.occGroup : null;
  const sleepGrp = g == null ? null : ['R-1', 'R-2', 'I-1'].includes(g);
  const stories = num(i.stories), area = num(i.floorAreaSf), hr = tri(i.highRise);
  const evacs = tri(i.evacsRequired), fsf = tri(i.fsfDetectors), i2 = tri(i.i2c2Exception2);
  const P = out.provisions;
  const add = (id, section, title, t, detail, extra = {}) => {
    const {exemptWhen, finding, ...rest} = extra; let status = st(t);
    if (status === 'APPLIES' && exemptWhen === true) status = 'EXEMPT';
    P.push({id, section, title, status, detail, ...(finding ? {finding} : {}), ...rest});
  };

  // 907.3 Fire safety functions
  add('fa-907-3', '907.3', 'Fire safety function detectors', fsf, 'Automatic detectors that perform fire safety functions connect to the fire alarm control unit where a system is required by 907.2. On actuation they perform the function and activate the alarm notification appliances or a visible and audible supervisory signal at a constantly attended location. Where there is no fire alarm system, they run on normal power and perform the function. Detector locations follow NFPA 72.');
  add('fa-907-3-1', '907.3.1', 'Duct smoke detectors', tri(i.ductDetectors), 'Duct detectors are listed for the duct air velocity, temperature and humidity. They connect to the control unit where a system is required, give a visible and audible supervisory signal at a constantly attended location, and perform the fire safety function. Where a supervising station monitors the facility, they report as supervisory only, not as a fire alarm. They never replace required open-area detection.',
    {exceptions: [ex('Duct detectors activate the building notification appliances (no supervisory signal needed)', tri(i.ductActivatesNotification)), ex('No fire alarm system required: a visible and audible signal in an approved location, and trouble labeled as air duct detector trouble', not3(alarm))]});
  add('fa-907-3-2', '907.3.2', 'Special locking systems', tri(i.specialLocking), 'Where special locking is installed on egress doors under IBC 1010.2.12 or 1010.2.13, an automatic detection system is installed as that section requires.');
  add('fa-907-3-3', '907.3.3', 'Elevator emergency operation', tri(i.elevatorRecall), 'Detectors for elevator emergency operation are installed to ASME A17.1/CSA B44 and NFPA 72.');
  add('fa-907-3-4', '907.3.4', 'Wiring for fire safety functions', fsf, 'Wiring to the auxiliary devices and equipment that carry out the fire safety functions is monitored for integrity per NFPA 72.');

  // 907.4 Initiating devices
  add('fa-907-4', '907.4', 'Initiating devices', alarm, 'Occupant notification is started by one or more of: manual fire alarm boxes, automatic fire detectors, sprinkler waterflow devices, or automatic fire-extinguishing systems.');
  add('fa-907-4-1', '907.4.1', 'Protection of the fire alarm control unit', all3([alarm, tri(i.facuNotContinuouslyOccupied)]), 'In areas that are not continuously occupied, one smoke detector is placed at each fire alarm control unit, notification appliance circuit power extender and supervising station transmitter. Exception: a heat detector where ambient conditions prohibit a smoke detector.');
  const mt = manual;
  add('fa-907-4-2-1', '907.4.2.1', 'Manual box location', mt, 'Manual boxes are within 5 ft of the entrance to each exit.');
  add('fa-907-4-2-1b', '907.4.2.1', 'Manual box travel distance (not sprinklered)', all3([mt, not3(spr)]), 'In buildings not sprinklered per 903.3.1.1 or 903.3.1.2, add boxes so travel to the nearest box is no more than 200 ft.');
  add('fa-907-4-2-2', '907.4.2.2', 'Manual box height', mt, 'The activating handle or lever is 42 to 48 in above the floor.');
  add('fa-907-4-2-3', '907.4.2.3', 'Manual box color', mt, 'Manual boxes are red.');
  add('fa-907-4-2-4', '907.4.2.4', 'Manual box sign', all3([mt, not3(sup)]), 'Where the system is not monitored by an approved supervising station, a permanent sign next to each box reads "WHEN ALARM SOUNDS—CALL FIRE DEPARTMENT." Exception: the manufacturer has permanently provided this on the box.');
  add('fa-907-4-2-5', '907.4.2.5', 'Manual box protective covers', mt, 'The fire code official may require listed protective covers (transparent, or red with a transparent face, with operating instructions). A cover that sounds a local alarm needs approval. Covers do not project more than IBC 1003.3.3 allows.');
  add('fa-907-4-2-6', '907.4.2.6', 'Manual box access', mt, 'Boxes have ready access and stay unobstructed, unobscured and visible at all times.');
  add('fa-907-4-3', '907.4.3', 'Automatic smoke detection', tri(i.autoSmokeRequired), 'Where automatic smoke detection is required, use smoke detectors unless ambient conditions prohibit them. In those spaces approved automatic heat detectors are allowed.');
  add('fa-907-4-3-1', '907.4.3.1', 'Sprinklers as heat detection', all3([tri(i.autoSmokeRequired), tri(i.ambientProhibitsSmoke), tri(i.sprinklerConnectedToFA), spr]), 'For conditions other than the fire safety functions in 907.3, where ambient conditions prohibit smoke detectors, a sprinkler system per 903.3.1.1 or 903.3.1.2 that is connected to the fire alarm system is approved as automatic heat detection.');

  // 907.5 Notification
  add('fa-907-5-1', '907.5.1', 'Alarm activation and annunciation', alarm, 'On activation the system starts occupant notification and annunciates at the fire alarm control unit, or at a constantly attended location where Section 907 allows.');
  add('fa-907-5-1-1', '907.5.1.1', 'Presignal', tri(i.presignal), 'A presignal feature is provided only where approved. It annunciates at an approved, constantly attended location that can activate the occupant notification system.');
  add('fa-907-5-2', '907.5.2', 'Alarm notification appliances', alarm, 'Appliances are provided and listed for their purpose.');
  add('fa-907-5-2-1', '907.5.2.1', 'Audible alarms', alarm, 'Audible appliances emit a distinctive sound used only for fire alarm.', {exceptions: [ex('I-2 Condition 2 critical care areas that meet 907.2.6 Exception 2: audible not required', i2), {text: 'A visible appliance at a nurses\' station can stand in for audible in an I-2 Condition 2 suite (907.2.6 Exception 2); enclosed occupant evacuation elevator lobby appliances go on a separate manual-paging zone (IBC 3008.9.1)', state: 'REVIEW'}]});
  add('fa-907-5-2-1-1', '907.5.2.1.1', 'Average sound pressure', alarm, 'Sound level is 15 dBA above the average ambient level, or 5 dBA above the maximum level lasting 60 seconds or more, whichever is greater, in every occupiable space.');
  const amb = num(i.ambientDbA);
  add('fa-907-5-2-1-2', '907.5.2.1.2', 'Maximum sound pressure', alarm, 'Ambient plus all operating audible appliances does not exceed 110 dBA at the minimum hearing distance. Where average ambient noise is over 105 dBA, provide visible appliances per NFPA 72 and audible appliances are not required.', {exceptions: [ex('Average ambient noise over 105 dBA (visible only)', amb == null ? null : amb > 105)]});
  add('fa-907-5-2-1-3-1', '907.5.2.1.3.1', 'Sleeping rooms: 520 Hz fire alarm signal', all3([alarm, sleepGrp]), 'In sleeping rooms of Groups R-1, R-2 and I-1 the audible signal from the fire alarm system is a 520-Hz low-frequency signal per NFPA 72.');
  add('fa-907-5-2-1-3-2', '907.5.2.1.3.2', 'Sleeping rooms: 520 Hz smoke alarm signal', all3([sleepGrp, tri(i.smokeAlarmFAReq)]), 'In R-1, R-2 and I-1 sleeping rooms that need a fire alarm system under 907.2.8 or 907.2.9, the smoke alarm signal is 520 Hz per NFPA 72. If a smoke alarm cannot make 520 Hz, a listed notification appliance or a smoke detector with an integral 520-Hz sounder provides it.');
  add('fa-907-5-2-2', '907.5.2.2', 'Emergency voice/alarm communication', evacs, 'Per NFPA 72. Any automatic detector, waterflow device or manual box sounds an alert tone then voice instructions for general or staged evacuation per the fire safety and evacuation plans (Section 404). In high-rise buildings it works on at least the alarming floor, the floor above and the floor below. Paging zones cover elevator groups, interior exit stairways, each floor and areas of refuge.', {exceptions: [ex('Group I-1 or I-2: the alarm sounds in a constantly attended area and a general notification is broadcast over the overhead page', g == null ? null : ['I-1', 'I-2'].includes(g))]});
  add('fa-907-5-2-2-1', '907.5.2.2.1', 'EVACS manual override', evacs, 'Manual override for emergency voice communication is on a selective and all-call basis for all paging zones.');
  add('fa-907-5-2-2-2', '907.5.2.2.2', 'EVACS live voice', evacs, 'The system can broadcast live voice by paging zone, selective and all-call.');
  add('fa-907-5-2-2-3', '907.5.2.2.3', 'EVACS other uses', evacs, 'The system may be used for other announcements, but manual fire alarm use takes precedence.');
  const seats = num(i.seats);
  add('fa-907-5-2-2-4', '907.5.2.2.4', 'EVACS captions', all3([evacs, seats == null ? null : seats >= 15000, tri(i.audiblePA)]), 'Stadiums, arenas and grandstands with 15,000 or more fixed seats that give audible public announcements provide prerecorded or real-time captions from an approved, constantly attended location with trained personnel.');
  add('fa-907-5-2-2-5', '907.5.2.2.5', 'EVACS standby power', evacs, 'Standby power per IFC Section 1203.');
  const noUp = tri(i.alterationNoUpgrade);
  add('fa-907-5-2-3', '907.5.2.3', 'Visible alarms', alarm, 'Visible appliances are provided per 907.5.2.3.1 to 907.5.2.3.3. Not required in exits, elevator cars, or I-2 Condition 2 critical care areas that meet 907.2.6 Exception 2 (a visible appliance at a nurses\' station works for a suite).', {exemptWhen: noUp, exceptions: [ex('Alteration where no system is installed, upgraded or replaced: visible appliances not required', noUp), ex('I-2 Condition 2 critical care area (907.2.6 Exception 2)', i2)]});
  add('fa-907-5-2-3-1', '907.5.2.3.1', 'Visible alarms in public and common areas', alarm, 'Visible appliances are provided in public use areas and common use areas. Exception: where employee work areas have audible coverage, their notification circuits are designed with at least 20 percent spare capacity for future visible appliances.', {exemptWhen: noUp});
  add('fa-907-5-2-3-2', '907.5.2.3.2', 'Visible alarms in Groups I-1 and R-1 sleeping units', g == null ? null : ['I-1', 'R-1'].includes(g), 'Habitable spaces in dwelling units and sleeping units in Groups I-1 and R-1 get visible alarms per Table 907.5.2.3.2, activated by the in-room smoke alarm and the building fire alarm system.', {exemptWhen: noUp});
  add('fa-907-5-2-3-3', '907.5.2.3.3', 'Group R-2: future visible alarm capability', all3([alarm, g == null ? null : g === 'R-2']), 'Each story with dwelling or sleeping units supports future visible appliances per ICC A117.1 Chapter 11, wired or wireless.');
  add('fa-907-5-2-3-3-1', '907.5.2.3.3.1', 'Wired future capability', all3([alarm, g == null ? null : g === 'R-2', tri(i.wiredFutureVisible)]), 'Wired equipment includes one of: replacing audible appliances with combination audible/visible or adding visible appliances; extending existing wiring from unit smoke alarm locations to visible appliance locations; or power supply and circuits with at least 5 percent excess capacity plus a single access point on every story, documented in the shop drawings (907.1.2).');
  if (g && ['I-1', 'R-1'].includes(g)) out.visibleAlarms = visibleAlarmCount(num(i.sleepingUnits));

  // 907.6 Installation and monitoring
  add('fa-907-6', '907.6', 'Installation and monitoring', alarm, 'The system is installed and monitored per 907.6.1 to 907.6.6.3 and NFPA 72.');
  add('fa-907-6-1', '907.6.1', 'Wiring', alarm, 'Wiring meets NFPA 70 and NFPA 72. Wireless systems meet the NFPA 72 supervision rules for low-power wireless.');
  add('fa-907-6-2', '907.6.2', 'Power supply', alarm, 'Primary and secondary power per NFPA 72. Exception: backup power for single- and multiple-station smoke alarms (907.2.11.6).');
  const oneStoryBig = stories == null || area == null ? null : stories === 1 && area < 22500;
  add('fa-907-6-3', '907.6.3', 'Initiating device identification', alarm, 'The system identifies each device\'s address, location, type, floor level and status (normal, alarm, trouble, supervisory).', {exemptWhen: any3([oneStoryBig, tri(i.onlyManualWaterflow10), tri(i.specialDevicesNoID), tri(i.replacingEquipment)]), exceptions: [ex('Single-story building under 22,500 sq ft', oneStoryBig), ex('Only manual boxes, waterflow devices and 10 or fewer other initiating devices', tri(i.onlyManualWaterflow10)), ex('Special devices that do not support individual identification', tri(i.specialDevicesNoID)), ex('Devices replacing existing equipment', tri(i.replacingEquipment))]});
  add('fa-907-6-3-1', '907.6.3.1', 'Annunciation', alarm, 'Initiating device status is annunciated at an approved on-site location.');
  const za = num(i.zoneAreaSf), zl = num(i.zoneLengthFt);
  const zf = [za != null && za > 22500 ? `Entered zone area ${za} sq ft is over 22,500.` : null, zl != null && zl > 300 ? `Entered zone length ${zl} ft is over 300.` : null].filter(Boolean).join(' ');
  add('fa-907-6-4', '907.6.4', 'Zones', alarm, 'Each floor is zoned separately. A zone is no more than 22,500 sq ft and no more than 300 ft long in any direction. Exception: sprinkler zones follow NFPA 13.', {finding: zf || null});
  add('fa-907-6-4-1', '907.6.4.1', 'Zoning indicator panel', alarm, 'A zoning indicator panel and controls are in an approved location. Zone indication locks in until reset and is not cleared by the audible silence switch.');
  add('fa-907-6-4-2', '907.6.4.2', 'High-rise zoning', all3([alarm, hr]), 'In high-rise buildings, provide a separate zone by floor for each type present: smoke detectors, sprinkler waterflow devices, manual boxes, and other approved automatic fire protection systems.');
  add('fa-907-6-5', '907.6.5', 'Access', alarm, 'Access is provided to each alarm device and notification appliance for inspection, maintenance and testing.');
  add('fa-907-6-6', '907.6.6', 'Supervising station monitoring', alarm, 'Fire alarm systems required by the IFC or IBC are monitored by an approved supervising station per NFPA 72.', {exemptWhen: any3([tri(i.onlySmokeAlarms), tri(i.i3SmokeDetectors), tri(i.sprinklerOneTwoFamily)]), exceptions: [ex('Only smoke alarms required by 907.2.11', tri(i.onlySmokeAlarms)), ex('Smoke detectors in Group I-3', tri(i.i3SmokeDetectors)), ex('Sprinklers in one- and two-family dwellings', tri(i.sprinklerOneTwoFamily))]});
  add('fa-907-6-6-1', '907.6.6.1', 'Transmission of alarm signals', alarm, 'Transmission to the supervising station follows NFPA 72.');
  add('fa-907-6-6-2', '907.6.6.2', 'Monitor-it-yourself', tri(i.miy), 'Direct transmission of MIY alarms to a public safety answering point is not permitted unless the fire code official approves.');
  add('fa-907-6-6-3', '907.6.6.3', 'Ending monitoring service', alarm, 'Ending fire alarm monitoring follows IFC Section 901.9.');

  // 907.7 to 907.10
  add('fa-907-7', '907.7', 'Acceptance tests and completion', alarm, 'On completion the system and all components are tested per NFPA 72. A record of completion per NFPA 72 is provided, with operating, testing and maintenance instructions, record drawings and equipment specifications at an approved location. Single- and multiple-station devices and their interconnecting wiring are tested per the NFPA 72 smoke alarm rules.');
  add('fa-907-8', '907.8', 'Inspection, testing and maintenance', alarm, 'Schedules and procedures follow NFPA 72. Required systems are continuously maintained (907.8.1), tested on the NFPA 72 schedule or more often if the fire code official requires, and test records are kept (907.8.2).');
  add('fa-907-9', '907.9', 'Existing buildings', tri(i.existingBuilding), 'An approved fire alarm system is provided in existing buildings where IFC Chapter 11 requires it (see Section 1103.7). That chapter is not loaded here.');
  add('fa-907-10', '907.10', 'Smoke alarm maintenance', tri(i.smokeAlarmsInstalled), 'Smoke alarms are tested and maintained per the manufacturer instructions and the IFC. They are replaced when they fail operability tests (907.10.1 lists other replacement triggers; read it).');

  const s = P.map(p => p.status);
  out.summary = {applies: s.filter(x => x === 'APPLIES').length, unresolved: s.filter(x => x === 'UNRESOLVED').length, exempt: s.filter(x => x === 'EXEMPT').length, doesNotApply: s.filter(x => x === 'DOES_NOT_APPLY').length};
  out.caveat = 'Unknown inputs are never treated as no. "Does not apply" is shown only when the inputs settle it. Text is a short paraphrase; read the section in the adopted code.';
  return out;
}
export const EXAMPLE_INPUT = {edition: '2024', alarmRequired: true, manualRequired: true, occGroup: 'R-1', stories: 4, floorAreaSf: 18000, highRise: false, sprinklered: true, supervisedStation: true, fsfDetectors: true, ductDetectors: true, ductActivatesNotification: false, elevatorRecall: true, smokeAlarmFAReq: true, sleepingUnits: 120, zoneAreaSf: 18000, zoneLengthFt: 250};
