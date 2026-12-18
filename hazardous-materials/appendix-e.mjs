// IFC Appendix E hazard categories: the chemicals the appendix names as examples of a water-reactive, unstable (reactive)
// or organic peroxide class. The GHS statements on an SDS give a category, never an IFC class, so these classes can only come
// from the chemical itself. Sources: IFC Appendix E, E102.1.8 (organic peroxides), E102.1.10 (unstable reactive) and
// E102.1.11 (water-reactive), which the 2015, 2021 and 2024 editions carry with the same examples.
//
// How a class is used (rules R22 to R24):
//   Class 1 of either list has no quantity limit in IFC Table 5003.1.1(1), so naming it changes no MAQ. It is recorded for
//   the inventory whenever the chemical is in the product.
//   Class 2 and above do change the limits, and a dilute mixture of a listed chemical is not automatically that class
//   (IFC 5001.2.2 classifies a mixture as a whole), so the concentration decides and a person settles it.
//   Where the appendix itself gives a concentration, that concentration governs and no person is needed.
import {casTokens, validCas} from './cas.mjs?v=20261203h';
import {upperPercent, partConc} from './cas-check.mjs?v=20261218a';

// CAS numbers of the named examples. Chemicals whose CAS number could not be confirmed are left out: a missing entry
// changes nothing, a wrong one would misclassify a product.
export const WATER_REACTIVE = {
  '1310-73-2': 1,  // sodium hydroxide
  '108-24-7': 1,   // acetic anhydride
  '7550-45-0': 1,  // titanium tetrachloride
  '10025-67-9': 1, // sulfur monochloride
  '7664-93-9': 2,  // sulfuric acid
  '75-20-7': 2,    // calcium carbide
  '7440-70-2': 2,  // calcium metal
  '7440-09-7': 2,  // potassium metal
  '7440-23-5': 2,  // sodium metal
  '1313-60-6': 2,  // sodium peroxide
  '10025-78-2': 2, // trichlorosilane
  '97-93-8': 3,    // triethylaluminum
  '75-24-1': 3,    // trimethylaluminum
  '557-20-0': 3,   // diethylzinc
};

export const UNSTABLE = {
  '64-19-7': 1,    // acetic acid
  '109-99-9': 1,   // tetrahydrofuran
  '79-10-7': 2,    // acrylic acid
  '79-41-4': 2,    // methacrylic acid
  '100-42-5': 2,   // styrene
  '108-05-4': 2,   // vinyl acetate
  '107-02-8': 2,   // acrolein
  '302-01-2': 2,   // hydrazine
  '7601-89-0': 2,  // sodium perchlorate
  '75-52-5': 3,    // nitromethane
  '7601-90-3': 3,  // perchloric acid
  '79-21-0': 4,    // peroxyacetic acid
};

// Where the appendix gives the concentration itself. Hydrogen peroxide: "35 percent to 52 percent" is Class 1 and
// "greater than 52 percent" is Class 3, with nothing below 35 percent named.
export const UNSTABLE_BANDS = {
  '7722-84-1': v => (v > 52 ? 3 : v >= 35 ? 1 : 0),
};

// Organic peroxide classes the appendix gives by concentration. Peroxyacetic acid 43 percent is Class II; the appendix
// names no lower concentration, and the same acid is an unstable (reactive) Class 4 example, so a weaker solution is not
// read as a class of its own.
export const PEROXIDE_BANDS = {
  '79-21-0': v => (v >= 43 ? 'Class II' : ''),
};

const ROMAN = {1: 'Class 1', 2: 'Class 2', 3: 'Class 3', 4: 'Class 4'};
const E = {waterReactive: 'IFC Appendix E, E102.1.11', unstable: 'IFC Appendix E, E102.1.10', peroxide: 'IFC Appendix E, E102.1.8'};

/** The ingredients of a material as {cas, conc, name, percent}. percent is the upper end of the printed range, or null. */
export function ingredients(p) {
  const parts = String(p.components || '').split('; ').filter(Boolean).map(x => {
    const cas = casTokens(x).filter(validCas)[0] || '';
    const conc = partConc(x);
    return {name: x.split(' (CAS ')[0], cas, conc, percent: upperPercent(conc)?.value ?? null};
  }).filter(x => x.cas);
  for (const cas of casTokens(String(p.cas || '')).filter(validCas)) {
    if (!parts.some(x => x.cas === cas)) parts.push({name: '', cas, conc: '', percent: null});
  }
  return parts;
}

/** Appendix E classes for one material: rows to add and questions to ask. Pure; the caller applies them. */
export function appendixEClasses(p) {
  const hazards = [], questions = [];
  const has = type => (p.hazards || []).some(h => h.type === type && !h.fromCasTable);
  const already = (type, cls) => (p.hazards || []).some(h => h.type === type && h.classification === cls);
  const state = String(p.physicalState || '').toLowerCase();
  const gas = /^gas$/.test(state);

  const add = (type, cls, basis, why) => {
    if (already(type, cls)) return;
    hazards.push({type, classification: cls, category: 'Physical', calculated: true, sdsEvidence: basis,
      codeReference: p.hazards?.[0]?.codeReference || 'IBC/IFC', databaseChecks: [],
      rationale: 'Read by fixed rules from the SDS and the code (no AI). ' + why + ' Reviewer validation required.'});
  };

  for (const i of ingredients(p)) {
    const where = (i.name ? i.name + ' ' : '') + 'CAS ' + i.cas + (i.conc ? ' (' + i.conc + ')' : ' (percentage not read)');
    // An ingredient under 1% is below the concentration at which a hazardous ingredient has to be disclosed at all
    // (OSHA 1910.1200 Appendix D), so an appendix example naming the pure chemical cannot describe the mixture.
    const trace = i.percent !== null && i.percent < 1;

    // Water-reactive (E102.1.11)
    const wr = WATER_REACTIVE[i.cas];
    if (wr === 1) {
      add('Water reactive', ROMAN[1], where + '; ' + E.waterReactive,
        'Rule R22: ' + E.waterReactive + ' names this chemical as a water-reactive Class 1 example. Class 1 has no quantity limit in IFC Table 5003.1.1(1), so it is recorded and changes no MAQ.');
    } else if (wr >= 2 && !trace && !already('Water reactive', ROMAN[wr])) {
      questions.push('Water-reactive class to confirm: ' + E.waterReactive + ' names ' + where + ' as a Class ' + wr
        + ' example. A mixture is classified as a whole (IFC 5001.2.2), so the concentration decides whether the product is water-reactive Class ' + wr + '.');
    }

    // Unstable (reactive) (E102.1.10), by name or by the concentration the appendix gives
    const banded = UNSTABLE_BANDS[i.cas] && i.percent !== null ? UNSTABLE_BANDS[i.cas](i.percent) : 0;
    const un = banded || UNSTABLE[i.cas] || 0;
    const bandText = banded ? ' at ' + i.conc : '';
    if (un === 1) {
      add('Unstable (reactive)', ROMAN[1], where + '; ' + E.unstable,
        'Rule R23: ' + E.unstable + ' names this chemical' + bandText + ' as an unstable (reactive) Class 1 example. Class 1 has no quantity limit in IFC Table 5003.1.1(1), so it is recorded and changes no MAQ.');
    } else if (un >= 2 && banded) {
      add('Unstable (reactive)', ROMAN[un] + (gas ? ' (gas)' : ' (solid or liquid)'), where + '; ' + E.unstable,
        'Rule R23: ' + E.unstable + ' gives this chemical' + bandText + ' as an unstable (reactive) Class ' + un + ' example, with the concentration stated in the code.');
    } else if (un >= 2 && !trace && !already('Unstable (reactive)', ROMAN[un])) {
      questions.push('Unstable (reactive) class to confirm: ' + E.unstable + ' names ' + where + ' as a Class ' + un
        + ' example. A mixture is classified as a whole (IFC 5001.2.2), so the concentration decides whether the product is unstable (reactive) Class ' + un + '.');
    }

    // Organic peroxide class, where the appendix gives one by concentration
    const band = PEROXIDE_BANDS[i.cas] && i.percent !== null ? PEROXIDE_BANDS[i.cas](i.percent) : '';
    if (band) {
      add('Organic peroxide', band, where + '; ' + E.peroxide,
        'Rule R24: ' + E.peroxide + ' gives this chemical at ' + i.conc + ' as an organic peroxide ' + band + ' example.');
    } else if (PEROXIDE_BANDS[i.cas] && has('Organic peroxide')) {
      questions.push('Organic peroxide class to confirm: the SDS classifies the product as an organic peroxide, and ' + E.peroxide
        + ' gives ' + where + ' only at 43 percent (Class II). The IFC class (UD, I to V) comes from test data, not from the GHS type.');
    }
  }

  // A GHS type is not an IFC class: an organic peroxide the code cannot class by concentration still needs one.
  if (has('Organic peroxide') && !hazards.some(h => h.type === 'Organic peroxide')
    && (p.hazards || []).every(h => h.type !== 'Organic peroxide' || /^Type/i.test(h.classification))
    && !questions.some(q => q.startsWith('Organic peroxide class'))) {
    questions.push('Organic peroxide class to confirm: the SDS gives a GHS type, which is not an IFC class. The IFC class (UD, I to V) decides the quantity limits (IFC Table 5003.1.1(1)) and comes from test data or ' + E.peroxide + '.');
  }
  return {hazards, questions};
}
