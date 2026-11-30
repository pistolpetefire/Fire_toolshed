---
name: incidental-uses
description: Check an incidental use room against IBC Section 509 and Table 509.1 (user picks 2021 or 2024): whether the row applies, required separation or sprinkler protection, whether what is provided meets it, and the 10 percent area limit. Deterministic; no AI required.
---

# Incidental uses (IBC 509, Table 509.1; 2021 or 2024)

Tool: `incidental-uses/` (browser app, or `node incidental-uses/run.mjs input.json`; exit 0 nothing applies, 1 something applies, 2 unresolved, 3 bad input). The rule engine decides; AI may only help gather inputs.

## Input
Flat JSON, one room per run: edition ("2021" or "2024", never assumed), use (a Table 509.1 row key: furnace, boiler, refrigerant, hydrogen, incinerator, paint, labE, labI2, labAmb, laundry, laundryI2, padded, plantI2, wasteAmbI2, wasteOther, storeAmbI2, electrical), furnaceBtuh, boilerPsi, boilerHp, wasteCuFt, notGroupH, padded, occupancy (A, B, E, F, I-1 to I-4, M, R, S, U), ambulatory, dwellingUnit, roomAreaSqft, storyAreaSqft, hoursProvided, roomSprinklered. `--example` prints a template.

## Whole room list
`evaluateRooms(building, rooms)` in `core.mjs` (or `node run.mjs input.json` with a `rooms` array next to the building fields) checks every room and returns one row per room: `rated` and `sprinkler` each REQUIRED, OPTIONAL (the table gives a choice), NOT_REQUIRED or UNKNOWN, plus the requirement text. Building fields (edition, occupancy, ambulatory, storyAreaSqft, roomSprinklered) are defaults for every room. A room `use` can be a row key or a plain room name ("Boiler room", "Laundry", "Soiled linen"); a name that does not match is UNRESOLVED, never "not incidental". The browser page reads the Occupant Load & Egress tool's saved rooms (localStorage `occupantEgress.v1`) with one button, so nothing is retyped, or imports a room schedule CSV. A Revit room schedule export works as it comes out (Number, Name, Area columns; "SF" areas; tab, semicolon or comma). Headless: `node incidental-uses/run.mjs schedule.csv '{"edition":"2024","occupancy":"B"}'`.

## Rules
- Blank or unknown is never "no". Statuses: APPLIES, DOES_NOT_APPLY, UNRESOLVED, EXEMPT. Results cite IBC sections.
- Editions differ: 2024 requires the sprinkler system in addition to the 1 hour separation for I-2 laundry rooms, padded cells and rooms, I-2 plant shops, and waste/linen and storage rooms in I-2 and ambulatory care, with thresholds of 8.67 cu ft and 50 sq ft (2021: 10 cu ft and 100 sq ft, 1 hour only).
- Electrical installations go to NFPA 70 and are never decided here.
- Always report `notEvaluated`. Source: the 2021 and 2024 IBC with commentary in the private code library.
