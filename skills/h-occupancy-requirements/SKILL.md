---
name: h-occupancy-requirements
description: Once a building or area is Group H, list what the 2021 IBC Section 415 requires (sprinklers, emergency alarms, setbacks, detached building test, separation from other occupancies, special provisions). Deterministic; no AI required.
---

# Group H occupancy requirements (2021 IBC Section 415)

Tool: `h-occupancy-requirements/` (browser app, or `node h-occupancy-requirements/run.mjs input.json`; exit 0 nothing applies, 1 something applies, 2 unresolved, 3 bad input). The rule engine decides; AI may only help gather the inputs, and a human checks every value.

## When to use
After the H-Class Assigner (`h-class-assigner`) shows which Group H occupancies are triggered. This tool does not classify. It is 2021 IBC only; it does not apply the IFC.

## Input
Flat JSON of yes/no/unknown values and numbers: h1 to h5, sprinklered, occAE, occI134, occI2, occR, occF2S2U, occBFMS1, storage, rank34Transport, perimeterExteriorPct, exLiquidOpen500, exLiquidClosed1000, exSprayBooth, setbackFt, h2AreaSqft, explosiveMaterials, the Table 415.6.5 quantities (expl_maq, expl14c_tons, ox4_maq, unstDet_maq, ox3_tons, ox2_tons, opDet_maq, opI_maq, opII_tons, opIII_tons, un3_tons, un3_cf, un2_tons, un2_cf, wr3_tons, wr2_tons, pyroGas_cf), and the special-provision answers (multipleHazards, waterReactives, floorMaterials, tanksInBuilding, tankMixedOcc, tankOneStory, tankClassI_II_IIIA, tankClassI, lpg, dryCleaning, gasRooms, corrosiveToxicStorage, highlyToxicOpen). `--example` prints a template.

## Rules
- Blank or unknown is never "no". Report UNRESOLVED and ask for the fact.
- Statuses: APPLIES, DOES_NOT_APPLY, UNRESOLVED, EXEMPT. Every result cites its IBC section.
- `detachedBuildingRequired` (true, false or null) comes from Table 415.6.5; "maximum allowable quantity" rows need a yes or no against Table 307.1(1).
- Always report the `notEvaluated` list: Group H-5 detail (415.11), the IFC, height and area, egress, separation between H groups.
- Source: the 2021 IBC with commentary in the private code library (not in the repository).
