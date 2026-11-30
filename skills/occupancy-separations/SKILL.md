---
name: occupancy-separations
description: Required separation between occupancy groups in a mixed-occupancy building per IBC Section 508 and Table 508.4 (user picks 2021 or 2024), plus the accessory and nonseparated options. Deterministic; no AI required.
---

# Occupancy separations (IBC 508, Table 508.4; 2021 or 2024)

Tool: `occupancy-separations/` (browser app, or `node occupancy-separations/run.mjs input.json`; exit 0 nothing needed, 1 a rated or not-permitted pair, 2 unresolved, 3 bad input). The rule engine decides; AI may only help gather inputs.

## Input
Flat JSON: `edition` ("2021" or "2024", never assumed), `sprinklered` (throughout per 903.3.1.1), one `g_<group>` true per group present (A, E, I-1, I-2, I-3, I-4, R, F-1, F-2, M, S-1, S-2, U, B, H-1 to H-5), `groupsComplete` (true when that list is every group in the building; without it a missing group is unknown, not absent), and for the accessory test `mainGroup`, `accessoryAreaSqft`, `storyAreaSqft`, `accessoryTabularSqft`. `--example` prints a template.

From a Revit room schedule export with an Occupancy column: parse with `parseRoomSchedule` (in `incidental-uses/core.mjs`), then `groupsFromRooms(rooms)` in `occupancy-separations/core.mjs` gives the groups present and their areas. Rooms whose occupancy text is not recognized are listed in `unmatched` and must keep `groupsComplete` unset.

## Default stance
Most mixed-use buildings use the accessory (508.2) or nonseparated (508.3) option, with no rated occupancy separation. The tool must never present Table 508.4 as a requirement. `sep-required` answers first: a separation is forced only for Group H-1 to H-5 (508.2.4, 508.3.3) and dwelling or sleeping units in I-1 or R (Section 420, cited, not evaluated). The separated option (508.4) is statuses `OPTION`, shown last, and a not-permitted pair is only a finding under that option.

## Output
`pairs`: for each pair of groups present, `required` is `'N'` (none), `'NP'` (not permitted), or hours, with the table notes that apply. `provisions`, in order: `sep-required`, 508.1, 508.3 (nonseparated), 508.2 (accessory, 10 percent of the story), 508.4 (separated, optional) and its table notes.

## Rules
- Blank or unknown is never "no". Statuses: APPLIES, DOES_NOT_APPLY, UNRESOLVED, EXEMPT.
- Table 508.4 is the same in the 2021 and 2024 IBC (compared cell by cell). Group H rows agree with `h-occupancy-requirements`.
- Always report `notEvaluated`: allowable area and height, fire areas and Chapter 9 triggers, Section 420 dwelling unit separations, fire barrier construction.
- Source: the 2021 and 2024 IBC with commentary in the private code library (not in the repository).
