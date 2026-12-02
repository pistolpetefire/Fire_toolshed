// Sprinkler Calc Import: reads the summary from a third-party hydraulic calculation (pasted text or a
// text/CSV file) and turns it into the Sprinkler handoff the pump, tank, lead-in, loop and summary tools read.
// Rule: nothing is guessed. A value is FOUND only when exactly one number matches the strongest label;
// several different numbers is AMBIGUOUS (the user clicks one); none is MISSING (the user types it).
// Every value keeps the line it came from so it can be checked against the printout.

const NUM = String.raw`-?\d[\d,]*(?:\.\d+)?`;
const UNIT = String.raw`(gpm|l\/min|lpm|psi|bar|kpa|mpa|minutes?|mins?|hours?|hrs?)(?![\w\/^])`;
const RE = new RegExp(`(${NUM})\\s*[\\s,;:|\\t]*\\s*${UNIT}`, 'gi');

export const GPM_PER_LPM = 1 / 3.785411784;
export const PSI_PER = { psi: 1, bar: 14.5037738, kpa: 0.1450377, mpa: 145.037738 };

function kind(unit) {
  const u = unit.toLowerCase();
  if (u === 'gpm' || u === 'l/min' || u === 'lpm') return 'flow';
  if (u in PSI_PER) return 'pressure';
  return 'time';
}
function toBase(value, unit) {
  const u = unit.toLowerCase();
  if (u === 'l/min' || u === 'lpm') return value * GPM_PER_LPM;
  if (u in PSI_PER) return value * PSI_PER[u];
  if (u.startsWith('h')) return value * 60;
  return value; // gpm, minutes
}
const r1 = (n) => Math.round(n * 100) / 100;

// label tiers, strongest first
const FLOW_TIERS = [
  { id: 'with-hose', re: /(w\/ ?hose|with hose|incl.*hose|including hose|total water required)/i },
  { id: 'total', re: /(total|system|overall).*(flow|demand)|(flow|demand).*(incl|with).*hose|incl.*hose/i },
  { id: 'source', re: /(source|supply|base of (the )?riser|at (the )?riser|water ?supply)/i },
];
const PRESSURE_TIERS = [
  { id: 'with-hose', re: /(w\/ ?hose|with hose|incl.*hose|including hose|total water required)/i },
  { id: 'system', re: /system pressure/i },
  { id: 'source', re: /(at|@|required at|req.* at).*(source|supply|base of (the )?riser|riser)|(source|supply|base of (the )?riser).*(pressure|required|psi)|pressure.*(source|base of (the )?riser)/i },
  { id: 'required', re: /(required|demand|total).*(pressure|psi)|pressure.*(required|demand)|^\W*(pressure|psi)\W*$/i },
];
const PRESSURE_EXCLUDE = /(^supply|margin|static|residual|available|test|hydrant|elevation|friction|loss|velocity|pump|city|node|remote|nozzle|head)/i;
const FLOW_EXCLUDE = /(available|test|hydrant|static|residual|k[- ]?factor|density|per)/i;
const HOSE = /hose|outside/i;
const SPR_ONLY = /(sprinkler|head|nozzle|remote|design area|sprinkler(s)? only)/i;
const DURATION = /(duration|minutes|time|supply)/i;

function lineLabel(line, idx) {
  return line.slice(0, idx).replace(/[\s,;:|\t=]+$/g, '').replace(/^[\s,;:|\t]+/, '');
}

export function scan(text) {
  const out = [];
  String(text || '').split(/\r?\n/).forEach((raw, ln) => {
    const line = raw.trim();
    if (!line) return;
    RE.lastIndex = 0;
    let m; let prevEnd = -1; let prevLabel = '';
    while ((m = RE.exec(line))) {
      const v = Number(m[1].replace(/,/g, ''));
      if (!isFinite(v)) continue;
      const unit = m[2];
      // "2485 gpm @ 128.96 psi": the second value shares the first one's label
      const between = prevEnd >= 0 ? line.slice(prevEnd, m.index).trim() : null;
      const label = between !== null && /^(@|at|,|;|\/|-)?$/i.test(between) && prevLabel ? prevLabel : (lineLabel(line, m.index) || line.replace(m[0], '').trim());
      prevEnd = m.index + m[0].length; prevLabel = label;
      out.push({
        line: ln + 1, text: line.length > 160 ? line.slice(0, 160) + '…' : line,
        label,
        unit: unit.toLowerCase(), kind: kind(unit), raw: v, value: r1(toBase(v, unit)),
      });
    }
  });
  return out;
}

/** Plain text from an HTML report (Viking vCalc exports one). Each table row becomes one line, cells joined by " | ".
 *  Works without a DOM and with unclosed <tr>/<td> tags. Scripts and styles are dropped. */
export function htmlToText(html) {
  let s = String(html || '');
  s = s.replace(/<(script|style|head)\b[\s\S]*?<\/\1\s*>/gi, ' ');
  s = s.replace(/<!--[\s\S]*?-->/g, ' ');
  s = s.replace(/<\/(td|th)\s*>/gi, ' | ').replace(/<(td|th)\b[^>]*>/gi, ' ');
  s = s.replace(/<\/?(tr|table|thead|tbody|p|div|br|h[1-6]|li|ul|ol|dt|dd|section)\b[^>]*>/gi, '\n');
  s = s.replace(/<[^>]+>/g, '');
  const ent = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&sup2;': '²' };
  s = s.replace(/&(nbsp|amp|lt|gt|quot|#39|sup2);/g, (m) => ent[m]);
  return s.split(/\r?\n/).map((l) => l.replace(/[ \t]+/g, ' ').replace(/^( ?\| ?)+/, '').replace(/( ?\| ?)+$/, '').trim()).filter(Boolean).join('\n');
}

function distinct(c) { return [...new Set(c.map((x) => x.value))]; }

function pick(cands, tiers, exclude) {
  const usable = cands.filter((c) => !HOSE.test(c.label) || /total|incl|w\/ ?hose|with hose/i.test(c.label));
  for (const t of tiers) {
    const hit = usable.filter((c) => t.re.test(c.label) && !exclude.test(c.label));
    if (hit.length) {
      const d = distinct(hit);
      return { status: d.length === 1 ? 'FOUND' : 'AMBIGUOUS', tier: t.id, value: d.length === 1 ? d[0] : null, candidates: hit, options: d };
    }
  }
  return { status: 'MISSING', tier: null, value: null, candidates: [], options: [] };
}

const SOFTWARE = [
  ['Viking vCalc', /viking|vcalc/i], ['HASS', /\bhass\b|hydraulic analysis of sprinkler systems/i], ['AutoSPRINK', /autosprink/i],
  ['SprinkCAD', /sprinkcad/i], ['Elite / Sprinkler Pro', /elite|sprinklerpro|sprinkler pro/i],
  ['HydraCALC', /hydracalc/i], ['Wicks', /wicks/i],
];

export function parse(text) {
  const all = scan(text);
  const flows = all.filter((c) => c.kind === 'flow' && !FLOW_EXCLUDE.test(c.label));
  const press = all.filter((c) => c.kind === 'pressure');
  const times = all.filter((c) => c.kind === 'time' && DURATION.test(c.label));
  const hoseC = all.filter((c) => c.kind === 'flow' && HOSE.test(c.label) && !/total|incl|w\/ ?hose|with hose|demand|required/i.test(c.label));
  const sprC = all.filter((c) => c.kind === 'flow' && SPR_ONLY.test(c.label) && !HOSE.test(c.label) && !FLOW_EXCLUDE.test(c.label));

  const flow = pick(flows, FLOW_TIERS, /^$/);
  const pressure = pick(press, PRESSURE_TIERS, PRESSURE_EXCLUDE);
  const hose = hoseC.length
    ? { status: distinct(hoseC).length === 1 ? 'FOUND' : 'AMBIGUOUS', value: distinct(hoseC).length === 1 ? distinct(hoseC)[0] : null, candidates: hoseC, options: distinct(hoseC) }
    : { status: 'MISSING', value: null, candidates: [], options: [] };
  const duration = times.length
    ? { status: distinct(times).length === 1 ? 'FOUND' : 'AMBIGUOUS', value: distinct(times).length === 1 ? distinct(times)[0] : null, candidates: times, options: distinct(times) }
    : { status: 'MISSING', value: null, candidates: [], options: [] };

  const one = (re, k) => { const h = all.filter((c) => c.kind === k && re.test(c.label)); const d = distinct(h); return d.length === 1 ? d[0] : null; };
  const test = { staticPsi: one(/^static pressure/i, 'pressure'), residualPsi: one(/^residual pressure/i, 'pressure'), flowGpm: one(/^residual flow/i, 'flow') };
  const testFound = test.staticPsi > 0 && test.residualPsi >= 0 && test.flowGpm > 0 && test.residualPsi < test.staticPsi;
  const grab = (re) => { const m = String(text).match(re); return m ? m[1].trim() : ''; };
  const area = { name: grab(/^\s*remote area name\s*:\s*(\S.*)$/im), drawing: grab(/^\s*drawing no\.?\s*:\s*(\S.*)$/im) };
  const project = { name: grab(/^\s*project name\s*:\s*(\S.*)$/im), location: grab(/^\s*location\s*:\s*(\S.*)$/im), date: grab(/^\s*date\s*:\s*(\d.*)$/im) };
  const software = (SOFTWARE.find(([, re]) => re.test(text)) || [null])[0];
  const hazard = (String(text).match(/(light hazard|ordinary hazard(?: group)? ?[12]|extra hazard(?: group)? ?[12]|esfr|storage)/i) || [null])[0];
  const sprOnly = sprC.length && distinct(sprC).length === 1 ? distinct(sprC)[0] : null;

  return { software, hazard, fields: { flow, pressure, hose, duration }, sprinklerOnlyGpm: sprOnly, test: testFound ? test : null, project, area, seen: all.length };
}

/** Apply the user's clicks: choices = { flow, pressure, hose, duration } numbers. Returns final values and problems. */
export function resolve(parsed, choices = {}) {
  const vals = {}; const problems = []; const checks = [];
  for (const k of ['flow', 'pressure', 'hose', 'duration']) {
    const f = parsed.fields[k];
    const c = choices[k];
    if (Number.isFinite(c) && c >= 0) vals[k] = c;
    else if (f.status === 'FOUND') vals[k] = f.value;
    else vals[k] = null;
  }
  if (!(vals.flow > 0)) problems.push('Flow (gpm at the source, including hose) is not set.');
  if (!(vals.pressure > 0)) problems.push('Pressure required at the source or base of riser is not set.');
  if (!(vals.duration > 0)) problems.push('Duration (minutes) is not set. Pick it from the calc or the code table.');
  if (vals.hose == null) checks.push('Hose allowance not found. Enter 0 only if the calc truly has none.');
  if (parsed.sprinklerOnlyGpm != null && vals.hose != null && vals.flow > 0) {
    const sum = parsed.sprinklerOnlyGpm + vals.hose;
    if (Math.abs(sum - vals.flow) > 2) checks.push(`Sprinkler-only ${parsed.sprinklerOnlyGpm} + hose ${vals.hose} = ${r1(sum)} gpm, but the flow chosen is ${vals.flow} gpm. Check which one includes the hose.`);
  }
  return { vals, problems, checks, ready: problems.length === 0 };
}

/** Handoff in the same shape the Sprinkler System Estimator writes, so pump, tank, loop and summary read it unchanged. */
export function buildHandoff({ vals, parsed, project = {}, supply = null, flowTest = null, basis = {}, now = new Date() }) {
  const hose = vals.hose || 0;
  return {
    source: 'third-party-calc',
    version: '1.0.0',
    capturedAt: now.toISOString(),
    projectName: project.projectName || '',
    facility: project.facility || '',
    preparedBy: project.preparedBy || '',
    date: project.date || '',
    framework: 'third-party',
    frameworkLabel: `Third-party hydraulic calc${parsed && parsed.software ? ' (' + parsed.software + ')' : ''}`,
    systemType: basis.systemType || '',
    presetName: parsed && parsed.area && parsed.area.name ? parsed.area.name : (parsed && parsed.hazard ? parsed.hazard : 'Third-party calc'),
    areaName: parsed && parsed.area ? parsed.area.name : '',
    drawingNo: parsed && parsed.area ? parsed.area.drawing : '',
    flowGpm: vals.flow,
    pressurePsi: vals.pressure,
    durationMin: vals.duration,
    durationBasis: basis.durationBasis || 'From the third-party calc / chosen by the user',
    hoseGpm: hose,
    sprinklerOnlyGpm: parsed && parsed.sprinklerOnlyGpm != null ? parsed.sprinklerOnlyGpm : (hose ? Math.max(0, vals.flow - hose) : vals.flow),
    tankGalPrelim: Math.round(vals.flow * vals.duration),
    demandBasis: 'Third-party hydraulic calculation at the source. The pressure is the required pressure at the base of the riser, not at the hydrant.',
    notes: basis.notes || '',
    flowTest: flowTest || null,
    supplyAssessment: supply && supply.status !== 'UNRESOLVED' ? {
      status: supply.status === 'PASS' ? 'adequate' : 'pump_required',
      message: supply.message,
      availablePsi: supply.netAvailablePsi,
      demandPsi: supply.demandPsi,
      demandGpm: supply.demandGpm,
      marginPsi: supply.marginPsi,
      netBoostPsi: supply.boostNeededPsi,
      extrapolated: supply.extrapolated,
      testStatic: flowTest ? flowTest.staticPsi : null,
      testResidual: flowTest ? flowTest.residualPsi : null,
      testFlow: flowTest ? flowTest.flowGpm : null,
      supplyExponent: 1.85,
      elevationPsi: supply.elevationPsi,
      marginPct: supply.marginPct,
      leadInLossPsi: supply.leadInLossPsi,
    } : null,
  };
}

/** Several calcs can be imported (different remote areas, files, or file types). Each is kept by area name and drawing number;
 *  re-importing the same area replaces it. The chain reads one controlling calc plus the list. */
export function calcKey(payload, fileName = '') {
  const a = String(payload.areaName || '').trim().toLowerCase();
  const d = String(payload.drawingNo || '').trim().toLowerCase();
  return a || d ? a + '|' + d : 'file|' + String(fileName).toLowerCase();
}

export function mergeCalcs(list, payload, fileName = '') {
  const id = calcKey(payload, fileName);
  const entry = { id, fileName, importedAt: payload.capturedAt, payload };
  const rest = (Array.isArray(list) ? list : []).filter((e) => e && e.id !== id);
  return rest.concat(entry);
}

/** Controlling calc: the smallest supply margin when every calc has a supply check, otherwise the greatest flow. */
export function pickControlling(list) {
  const items = (list || []).filter((e) => e && e.payload && e.payload.flowGpm > 0);
  if (!items.length) return null;
  const m = (e) => (e.payload.supplyAssessment && Number.isFinite(e.payload.supplyAssessment.marginPsi) ? e.payload.supplyAssessment.marginPsi : null);
  const allChecked = items.every((e) => m(e) != null);
  const key = allChecked ? (e) => m(e) : (e) => -e.payload.flowGpm;
  return items.reduce((a, b) => (key(b) < key(a) ? b : a));
}

export function chainHandoff(list) {
  const c = pickControlling(list);
  if (!c) return null;
  const calcs = list.map((e) => ({ id: e.id, areaName: e.payload.areaName, drawingNo: e.payload.drawingNo, fileName: e.fileName, flowGpm: e.payload.flowGpm, pressurePsi: e.payload.pressurePsi, durationMin: e.payload.durationMin, hoseGpm: e.payload.hoseGpm, supplyStatus: e.payload.supplyAssessment ? e.payload.supplyAssessment.status : null, supplyMarginPsi: e.payload.supplyAssessment ? e.payload.supplyAssessment.marginPsi : null, netBoostPsi: e.payload.supplyAssessment ? e.payload.supplyAssessment.netBoostPsi : null, controlling: e.id === c.id }));
  const maxGal = Math.max(...list.map((e) => Math.round(e.payload.flowGpm * e.payload.durationMin)));
  return Object.assign({}, c.payload, { calcs, controllingId: c.id, tankGalPrelim: maxGal });
}
