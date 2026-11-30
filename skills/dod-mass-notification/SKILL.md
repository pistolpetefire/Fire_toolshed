---
name: dod-mass-notification
description: For DoD projects, decide whether UFC 4-010-01 (Standard 21) requires mass notification for a building. Deterministic; no AI required. Feeds the mnsRequired answer in dod-fire-alarm.
---

# DoD mass notification trigger (UFC 4-010-01, Change 3)

Tool: `dod-mass-notification/` (browser app, or `node dod-mass-notification/run.mjs input.json`; exit 0 nothing applies, 1 something applies, 2 unresolved, 3 bad input). The rule engine decides; AI may only help gather the inputs, and a human checks every value.

## Input
Flat JSON of yes/no/unknown values and numbers. Keys: dodBuilding, leasedOffInstallation, newConstruction, majorInvestment, changeToInhabited, purchasedExisting, expeditionary, temporaryUnder7, persons, grossSqft, housingUnits, lowOccHousing, fisherHouse, townCenter, enhancedUseLease, militaryProtective, parkingOnly. `--example` prints a template.

## Output
`answer` is REQUIRED, NOT_REQUIRED or UNRESOLVED. `mnsRequiredValue` (true, false or null) is the value to enter as `mnsRequired` in `dod-fire-alarm`.

## Rules
- Blank or unknown is never "no". Report UNRESOLVED and ask for the fact.
- Inhabited means 11 or more personnel and fewer than 430 gross sq ft per person (or family housing of 13 or more units). An enhanced use lease is a human decision and is never settled by the tool.
- Always report the `notEvaluated` list. Mass notification design (UFC 4-021-01) is not applied.
- Source: `code-library/ufc/UFC_4-010-01_2018_C3.pdf` (public domain, from WBDG). Sections 1-6 to 1-8, 3-22 and 4-3.
