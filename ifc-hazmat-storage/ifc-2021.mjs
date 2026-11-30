// ============================================================================
// 2021 IFC: NOT LOADED.  This file is the slot for it.
// The 2021 IFC was not available when this tool was built, so nothing here is invented.
// Until RULES below has entries and LOADED is true, choosing "2021" shows "2021 IFC not loaded".
//
// To fill it in, for each Chapter 50 provision in the 2021 IFC add one entry to RULES in the same shape the 2024 rules use
// (see ifc-2024.mjs). Copy a 2024 rule, then check each of: the section number, the wording of the requirement, every quantity,
// and every exception against the 2021 book. Do not copy a 2021 rule from 2024 without checking it.
//
//   {id: 'ifc-5004-5', section: '5004.5', title: 'Automatic sprinkler systems', detail: 'short paraphrase of the 2021 text',
//    when: c => c.all3([c.exceeds, c.indoor])}
//
// c gives: c.i (the raw input), c.tri(v), c.num(v), c.any3(list), c.all3(list), c.not3(v),
//          c.exceeds, c.indoor, c.outdoor (each true, false or null), plus the other fields as c.i.<name>.
// Optional keys: finding (c) => string, exceptions (c) => [{text, state: 'MET'|'NOT_MET'|'UNKNOWN'}], note.
// Table 5004.2.2 for 2021, if it differs from 2024, goes in TABLE_5004_2_2_2021 (same row shape as data.mjs), else leave null to use the 2024 table
// only after confirming the two tables match.
// ============================================================================
export const LOADED = false;
export const RULES = [];
export const TABLE_5004_2_2_2021 = null;
