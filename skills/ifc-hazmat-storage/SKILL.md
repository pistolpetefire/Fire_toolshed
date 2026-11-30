---
name: ifc-hazmat-storage
description: For hazardous materials storage over the maximum allowable quantity, list what IFC Section 5004 requires (2024 IFC loaded; 2021 IFC is an empty slot, not loaded). Deterministic; no AI required.
---

# IFC hazardous materials storage (Chapter 50, Section 5004)

Tool: `ifc-hazmat-storage/` (browser app, or `node ifc-hazmat-storage/run.mjs input.json`; exit 0 nothing applies, 1 something applies, 2 unresolved or edition not loaded, 3 bad input). The rule engine decides; AI may only help gather inputs.

## Edition
The user chooses `edition`: "2021" or "2024". Only 2024 is loaded. "2021" returns `editionStatus: "NOT_LOADED"` with no provisions; never answer 2021 from the 2024 rules. The slot to fill is `ifc-hazmat-storage/ifc-2021.mjs` (instructions are at the top of that file). It needs the 2021 IFC book.

## Input
Flat JSON: edition, exceedsMAQ (from the MAQ Control Area tool or H-Class Assigner), indoor, outdoor, storageAreaSqft, hasLiquids, hasSolids, liqLargestGal, liqAggGal, solLargestLb, solAggLb, material (a Table 5004.2.2 row key; run once per material), palletsOutdoor, incompatible, electricSystems, failSafe, ventExemptStorage, tempSensitive, pressureTanks, weatherCover. `--example` prints a template. `fromAssignment(result)` fills exceedsMAQ from an H-Class Assigner result.

## Rules
- Blank or unknown is never "no". Statuses: APPLIES, DOES_NOT_APPLY, UNRESOLVED, EXEMPT. Every result cites its IFC section.
- Table 5004.2.2 rows for organic peroxides, oxidizers, unstable (reactive) and water reactive materials are UNRESOLVED until confirmed against the printed table. Flammable and combustible liquids, cryogenic fluids and explosives defer to Chapters 57, 55 and 56.
- Always report `notEvaluated`: Sections 5001, 5003, 5005, material chapters 51 to 67, Section 911, sprinkler and drainage design.
- Source: the 2024 IFC with commentary in the private code library (not in the repository).
