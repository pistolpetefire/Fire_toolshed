---
name: fire-alarm-features
description: List what the 2024 IFC Section 907 asks of a fire alarm system once one is required (detectors, manual boxes, audible and visible notification, voice, zoning, monitoring, testing). Deterministic; no AI required.
---

# Fire alarm system features (2024 IFC 907.3 to 907.10)

Tool: `fire-alarm-features/` (browser app, or `node fire-alarm-features/run.mjs input.json`; exit 0 nothing applies, 1 something applies, 2 unresolved, 3 bad input). The rule engine decides; AI may only help gather the inputs, and a human checks every value.

## Use
1. Decide whether a system is required with `sprinkler-alarm-triggers` (IBC 903.2 and 907.2). Pass that answer as `alarmRequired` (and `manualRequired`).
2. Run this tool for the features: initiating devices, manual boxes, audible and visible notification, 520 Hz sleeping-room signal, voice systems, zoning, monitoring, testing and maintenance.

## Input
Flat JSON of yes/no/unknown values. Keys: alarmRequired, manualRequired, occGroup, stories, floorAreaSf, highRise, sprinklered, existingBuilding, fsfDetectors, ductDetectors, ductActivatesNotification, specialLocking, elevatorRecall, facuNotContinuouslyOccupied, supervisedStation, autoSmokeRequired, ambientProhibitsSmoke, sprinklerConnectedToFA, presignal, ambientDbA, smokeAlarmFAReq, evacsRequired, seats, audiblePA, i2c2Exception2, alterationNoUpgrade, sleepingUnits, wiredFutureVisible, zoneAreaSf, zoneLengthFt, onlyManualWaterflow10, specialDevicesNoID, replacingEquipment, onlySmokeAlarms, i3SmokeDetectors, sprinklerOneTwoFamily, miy, smokeAlarmsInstalled. `--example` prints a template.

## Rules
- Blank or unknown is never "no". Report UNRESOLVED and ask for the fact.
- 2024 IFC only. Refuse other editions; the 2021 IFC is not loaded.
- Statuses: APPLIES, DOES_NOT_APPLY, UNRESOLVED, EXEMPT. Exceptions are listed with MET, NOT_MET, UNKNOWN or REVIEW.
- Always report the `notEvaluated` list: NFPA 72 design rules, IFC Chapter 11 retroactive requirements (907.9 points there), 907.10.1 replacement triggers, local amendments.
- Table 907.5.2.3.2 gives visible-alarm counts for Group I-1 and R-1 sleeping units; counts above 500 units are shown as the exact formula because the table does not state rounding.
- Rule text is paraphrased; read the section in the adopted code.
