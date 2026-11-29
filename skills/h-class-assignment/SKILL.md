---
name: h-class-assignment
description: Screen a building's hazardous-material inventory against IFC maximum allowable quantities per control area and report which Group H occupancies are triggered. Deterministic; no AI required.
---

# H-Class Assignment (screening)

Tool: `h-class-assigner/` in the Fire Toolshed. Schema `fireToolshed.hClassAssignment.v1`. Engine: `maq-control-area/assets/maq-engine.js` (IFC 2021 and 2024 Tables 5003.1.1(1)/(2), 5003.8.3.2).

## Modes
| Mode | How |
|---|---|
| No AI (default, secure) | Browser app, or `node h-class-assigner/run.mjs assess input.json out.json` |
| AI assist (optional) | AI may draft the input JSON or suggest hazard mappings from Assessor output. A human confirms every mapping. The rule engine alone decides the result. |

## Inputs
Project: edition (2021/2024), sprinklered, cabinets/cutoff notes, story. Control areas with materials: hazard key, storage/closed/open quantities, unit. Or import a Hazardous Materials Assessor export (`from-assessor`), then review the mapping table.

## Rules
- Blank = unknown, never zero. Zero must be entered deliberately.
- Unknown or unmapped items give UNRESOLVED, never "Group H not required".
- WITHIN MAQ is reported only when every quantity is known and mapped.
- Triggered groups are all listed. The tool does not choose a controlling group; the engineer does.
- No mass/volume conversion without density; no cross-family conversion.
- Defaults are flagged as assumptions (e.g. flammable gas assumed High burning velocity in 2024).
- Amendments and local rules are not loaded.

## Procedure
1. Set edition and sprinkler/cabinet status.
2. Enter or import materials per control area; resolve every "assumed" or "skip" mapping.
3. Run assessment; read Drivers and Fix-it options.
4. Export JSON/Excel; engineer of record and AHJ confirm classification.

## Stop and ask
Mixed-hazard materials, unmapped hazards, unit conversions needing density, or any local amendment.
