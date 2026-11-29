---
name: height-area-check
description: Screen building height, stories and area per story against IBC Tables 504.3, 504.4 and 506.2, with frontage increase and mixed occupancies. Deterministic; no AI required.
---

# Height and Area Check (screening)

Tool: `height-area/`. Schemas: `fireToolshed.heightAreaAssessment.v1` (result), `fireToolshed.heightAreaTables.v1` (table set).

## Modes
| Mode | How |
|---|---|
| No AI (default) | Browser app, or `node height-area/run.mjs assess input.json out.json [--tables verified.json]` |
| AI assist (optional) | AI may draft the input JSON from plans or a program, or transcribe a code table into a tables file. A human checks every value. The rule engine alone decides the result. |

## Inputs
Construction type, sprinkler condition (NS, S = NFPA 13, S13R and S13D for Group R only), stories above grade plane, height in feet, optional frontage (perimeter, frontage length, open width), occupancy groups, mixed method (nonseparated or separated), area per story per occupancy. `node height-area/run.mjs example` prints a template.

## Rules
- Table values are DATA, one set per edition. 2021 (Tables 504.3, 504.4, 506.2) and 2024 (same tables) are transcribed from the ICC Code and Commentary editions (user screenshots); the 2024 tables equal the 2021 tables cell for cell. Footnotes are not applied (NS rows are for existing buildings only; Group U greenhouse note). Each result lists every cell used and whether it came from a code table. Other editions need a tables file (`fireToolshed.heightAreaTables.v1`).
- Never fill a missing cell from memory. Missing or unknown inputs give UNRESOLVED, never PASS. A failed limit stands even when other items are unresolved.
- Blank area is unknown, not zero.
- Frontage: If = [F/P - 0.25] x W/30, W capped at 30 ft, requires W of at least 20 ft; applied to the nonsprinklered tabular area.
- Nonseparated mixed occupancy: most restrictive allowance (508.3.2). Separated: sum of area ratios per story at most 1 (508.4.2). Building-total and four-plus-story ratio checks are edition-dependent and reported as CHECK.
- Not evaluated: grade plane, basements, mezzanines, fire walls, unlimited area (507), Group H special rules, separation ratings, local amendments.

## Stop and ask
Any "not loaded" cell that decides the result, table footnotes (e.g. the Group U greenhouse note), anything the adopted code or local amendments change.
