---
name: iebc-work-classification
description: Classify work under the 2021 IEBC (Level 1, 2, 3, addition, repair, historic) and screen a change of occupancy against Section 1011 with no AI. Use for existing-building code analysis.
---
# IEBC 2021 work classification and change of occupancy

Tool: `iebc-change-of-occupancy/` (browser app, or `node iebc-change-of-occupancy/run.mjs input.json`). The rule engine decides; AI may only help gather the inputs.

## Rules
- Blank or unknown is never "no". Ask for the missing fact or report UNRESOLVED.
- 2021 IEBC only. Refuse other editions.
- Level 2 is work area 50% or less of building area (exactly 50% is Level 2); Level 3 is over 50%. Level 1-only work over 50% raises a check for the AHJ.
- A change of use alone (no change of classification, same Condition, same Chapter 9 thresholds) goes to Sections 1002 to 1010, not 1011 (1001.2.1).
- Change of occupancy needs the current IBC to require a greater degree of safety AND a change of classification, purpose, level of activity or use.
- Table 1011 category 1 is the highest hazard; a lower new number means higher hazard.

## Input keys
See `FIELDS` in `data.mjs`: alteration, levelTwoWork, levelTwoOnlyNonfixed, addition, repair, historic, workAreaSf, buildingAreaSf, oldGroup, newGroup (R-4 needs Condition 1 or 2), purposeChange, useChange, codeRequiresGreater, differentThreshold, ch9SprinklerNew, ch9AlarmNew, existingAlarm, ircDwelling, ircTownhouse, stories, occupantLoad, sprinklered, highRisePriorPermit, lotLine3ft, chemWaste, plus the Chapter 10 extras (specialUse, incidentalUse, storageRoom250, riskHigher, riskIV, rc12to3, sdsLow, newAreaPct, dcr5, operationalAccessRC4, specialOcc70, kitchenOrVent, plumbingDifferent, occLoadIncreasePct, foodHandling, greaseWaste).

## Output
`classification`, `changeOfOccupancy`, `hazard` (HIGHER, EQUAL, LOWER per table), `chapters`, `provisions` (TRIGGERED, NOT_TRIGGERED, UNRESOLVED, EXEMPT with section numbers) and `notEvaluated`. Always report the notEvaluated list; Chapters 7, 8, 11, 12 and most of Chapter 9 are not loaded; Chapter 10 Sections 1001 to 1011 and Chapter 9 Sections 905 and 906.1 to 906.2 are. Add keys elevatorService and substantialStructural. For the new occupancy's sprinkler and alarm triggers use `fire-systems-triggers`; for Group H use `h-class-assigner`.
