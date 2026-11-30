---
name: dod-fire-alarm
description: For DoD projects, list what UFC 3-600-01 Section 9-18 (fire alarm systems) and 9-19 (carbon monoxide detection) require. Deterministic; no AI required. Not for civilian IFC projects.
---

# DoD fire alarm and CO detection (UFC 3-600-01, Change 6)

Tool: `dod-fire-alarm/` (browser app, or `node dod-fire-alarm/run.mjs input.json`; exit 0 nothing applies, 1 something applies, 2 unresolved, 3 bad input). The rule engine decides; AI may only help gather the inputs, and a human checks every value.

## When to use
DoD projects governed by UFC 3-600-01. UFC 3-600-01 uses NFPA 1 where the IBC points to the IFC, so do not use the IFC tool (`fire-alarm-features`) on DoD work.

## Input
Flat JSON of yes/no/unknown values. Keys: service (Army, Navy, Air Force, Marine Corps, Other DoD), alarmRequired, newOrModified, mnsRequired, abaApplies, fapConnectedToOther, otherSystemRelied, wirelessInterior, existingMgmtDetection, sprinklerMonitorOnly, panelAtPrimaryEntrance, detectionBeyondRequired, exemptionApproved, destratFans, waterflowSwitches, dryPreaction, valveTamper, hazardousWet, sleepingOrDuty, inpatientHealthcare, openBayHousing, underfloorDetectors, powerDisconnect, voiceEvac, floors, sleepingRooms, unoccupiedOver900, loudUnoccupied, officePersons, singlePersonOffice, hearingImpaired, singleStory, exteriorCircuits, extDeviceLightningProtected, unfinishedAreas, finishedAreas, opticalFlame, releasingPanel, smallFacilityCombined, multiplePanels, fuelBurning, hvacFuelBurning, largeOpenOver12, faSystemProvided. `--example` prints a template.

## Rules
- Blank or unknown is never "no". Report UNRESOLVED and ask for the fact.
- Statuses: APPLIES, DOES_NOT_APPLY, UNRESOLVED, EXEMPT. Every result cites its UFC section number (for example 9-18.7.4.1).
- Always report the `notEvaluated` list: mass notification design (UFC 4-021-01), the mass notification trigger (UFC 4-010-01), Chapter 4 facility rules, Chapter 34 existing facilities, NFPA edition years (not stated in the UFC; confirm with the DFPE).
- Source documents: `code-library/ufc/` (UFC 3-600-01 Change 6 and UFC 4-021-01 Change 1, public domain, from WBDG). The PDF text layer has no section numbers; read the page image to cite a section. Section 9-18 starts on PDF page 146.
- Rule text is paraphrased; read the section in the UFC.
