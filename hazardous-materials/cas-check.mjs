// CAS hazard check against cas-hazards.json (EU CLP Annex VI Table 3). It adds hazards for a person to decide. It clears one only by a
// stated rule (the concentration limits below, or Rule R1 where the SDS classifies the whole product); a CAS that is not listed says nothing about safety.
import {casTokens, validCas} from './cas.mjs?v=20261203h';
import {H, SOFT} from './sds-reader.mjs?v=20261213l';

// Health hits count only for corrosive, toxic and highly toxic (IBC Table 307.1(2), H-codes per 2024 IFC Table E104.2).
const entry = c => c !== 'H229' && H[c] ? {type: H[c][0], cls: H[c][1], category: H[c][2]} : null;
const NONE = 'No applicable code hazard identified';
const FIRE = /flammable|combustible/i;

// Percentage below which an ingredient cannot make the whole product hazardous. Each group is added up on its own.
// Toxic uses the OSHA 1910.1200 Appendix A mixture formula against the code limits (oral 500 mg/kg, skin 1000 mg/kg);
// corrosive uses the same appendix's 5% mixture limit (rule R10, Table A.2.3; 1% when the pH is extreme). Inhalation assumes the worst case, a mist, against the 20 mg/L one-hour limit
// (4-hour point estimates times 4: H330 at 0.005 mg/L, H331 at 0.5). Gas products are not defaulted for inhalation.
export const DILUTE = [
  {limits: {H300: 0.1, H301: 10, H302: 60}, why: 'too dilute to make the product toxic by swallowing'},
  {limits: {H310: 0.5, H311: 20}, why: 'too dilute to make the product toxic by skin contact'},
  {limits: {H314: 5}, why: 'below the corrosive mixture limit, so the product is not corrosive (rule R10: 5% in total, 1% at pH 2 or less or 11.5 or more)'},
  {limits: {H330: 0.1, H331: 10}, why: 'too dilute to make the product toxic by inhalation (a mist; rule R17 for aerosol sprays)', notGas: true},
];

// Rule R10: OSHA 1910.1200 Appendix A.2, Table A.2.3. A mixture is skin corrosion Category 1 when its Category 1 ingredients add up to 5% or more;
// 1% to under 5% makes it an irritant (Category 2), which is not a code hazard. A product whose pH was read at 2 or less, or 11.5 or more, keeps 1%:
// Appendix A.2.3.3 treats extreme pH as a sign of corrosivity that the additivity rule may miss.
export const extremePh = p => (String(p.ph || '').match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(n => n <= 14).some(n => n <= 2 || n >= 11.5);
// Chemicals whose own published limit for burns differs from the general limit (EU CLP Annex VI).
const CORROSIVE_LIMIT = {'80-15-9': 10}; // cumene hydroperoxide: skin corrosion at 10% or more
const limitFor = (limits, cas, c, p) => limits[c] && ((c === 'H314' && CORROSIVE_LIMIT[cas]) || (c === 'H314' && p && extremePh(p) ? 1 : limits[c]));

// A mixture with 1.0% or less available oxygen (and 1% or less hydrogen peroxide) is not an organic peroxide
// (OSHA 1910.1200 Appendix B.15). Cumene hydroperoxide (molecular weight 152.2) reaches that at 9.5%.
const WEAK_PEROXIDE = {'80-15-9': 9.5};
const weakPeroxide = (cas, u, p) => !!u && u.value <= WEAK_PEROXIDE[cas] && !casTokens(String(p.cas) + '; ' + p.components).includes('7722-84-1');

/** Drops the organic peroxide hit when the peroxide is too dilute to count and nothing else in the product is a peroxide. */
function clearPeroxide(rows, p) {
  const mine = rows.filter(r => r.fresh.some(c => /^H24[012]$/.test(c)));
  if (!mine.length || !mine.every(r => weakPeroxide(r.cas, upperPercent(r.conc), p))) return [];
  return mine.map(r => {
    r.fresh = r.fresh.filter(c => !/^H24[012]$/.test(c));
    return r.name + ' ' + r.cas + ' (' + r.conc + '): 1% or less available oxygen, so not an organic peroxide';
  });
}

/** A flash point of 200 °F or more on the SDS means the product is not a flammable or Class II/IIIA liquid, gel or paste included. */
const highFlash = p => typeof p.flashPointF === 'number' && p.flashPointF >= 200 && !/^(gas|aerosol)$/i.test(p.physicalState || '');

// Oxidizer class by concentration for named chemicals (IFC Appendix E, E102.1.7.1). '' means not an oxidizer.
export const OXIDIZER = {
  '7722-84-1': v => v <= 8 ? '' : v <= 27.5 ? 'Class 1' : v <= 52 ? 'Class 2' : v <= 91 ? 'Class 3' : 'Class 4', // hydrogen peroxide
  '7697-37-2': v => v <= 40 ? 'Class 1' : v < 86 ? 'Class 2' : null, // nitric acid; fuming grades go to a person
  '7601-90-3': v => v < 50 ? 'Class 1' : v < 60 ? 'Class 2' : v <= 72.5 ? 'Class 3' : 'Class 4', // perchloric acid
  '7778-54-3': v => v <= 50 ? 'Class 2' : 'Class 3', // calcium hypochlorite
  '7758-19-2': v => v <= 40 ? 'Class 2' : 'Class 3', // sodium chlorite
};

/** First CAS number in an ingredient entry, without the leading zeros some sheets print (0007439-89-6). */
const casOf = x => (casTokens(x)[0] || '').replace(/^0+(?=\d{2,}-)/, '');

/** Highest percentage a concentration allows, or null when the text does not give one. */
export function upperPercent(text) {
  const m = String(text).trim().match(/^(<=?|≤|>=?|≥)?\s*(\d+(?:\.\d+)?)\s*%?(?:\s*(?:-|to|–)\s*(<=?|≤)?\s*(\d+(?:\.\d+)?))?\s*%$/);
  if (!m || (m[1] && /[>≥]/.test(m[1]) && !m[4])) return null;
  const value = Number(m[4] ?? m[2]), op = m[4] ? m[3] : m[1];
  return value <= 100 ? {value, below: op === '<'} : null;
}

/** The percentage of one ingredient entry ("name (CAS x) 5 - 10%"), or '' when none is printed. Some tables put the percentage before the CAS number
 *  ("2-Butoxyethanol ≤5 (CAS 111-76-2)", "Methanol Concentration [%] : 1.0 - 5.0") or after a bare CAS number ("methyl alcohol 67-56-1 30-60 wt%").
 *  A number in the name counts only with a %, a ≤ or < sign, the table's own "Concentration [%]" label, or as a spaced range ("5 - 10") at the very end. */
export function partConc(part) {
  const x = String(part || ''), cas = casTokens(x)[0];
  const tidy = v => String(v).replace(/\s*(?:wt\.?|w\/w|by weight)\s*/gi, '').replace(/[.;,]+$/, '').trim();
  const at = cas ? x.indexOf(cas) : -1;
  const after = at < 0 ? '' : tidy(x.slice(at + cas.length).replace(/^\s*\)/, ''));
  if (after && upperPercent(after.replace(/\s*%?$/, '%'))) return /[%]$/.test(after) || /[<≤]|\d\s*(?:-|–|to)\s*\d/.test(after) ? after.replace(/\s*%?$/, '%') : after;
  const name = at < 0 ? x : x.slice(0, at).replace(/\(CAS\s*$/i, '').trim();
  const pick = [
    name.match(/Concentration\s*\[%\]\s*:\s*(\d+(?:\.\d+)?\s*[-–]\s*\d+(?:\.\d+)?)\s*$/i),
    name.match(/(?:^|\s)((?:[<≤]=?\s*)?\d+(?:\.\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?)\s*(?:wt\.?\s*)?%\s*$/i),
    name.match(/\s((?:[>≥]=?\s*)?\d+(?:\.\d+)?\s*[-–]\s*(?:[<≤]=?\s*)?\d+(?:\.\d+)?)\s*$/),
    name.match(/\s((?:[<>]=?|[≤≥])\s*\d+(?:\.\d+)?)\s*$/),
    name.match(/\s(\d+(?:\.\d+)?\s+[-–]\s+\d+(?:\.\d+)?)\s*$/),
  ].find(Boolean);
  if (!pick) return after;
  const v = pick[1].replace(/\s+/g, ' ').replace(/\s*%?$/, '%');
  const r = v.match(/^(\d+(?:\.\d+)?) ?[-–] ?(\d+(?:\.\d+)?)%$/);
  if (r && !(Number(r[1]) < Number(r[2]))) return after;
  return upperPercent(v) || /^(?:>=?|≥)\s*\d/.test(v) ? v : after; // an open-ended ">75%" is kept for the alloy rules; it never clears a hit on its own
}

/** A gas product: its state, or a gas hazard on a product that is not an aerosol. The inhalation defaults assume a mist, so they are never used for gases.
 *  Rule R17 (owner decision): an aerosol spray can releases its liquid as a mist, so its liquid ingredients take the mist limits like any liquid product.
 *  An aerosol is recognised by its state or by the SDS aerosol hazard (a spray can's Section 9 often says "liquid"). */
const isAerosol = p => /aerosol/i.test(String(p.physicalState || '')) || p.hazards.some(h => !h.fromCasTable && /aerosol/i.test(h.type));
const gasOrAerosol = p => /^gas$/i.test(String(p.physicalState || '').trim()) || (!isAerosol(p) && p.hazards.some(h => !h.fromCasTable && /^(?:flammable |compressed |oxidizing )?gas$/i.test(h.type)));

/** Removes codes from the hits when the ingredients together are too dilute to matter. Returns what was removed. */
function clearDilute(rows, p) {
  const out = [];
  for (const {limits, why, notGas} of DILUTE) {
    if (notGas && gasOrAerosol(p)) continue;
    const mine = rows.filter(r => r.fresh.some(c => limits[c]));
    const parts = mine.map(r => ({u: upperPercent(r.conc), limit: Math.min(...r.fresh.filter(c => limits[c]).map(c => limitFor(limits, r.cas, c, p)))}));
    if (!mine.length || parts.some(x => !x.u)) continue;
    const sum = parts.reduce((n, x) => n + x.u.value / x.limit, 0);
    if (sum > 1 || (sum === 1 && !parts.some(x => x.u.below))) continue;
    for (const r of mine) {
      out.push(r.name + ' ' + r.cas + ' (' + r.conc + '): ' + r.fresh.filter(c => limits[c]).join(', ') + ' ' + why);
      r.fresh = r.fresh.filter(c => !limits[c]);
    }
  }
  return out;
}

/** Removes hits that the product's physical state rules out. A name that says liquefied or cryogenic keeps its gas hits. */
function clearByState(rows, p) {
  const state = String(p.physicalState || ''), out = [];
  const gas = (/^solid$/i.test(state) || /^liquid$/i.test(state)) && !/liquefied|refrigerated|cryogenic|\bLPG\b/i.test(p.name);
  // Gels, pastes and greases keep their flammable-liquid hits for a person to decide.
  const liquid = /^gas$/i.test(state) || (/^solid$/i.test(state) && (p.testedSolid || (!p.softSolid && !SOFT.test(p.name + ' ' + (p.generalNotes || '')))));
  const flash = highFlash(p) && cleanRead(p);
  for (const r of rows) {
    const gone = r.fresh.filter(c => (gas && /^H(220|221|270|280)$/.test(c)) || ((liquid || flash) && /^H22[4-7]$/.test(c)));
    if (!gone.length) continue;
    out.push(r.name + ' ' + r.cas + ': ' + gone.join(', ') + (flash && !liquid ? ' ruled out by the SDS flash point of 200 °F or more' : ' does not apply to a ' + state.toLowerCase() + ' product'));
    r.fresh = r.fresh.filter(c => !gone.includes(c));
  }
  return out;
}

/** Applies the oxidizer concentration bands: sets the class, or removes the hit where the code says it is not an oxidizer. */
function bandOxidizers(rows) {
  const out = [];
  for (const r of rows) {
    const u = upperPercent(r.conc), band = OXIDIZER[r.cas];
    if (!u || !band || !r.fresh.some(c => /^H27[12]$/.test(c))) continue;
    const cls = band(u.value);
    if (cls === '') { out.push(r.name + ' ' + r.cas + ' (' + r.conc + '): 8% or less, so not an oxidizer'); r.fresh = r.fresh.filter(c => !/^H27[12]$/.test(c)); }
    else if (cls) r.oxidizer = cls;
  }
  return out;
}

const atMost = (u, limit) => !!u && (u.value < limit || (u.value === limit && u.below));
const sdsSaysNone = p => p.hazards.some(h => h.type === NONE && !h.fromCasTable && !h.calculated);

/** When the SDS says the product is not hazardous, drops hits from ingredients below 0.1%. */
function clearTrace(rows, p) {
  if (!sdsSaysNone(p)) return [];
  const out = [];
  for (const r of rows) {
    if (!r.fresh.length || !atMost(upperPercent(r.conc), 0.1)) continue;
    out.push(r.name + ' ' + r.cas + ' (' + r.conc + '): ' + r.fresh.join(', ') + ' below 0.1% in a product the SDS says is not hazardous');
    r.fresh = [];
  }
  return out;
}

/** A product the SDS classifies with no code hazard is not a flammable liquid because an ingredient is one: the manufacturer's flash
 *  point work on the mixture is relied on. Not applied to gels and pastes, aerosols, old-format sheets, or a flash point under 200 °F. */
function clearFlammable(rows, p) {
  if (!sdsSaysNone(p) || !/^(liquid)?$/i.test(p.physicalState || '') || p.softSolid || SOFT.test(p.name + ' ' + (p.generalNotes || ''))) return [];
  if (typeof p.flashPointF === 'number' && p.flashPointF < 200) return [];
  if (p.questions.some(q => /pre-2012|pre-GHS|standard hazard wording only|warns that the product is flammable/i.test(q))) return [];
  const out = [];
  for (const r of rows) {
    const gone = r.fresh.filter(c => /^H22[4-7]$/.test(c));
    if (!gone.length) continue;
    out.push(r.name + ' ' + r.cas + ' (' + r.conc + '): ' + gone.join(', ') + ' not counted because the SDS says the product is not hazardous');
    r.fresh = r.fresh.filter(c => !gone.includes(c));
  }
  return out;
}

// Rule R1 (IFC 5001.2.1: a mixture is classified by the hazards of the mixture as a whole, by its SDS). Where the SDS hazard section was read
// cleanly and classifies the product, an ingredient's flammable liquid, flammable solid, aerosol, gas or corrosive-to-metals code that the product
// does not carry is not counted. Never for toxic, corrosive, explosive, water-reactive, pyrophoric, oxidizing or peroxide ingredients (a silent SDS is
// not a finding there; those keep their own rules), and not where the ingredient is 25% or more, or its percentage was not read.
const R1_NEVER = /^(Explosive|Toxic|Highly toxic|Corrosive|Water-reactive|Pyrophoric|Self-heating|Organic peroxide|Oxidizer|Oxidizing gas|Cryogenic fluid)$/; // corrosive keeps its own limit (rule R10, 5%, or 1% at extreme pH)
function r1Allows(c, pct, p, cas) {
  const e = entry(c);
  if (!e || R1_NEVER.test(e.type) || !cleanRead(p)) return false;
  if (POWDER_CODE.test(c) && POWDER_METALS.has(cas)) return false; // metal powders keep the form rules below: an SDS that is silent about powder is not a finding that there is none
  if (/gas|aerosol|cryogenic/i.test(e.type) && (/^(gas|aerosol)$/i.test(String(p.physicalState || '')) || /liquefied|refrigerated|cryogenic|\bLPG\b/i.test(p.name))) return false; // a gas product keeps its gas hazards
  if (pct === null || pct >= 25) return false; // a large or unknown share that the SDS result does not show is a conflict for a person
  return true;
}
function clearBySdsClass(rows, p) {
  const out = [];
  for (const r of rows) {
    const pct = upperPercent(r.conc)?.value ?? null;
    const gone = r.fresh.filter(c => r1Allows(c, pct, p, r.cas));
    if (!gone.length) continue;
    out.push('Rule R1, ' + r.name + ' ' + r.cas + ' (' + r.conc + '): ' + gone.join(', ') + ' not counted; the SDS classifies the product as a whole (IFC 5001.2.1)');
    r.fresh = r.fresh.filter(c => !gone.includes(c));
  }
  return out;
}

// The EU list gives these metals their fire and water-reaction codes as powders; solid wire, rod and parts are not powders.
const HCL = '7647-01-0';
const POWDER_METALS = new Set(['7429-90-5', '7439-95-4', '7440-66-6', '7440-67-7', '7440-70-2']); // aluminium, magnesium, zinc, zirconium, calcium
const POWDER_CODE = /^H(228|250|260|261)$/;
const FINE = /powder|pulver|dust|granul|flake|thermal spray|\bmetco\b|\bamdry\b|diamalloy|colmonoy|filings|turnings|chips|shavings|ribbon|\bfoil\b|\bshot\b|\bgrit\b|paste|slurry|paint|primer|enamel|spray|braz\w* (?:tape|paste|preform)|tape preform/i;
const UNSURE = /Section 2 \(Hazard identification\) heading|^No hazard statement|pre-2012|pre-GHS|standard hazard wording only/;

/** The SDS hazard section was read and gave a result. */
const cleanRead = p => !p.questions.some(q => UNSURE.test(q)) && p.hazards.some(h => !h.fromCasTable && !h.calculated);

function solidMetal(p) {
  if (!cleanRead(p) || p.powderForm || p.softSolid) return false;
  // Rule R15: the SDS text itself says the product is a solid article ("as a solid article", "Physical state: wire or rod", "Product use: welding wire").
  if (p.solidArticle && !/paste|powder|dust|slurry|granul|spray/i.test(p.name) && /^(solid.*)?$/i.test(String(p.physicalState || ''))) return true;
  const words = [p.name, p.manufacturer, p.physicalState, p.components, p.generalNotes].join(' ');
  if (FINE.test(words) || SOFT.test(words)) return false;
  // "Solid" on an SDS also covers powders, so the product name has to show a solid form.
  return /^(solid.*)?$/i.test(String(p.physicalState || '')) && /\b(?:wires?|rods?|electrodes?|ingots?|plates?|bars?|bar stock|sheet metal|castings?)\b/i.test(p.name);
}

/** Rule R6: a metal powder carried in a liquid or sprayed coating. The powder codes (flammable solid, pyrophoric, water-reactive) describe the dry metal. IFC 5001.2.1
 *  classifies the mixture as a whole, and a product the SDS reads as a liquid or aerosol, with no powder hazard of its own, is not that dry powder. Not for pastes,
 *  powders or soft solids, not when the SDS itself gives the product a powder hazard, and not above 50% metal. */
const POWDER_OWN = /^(Flammable solid|Pyrophoric|Self-heating|Water-reactive|Combustible dust|Explosive)$/;
function liquidCarrier(p, pct) {
  if (!cleanRead(p) || p.powderForm || p.softSolid || pct === null || pct > 50) return false;
  if (!/^(liquid|aerosol)$/i.test(String(p.physicalState || '').trim())) return false;
  if (/paste|powder|dust|slurry|pellet|granul/i.test(p.name)) return false;
  return !p.hazards.some(h => !h.fromCasTable && POWDER_OWN.test(h.type));
}

/** Rule R6, alloys: aluminium, magnesium, zinc or zirconium at 15% or less inside an alloy whose other metals make up at least half of it. The metal is bound in the alloy, not
 *  free powder, so the dry-powder codes (flammable solid, pyrophoric, water-reactive) are not counted. Same conditions as the liquid case: the SDS read cleanly and gives the
 *  product no powder hazard of its own. */
const ALLOY_BASE = new Set(['7440-02-0', '7439-89-6', '7440-47-3', '7440-48-4', '7440-50-8', '7440-32-6', '7439-98-7', '7440-33-7', '7440-25-7', '7440-03-1', '7439-96-5', '7440-62-2', '7440-58-6', '7440-15-5']);
function alloyBound(p, cas, pct) {
  if (!cleanRead(p) || !POWDER_METALS.has(cas) || pct === null || pct > 15) return false;
  if (!/^(solid)?$/i.test(String(p.physicalState || '').trim())) return false;
  if (/paste|grease|slurry|compound|aerosol|spray|paint|primer|battery|cell\b/i.test(p.name)) return false;
  if (p.hazards.some(h => !h.fromCasTable && POWDER_OWN.test(h.type))) return false;
  const listed = String(p.components || '').split('; ').map(x => ({cas: casOf(x), u: upperPercent(partConc(x))}));
  const base = listed.filter(i => ALLOY_BASE.has(i.cas));
  return base.length >= 2 && base.every(i => i.u) && base.reduce((n, i) => n + i.u.value, 0) >= 50;
}

/** Lowest percentage an entry allows ("25-50%" is 25, "≤ 2.5%" is 0), or null when none is printed. */
function lowPercent(text) {
  const t = String(text || '').trim();
  if (!t || /^(?:<|≤)/.test(t)) return t ? 0 : null;
  const m = t.match(/^(?:>=?|≥)?\s*(\d+(?:\.\d+)?)/);
  return m && Number(m[1]) <= 100 ? Number(m[1]) : null;
}

/** The product is a metal alloy: its other metals are at least half of it by the lowest printed percentages, or (for trace phosphorus, rule R14) every ingredient
 *  listed in Section 3 is a metal or a metalloid (the balance metal of a steel is often not listed because it is not hazardous). */
const ALLOY_ELEMENTS = new Set([...ALLOY_BASE, ...POWDER_METALS, '7440-21-3', '7440-44-0', '7440-42-8', '7723-14-0', '7704-34-9', '7440-36-0', '7440-31-5', '7439-92-1', '7440-39-3', '7439-93-2', '7440-65-5', '7440-31-5']);
function alloyMatrix(p, anyMetalList = true) {
  const listed = String(p.components || '').split('; ').map(x => ({cas: casOf(x), low: lowPercent(partConc(x)), u: upperPercent(partConc(x))})).filter(i => i.cas);
  if (!listed.length) return false;
  if (listed.filter(i => ALLOY_BASE.has(i.cas)).reduce((n, i) => n + (i.low || 0), 0) >= 50) return true;
  // Or the list covers the whole product (its top percentages reach 100) and everything that is not a base metal adds up to half or less at its top percentage.
  const rest = listed.filter(i => !ALLOY_BASE.has(i.cas));
  const whole = listed.every(i => i.u) && listed.reduce((n, i) => n + i.u.value, 0) >= 100;
  if (whole && listed.some(i => ALLOY_BASE.has(i.cas)) && rest.reduce((n, i) => n + i.u.value, 0) <= 50) return true;
  return anyMetalList && listed.length >= 2 && listed.every(i => ALLOY_ELEMENTS.has(i.cas));
}

/** Rule R12: metal in a paste, grease or anti-seize. Metal held in a grease or paste cannot be dispersed as a dust or ignite as a dry powder (NFPA 652 and 484 apply to
 *  particulate solids). Metal at 50% or less, or listed only outside Section 3 (under 1%, rule R11). Not when the SDS gives the product a powder hazard of its own. */
function softCarrier(p, cas, pct) {
  if (!cleanRead(p) || p.powderForm || !POWDER_METALS.has(cas)) return false;
  if (!(p.softSolid || SOFT.test(p.name + ' ' + (p.generalNotes || '')) || /anti-?seize|never-?seez/i.test(p.name))) return false;
  if (/powder|dust|granul/i.test(p.name) || p.hazards.some(h => !h.fromCasTable && POWDER_OWN.test(h.type))) return false;
  const outside = Array.isArray(p.section3Cas) && p.section3Cas.length && !p.section3Cas.includes(cas) && !casTokens(String(p.components || '')).includes(cas);
  return pct !== null ? pct <= 50 : !!outside;
}

/** Rule R13: alloy powders. The EU entries for these metals describe the pure metal powder. Aluminium, magnesium, zinc, zirconium or calcium at 15% or less in an alloy
 *  powder or part (rule R6b, extended to powders and to a single base metal) is bound in the alloy, so the pure-metal codes are not counted. An SDS combustible dust
 *  warning stays and goes to the owner (rule R4, NFPA 484 dust hazard analysis). */
function alloyPowder(p, cas, pct) {
  if (!cleanRead(p) || !POWDER_METALS.has(cas) || pct === null || pct > 15) return false;
  if (!/^(solid)?$/i.test(String(p.physicalState || '').trim())) return false;
  if (/paste|grease|slurry|compound|aerosol|spray|paint|primer|battery|cell\b/i.test(p.name)) return false;
  if (p.hazards.some(h => !h.fromCasTable && h.type !== 'Combustible dust' && POWDER_OWN.test(h.type))) return false;
  return alloyMatrix(p, false); // the reactive metal needs other metals printed as half or more
}

/** Rule R13, second part: the SDS classifies the powder itself (flammable solid, pyrophoric, self-heating or water-reactive). Its own classification of the
 *  physical hazards stands, and the pure-metal codes of an ingredient are not added on top (trust the SDS on these physical hazards). */
const sdsPowderClass = p => cleanRead(p) && p.hazards.some(h => !h.fromCasTable && /^(Flammable solid|Pyrophoric|Self-heating|Water-reactive)$/.test(h.type));

/** Drops powder-only metal hazards from a solid product that is not a powder. */
function clearMetals(rows, p) {
  const solid = solidMetal(p), out = [];
  for (const r of rows) {
    // The SDS can name the ingredient as the form without the powder hazards.
    const liquid = liquidCarrier(p, upperPercent(r.conc)?.value ?? null);
    const pct = upperPercent(r.conc)?.value ?? null;
    const alloy = alloyBound(p, r.cas, pct);
    const soft = !liquid && softCarrier(p, r.cas, pct);
    const apowder = !alloy && alloyPowder(p, r.cas, pct);
    const own = sdsPowderClass(p);
    // Rule R14: phosphorus in a metal alloy is a dissolved trace element, not the elemental red phosphorus the flammable-solid entry describes.
    const phos = r.cas === '7723-14-0' && cleanRead(p) && alloyMatrix(p) && !/phosph/i.test(p.name);
    if (!solid && !liquid && !alloy && !soft && !apowder && !own && !phos && !(cleanRead(p) && /\bnot\s+pow\s*der\b/i.test(r.name))) continue;
    const gone = POWDER_METALS.has(r.cas) || phos ? r.fresh.filter(c => POWDER_CODE.test(c)) : [];
    if (!gone.length) continue;
    out.push(r.name + ' ' + r.cas + ' (' + r.conc + '): ' + gone.join(', ') + (phos ? ' describes elemental phosphorus, and in a metal alloy it is a dissolved trace (rule R14)' : ' applies to the metal as a powder, and ' + (solid ? 'this product is a solid' + (p.solidArticle ? ' article (rule R15)' : '') : alloy ? 'the metal is bound in an alloy of other metals (rule R6)' : liquid ? 'this product is a ' + String(p.physicalState).toLowerCase() + ' with the metal suspended in it (rule R6)' : soft ? 'this product is a paste or grease with the metal held in it (rule R12)' : apowder ? 'the metal is bound in an alloy of other metals (rule R13)' : own ? 'the SDS classifies the product for these hazards itself (rule R13)' : 'the SDS says this is not powder')));
    r.fresh = r.fresh.filter(c => !gone.includes(c));
  }
  return out;
}

/** Drops the 'ingredient code in Section 3' hold when every code is settled by the same rules used for CAS list hits. */
function clearIngredientHold(p, table) {
  const q = p.questions.find(x => x.startsWith('Ingredient hazard to confirm'));
  if (!q || !cleanRead(p)) return [];
  const codes = q.split('for an ingredient')[0].match(/H\d{3}/g) || [];
  const listed = String(p.components || '').split('; ').map(x => ({cas: casOf(x), u: upperPercent(partConc(x))}));
  // An ingredient carries a code when the CAS list gives it, or when the SDS prints it on that ingredient's own row in Section 3.
  const codesOf = cas => [...new Set([...(table.codes[cas] || '').split(' ').filter(Boolean), ...(p.section3Codes?.[cas] || [])])];
  const carriersOf = c => listed.filter(i => codesOf(i.cas).includes(c));
  const shown = re => p.hazards.some(h => !h.fromCasTable && re.test(h.type));
  const state = String(p.physicalState || '');
  const soft = p.softSolid || SOFT.test(p.name + ' ' + (p.generalNotes || ''));
  const liquefied = /liquefied|refrigerated|cryogenic|\bLPG\b/i.test(p.name);
  const settled = c => {
    const e = entry(c), carriers = carriersOf(c);
    if (e && p.hazards.some(h => !h.fromCasTable && h.type === e.type)) return true; // the product already carries it
    if (sdsSaysNone(p) && carriers.length && carriers.every(i => atMost(i.u, 0.1))) return true;
    if (/^H22[4-7]$/.test(c)) { // the manufacturer's flash point work on the mixture is relied on
      if (highFlash(p) || shown(/flammable|combustible/i) || /^gas$/i.test(state) || (/^solid$/i.test(state) && (p.testedSolid || !soft))) return true;
      return /^(liquid)?$/i.test(state) && !soft && !(typeof p.flashPointF === 'number' && p.flashPointF < 200)
        && !p.questions.some(x => /warns that the product is flammable/i.test(x));
    }
    if (/^H(22[0-3]|270|280)$/.test(c)) return shown(/aerosol|gas/i) || (/^(solid|liquid)$/i.test(state) && !liquefied);
    if (POWDER_CODE.test(c)) return carriers.length > 0 && (sdsPowderClass(p) || carriers.every(i => (i.cas === '7723-14-0' && alloyMatrix(p)) || (POWDER_METALS.has(i.cas) && (solidMetal(p) || liquidCarrier(p, i.u?.value ?? null) || alloyBound(p, i.cas, i.u?.value ?? null) || softCarrier(p, i.cas, i.u?.value ?? null) || alloyPowder(p, i.cas, i.u?.value ?? null)))));
    if (/^H24[012]$/.test(c)) return carriers.length > 0 && carriers.every(i => weakPeroxide(i.cas, i.u, p));
    if (/^H27[12]$/.test(c)) return carriers.length > 0 && carriers.every(i => i.u && OXIDIZER[i.cas]?.(i.u.value) === '');
    if (carriers.length && carriers.every(i => r1Allows(c, i.u?.value ?? null, p, i.cas))) return true; // Rule R1
    const group = DILUTE.find(g => g.limits[c]);
    if (!group || (group.notGas && gasOrAerosol(p)) || !carriers.length) return false;
    // Add up every ingredient in the same group, as for CAS list hits.
    let sum = 0, below = false;
    for (const i of listed) {
      const limits = codesOf(i.cas).map(x => limitFor(group.limits, i.cas, x, p)).filter(Boolean);
      if (!limits.length) continue;
      if (!i.u) return false;
      sum += i.u.value / Math.min(...limits); below ||= i.u.below;
    }
    return sum < 1 || (sum === 1 && below);
  };
  if (!codes.length || !codes.every(settled)) return [];
  p.questions = p.questions.filter(x => x !== q);
  return ['SDS ingredient codes ' + codes.join(', ') + ': the product result and the ingredient percentages settle them'];
}

/** Rule R11: OSHA 1910.1200 Appendix D requires Section 3 to list every ingredient classified as a health hazard at or above its cut-off, which is 1% for
 *  acute toxicity and skin corrosion (Appendix A, A.0.4). On a sheet whose hazard section read cleanly and whose ingredient section was read, a CAS printed
 *  elsewhere on the sheet (exposure limits, regulatory lists) but not in Section 3 is therefore under 1%. That is below every limit for H314, H301, H302,
 *  H311 and H331, so those codes are not counted. Highly toxic codes (H300, H310, H330, limits at or under 0.5%) and physical hazards keep their hits. */
function clearUndisclosed(rows, p) {
  const s3 = p.section3Cas, listed = casTokens(String(p.components || ''));
  // A Section 3 that was read and lists no CAS number at all counts as a list too: nothing on the sheet reached the cut-off.
  if (!Array.isArray(s3) || !((s3.length && listed.length) || (p.section3Empty && !s3.length && !listed.length)) || !cleanRead(p)) return [];
  const gasLike = /^(gas|aerosol)$/i.test(String(p.physicalState || ''));
  const out = [];
  for (const r of rows) {
    if (s3.includes(r.cas) || listed.includes(r.cas)) continue;
    const gone = r.fresh.filter(c => /^H(314|301|302|311)$/.test(c) || (c === 'H331' && !gasLike));
    if (!gone.length) continue;
    out.push('Rule R11, ' + r.name + ' ' + r.cas + ': ' + gone.join(', ') + ' not counted; it is not listed in Section 3, so it is under the 1% disclosure cut-off (OSHA 1910.1200 Appendix D)');
    r.fresh = r.fresh.filter(c => !gone.includes(c));
  }
  return out;
}

/** Adds database hits to one material (mutates it). Returns true when something now needs a person. */
export function checkCas(p, table) {
  if (p.casChecked === table.version) return false;
  const list = casTokens(p.cas + '; ' + p.components).filter(validCas);
  const held = [...(p.oralNote ? [p.oralNote] : []), ...clearIngredientHold(p, table)];
  if (held.length) p.casCleared = held;
  if (!list.length) return false;
  p.casChecked = table.version;
  const parts = String(p.components || '').split('; ');
  const s3 = p.section3Cas, listedAll = casTokens(String(p.components || ''));
  const s3read = Array.isArray(s3) && ((s3.length && listedAll.length) || (p.section3Empty && !s3.length && !listedAll.length)) && cleanRead(p);
  const notes = [];
  const hits = [], add = new Map(), rows = [];
  for (const cas of new Set(list)) {
    const codes = (table.codes[cas] || '').split(' ').filter(c => entry(c) && !(p.oralSafe && /^H30[0-2]$/.test(c)));
    const fresh = codes.filter(c => {
      const e = entry(c);
      return !p.hazards.some(h => !h.fromCasTable && (h.type === e.type || (FIRE.test(e.type) && FIRE.test(h.type))));
    });
    if (!fresh.length) continue;
    const part = parts.find(x => x.includes(cas)) || '';
    const conc = partConc(part) || 'percentage not read';
    const name = part.split(' (CAS ')[0] || p.name;
    // Rule R18 (owner decision): hydrogen chloride's H331 is for the anhydrous gas. Its rat 1-hour LC50 is 3,124 ppm, above the IFC toxic gas limit of
    // 2,000 ppm, and hydrochloric acid mist is acute inhalation Category 4 (Health Canada WHMIS assessment). The acid stays corrosive by its own rules.
    if (cas === HCL && fresh.includes('H331')) { fresh.splice(fresh.indexOf('H331'), 1); notes.push('Rule R18, ' + name + ' ' + cas + ': H331 not counted; the code toxic limit is a 1-hour LC50 of 2,000 ppm, and hydrogen chloride is 3,124 ppm (rat)'); if (!fresh.length) continue; }
    // Rule R19 (owner decision): an ingredient that carries a health hazard code must be listed in Section 3 at 1% or more (OSHA Appendix D), so one
    // that is not listed is taken as under 1%, and that percentage is used by the other rules for its physical hits too (hydrogen peroxide band, R1).
    if (conc === 'percentage not read' && s3read && !s3.includes(cas) && !listedAll.includes(cas) && (table.codes[cas] || '').split(' ').some(c => /^H3\d\d$/.test(c))) {
      rows.push({cas, name, conc: '<1%', fresh});
      notes.push('Rule R19, ' + name + ' ' + cas + ': not listed in Section 3, so taken as under 1%');
      continue;
    }
    rows.push({cas, name, conc, fresh});
  }
  const cleared = [...held, ...notes, ...clearUndisclosed(rows, p), ...clearByState(rows, p), ...clearTrace(rows, p), ...clearFlammable(rows, p), ...clearMetals(rows, p), ...bandOxidizers(rows), ...clearPeroxide(rows, p), ...clearDilute(rows, p), ...clearBySdsClass(rows, p)];
  if (cleared.length) p.casCleared = cleared;
  for (const {cas, name, conc, fresh, oxidizer} of rows) {
    if (!fresh.length) continue;
    hits.push(name + ' ' + cas + ' (' + conc + '): ' + fresh.map(c => c + ' ' + entry(c).type.toLowerCase()).join(', '));
    for (const c of fresh) {
      const e = entry(c), row = add.get(e.type) || {category: e.category, codes: new Set(), cas: new Set()};
      row.codes.add(c); row.cas.add(cas); add.set(e.type, row);
      // Keep the most severe band when two named oxidizers are present.
      if (e.type === 'Oxidizer' && oxidizer && !(row.band > oxidizer)) row.band = oxidizer;
    }
  }
  if (!hits.length) return false;
  const none = p.hazards.find(h => h.type === NONE);
  if (none) { p.sdsNone = none; p.hazards = p.hazards.filter(h => h !== none); }
  for (const [type, r] of add) p.hazards.push({
    type, classification: (r.band || [...r.codes].join(', ')) + ' (ingredient CAS ' + [...r.cas].join(', ') + ')', category: r.category, fromCasTable: true,
    sdsEvidence: 'CAS list, not the SDS: ' + [...r.cas].join(', ') + ' is listed for ' + [...r.codes].join(', ') + '.',
    codeReference: p.hazards[0]?.codeReference || none?.codeReference || 'IBC/IFC',
    rationale: table.source + '. Reviewer validation required.', databaseChecks: []
  });
  p.questions = [...p.questions, 'CAS database hit not shown by the SDS result. Concentration decides: ' + hits.join('; ') + '.'];
  p.reviewedBy = ''; p.reviewedAt = '';
  return true;
}
