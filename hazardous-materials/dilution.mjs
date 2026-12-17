// In-use dilutions. A concentrate and the solution it is mixed into are two materials in a room: each is stored and used in its
// own quantities, and the code limits apply to each. This builds the diluted record from the concentrate.
//
// What carries over, and why:
//   The hazards the SDS gives the product carry over unchanged. GHS 3.1.3.5.2 lets a diluted mixture take the tested mixture's
//   classification, and nothing on the sheet says what the solution is. A reviewer decides whether a hazard drops out.
//   The ingredient percentages are scaled by the dilution, so every rule that turns on concentration (the corrosive mixture
//   limit, the toxic cut-offs, the oxidizer bands, the Appendix E classes) sees the solution's own numbers.
import {uid} from './bulk-core.mjs?v=20261217b';

const DILUTED = /\(diluted to [\d.]+%\)$/;

/** Scales one printed percentage ("5 - 10%", "≤ 0.5%", "27.5%") by the dilution. Keeps the shape of the range and its signs. */
export function scalePercent(text, factor) {
  const t = String(text ?? '').trim();
  if (!t) return '';
  const scale = n => {
    const v = Number(n) * factor;
    if (!Number.isFinite(v)) return n;
    // Keep enough figures for a strong concentrate taken down to a fraction of a percent.
    const digits = v >= 1 ? 2 : v >= 0.01 ? 4 : 6;
    return String(Number(v.toFixed(digits)));
  };
  return t.replace(/\d+(?:\.\d+)?/g, scale);
}

/** The components string with every percentage scaled. Entries with no percentage are left as they are. */
export function scaleComponents(components, factor) {
  return String(components ?? '').split('; ').filter(Boolean).map(part => {
    const m = part.match(/^(.*?)(\s*(?:[<>]=?|[≤≥~])?\s*\d+(?:\.\d+)?(?:\s*(?:-|–|to)\s*(?:[<≤]=?)?\s*\d+(?:\.\d+)?)?\s*%)$/);
    if (!m) return part;
    // Water is what the concentrate is mixed into, so in the solution it is the balance, not a scaled share.
    if (part.includes('7732-18-5')) return m[1] + ' (balance in the solution)';
    return m[1] + ' ' + scalePercent(m[2], factor).trim();
  }).join('; ');
}

/** The percentage the concentrate is mixed to, as a number between 0 (exclusive) and 100 (exclusive), or null. */
export function dilutionPercent(value) {
  const v = Number(String(value ?? '').replace('%', '').trim());
  return Number.isFinite(v) && v > 0 && v < 100 ? v : null;
}

/** Builds the diluted material from a concentrate. Returns the new record, or throws when the figure is not a dilution. */
export function dilutedProduct(p, percent, id = uid('MAT')) {
  const pct = dilutionPercent(percent);
  if (pct === null) throw Error('A dilution is a percentage above 0 and below 100.');
  if (p.dilutionOf) throw Error('This record is already a dilution. Dilute the concentrate instead.');
  const factor = pct / 100;
  const name = String(p.name || '').replace(DILUTED, '').trim() + ' (diluted to ' + pct + '%)';
  const note = 'Diluted to ' + pct + '% of the concentrate (' + (p.name || p.id) + '). Ingredient percentages are scaled by '
    + pct + '%. The hazards the SDS gives the product carry over: GHS 3.1.3.5.2 lets a diluted mixture take the tested mixture\'s '
    + 'classification, so a reviewer decides whether any of them drops out at this strength.';
  return {
    ...structuredClone(p),
    id,
    name,
    dilutionOf: p.id,
    dilutionPercent: pct,
    components: scaleComponents(p.components, factor),
    concentration: scalePercent(p.concentration, factor),
    ph: '', // the solution's pH is not the concentrate's and is not calculated
    reviewedBy: '',
    reviewedAt: '',
    identityStatus: 'Proposed',
    reviewerNotes: String(p.reviewerNotes || ''),
    generalNotes: [String(p.generalNotes || ''), note].filter(Boolean).join(' '),
    hazards: (p.hazards || []).map(h => ({...structuredClone(h), rationale: (h.rationale || '') + ' Carried over to the ' + pct + '% solution.'})),
    questions: ['In-use dilution: confirm the hazards of the ' + pct + '% solution. The pH of the solution was not calculated, and a'
      + ' corrosive or toxic hazard the SDS gives the concentrate may not hold at this strength (IFC 5001.2.2: a mixture is'
      + ' classified as a whole).'],
    autoRules: [], projectNotes: [], ownerItems: [],
    // The concentrate's CAS check does not carry over: the rules run again on the scaled percentages.
    casChecked: '', casCleared: [], oralSafe: false, oralNote: '',
  };
}

/** Adds the diluted record to a workspace next to its concentrate. Returns the new record. */
export function addDilution(w, productId, percent) {
  const p = w.products.find(x => x.id === productId);
  if (!p) throw Error('Material not found.');
  const made = dilutedProduct(p, percent);
  if (w.products.some(x => x.dilutionOf === p.id && x.dilutionPercent === made.dilutionPercent)) throw Error('This dilution of the material already exists.');
  w.products.splice(w.products.indexOf(p) + 1, 0, made);
  return made;
}
