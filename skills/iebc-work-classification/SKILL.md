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
`classification`, `changeOfOccupancy`, `hazard` (HIGHER, EQUAL, LOWER per table), `chapters`, `provisions` (TRIGGERED, NOT_TRIGGERED, UNRESOLVED, EXEMPT with section numbers) and `notEvaluated`. Always report the notEvaluated list; Chapter 7 (as `level1Provisions`, applies at every alteration level), Sections 901 to 904 (in `levelProvisions`), Chapter 11 (as `additionProvisions`) and Section 1203 (as `historicFireProvisions`, from ICC screenshots) and Section 1204 (as `historicProvisions`) are loaded; Chapter 8 (Sections 804.4 to 804.12 and 805.2, returned as `level2Provisions`) and Chapter 9 (905 and 906.1 to 906.2) are partly loaded; Chapter 10 Sections 1001 to 1011 are loaded. Add keys elevatorService and substantialStructural. 802.2 to 803.3 keys: highRise75, sharedExitsOrOL30, ibcRequiresSprinklers, riserSupplyAtFloor, waterAdequate, windowlessStory, workOver50ft, careRecipientsOver30, workAreaSmokeCompPct. Also: floodSubstantial, newFinishes, windowSashReplaced, windowSillIn, window4inSphere, windowGradeDropIn, windowOver75ft, escapeWindowReplaced, reroofing, intruderLocks, recircCfmOver15000, boilerRoom, boilerSteamPsi, boilerHotWaterPsi, boilerBtuh, boilerRoomSprinklered, existingStairway, dwellingWallsDiscontinuous, finishesRemoved, classroomsUnder20000cf, ruChutes, upholsteredAreaSf, table90321, ibcRequiresAlarm, ibcRequiresAutoDetect. Section 906 keys: sdc (A to F), groupRSmallLightFrame, lowestStoryOnly, concreteMasonryFlexibleDiaphragm, urmBuilding, urmBearingWalls, urmParapets, urmPartitions, structEvalDemonstrates. Also: historicCannotConformHazard, altLifeSafetyApproved, latPlasterFinish, historicFinishes, exitSignDamagesHistoric. Also: verticalOpening, openingStories, floorAreaSf, unitsPerFloor, ibcNotRequiredOpenings, openingBlocked, sprinklersRequired803, sprinklersAddedThroughout, reconfiguredSpaces, mechVentAltered, newContaminantDevices, areaExceedsIBC, infillOrAppendage, fireAreaIncreased, additionIndependent. Level 2 keys: occGroup, workAreaFloorPct, singleExit, fireEscape, mezzanine, mezzanineOL, mezzanineTravelFt, roomOL, travelFt, careSuites, egressDoorOL, exitEnclosureNotRequired, corridorRated, deadEndFt, deadEndExisting, fireAlarmThroughout, refugeAreaAltered, loadIncrease5, capacityDecrease. For the new occupancy's sprinkler and alarm triggers use `fire-systems-triggers`; for Group H use `h-class-assigner`.
