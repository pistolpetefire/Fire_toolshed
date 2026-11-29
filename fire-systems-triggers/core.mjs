// Rule engine: no AI, no network. Reads rules.mjs and evaluates against input.
import { RULES, FIELDS, GROUPS, NOT_EVALUATED } from './rules.mjs';

export function questions(fireAreas) {
  const building = new Set();
  const fa = fireAreas.map((a, index) => {
    const keys = new Set();
    const g = a.group;
    if (g) for (const r of RULES) if (r.groups?.includes(g) || !r.groups) for (const k of r.needs || []) keys.add(k);
    for (const k of keys) if (FIELDS[k]?.scope === 'building') building.add(k);
    return { index, keys: [...keys].filter(k => FIELDS[k]?.scope !== 'building') };
  });
  return { building: [...building], fireArea: fa };
}

export function evaluate(input) {
  const areas = (input.fireAreas || []).map((fa, i) => {
    const rules = [];
    for (const r of RULES) {
      if (r.groups && fa.group && !r.groups.includes(fa.group)) continue;
      const unknown = (r.needs || []).filter(k => {
        const v = (FIELDS[k]?.scope === 'building' ? input.building : fa)?.[k];
        return v == null || v === '';
      });
      let status = 'TRIGGERED';
      if (unknown.length) status = 'UNRESOLVED';
      else if (r.when && !r.when(fa, input.building || {})) status = 'NOT_TRIGGERED';
      rules.push({ cite: r.cite, summary: r.summary, status, exceptions: r.exceptions || [], unknown });
    }
    return { name: fa.name, rules };
  });
  return { ok: true, areas, notEvaluated: NOT_EVALUATED };
}

export { FIELDS, GROUPS, RULES, NOT_EVALUATED };
export const EXAMPLE_INPUT = { fireAreas: [{ name: 'Example', group: 'B' }], building: {} };
