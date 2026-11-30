---
name: fire-areas
description: Decide which zones of a building are really separate fire areas (IBC 901.7, 707.3.10, Table 707.3.10; user picks 2021 or 2024), combine the areas of zones that are not, and hand the fire areas to the Trigger Finder. Deterministic; no AI required.
---

# Fire areas (IBC 901.7, 707.3.10; 2021 or 2024)

Tool: `fire-areas/` (browser app, or `node fire-areas/run.mjs input.json`; exit 0 every fire area settled, 2 unresolved, 3 bad input). The rule engine decides; AI may only help gather inputs.

## Why
Sprinkler and alarm thresholds in Chapter 9 are per fire area. A wall, floor or fire wall makes a separate fire area only if its rating is at least Table 707.3.10: H-1, H-2 4 h; F-1, H-3, S-1 3 h; A, B, E, F-2, H-4, H-5, I, M, R, S-2 2 h; U 1 h. Between two different occupancies the highest value applies. The table is the same in the 2021 and 2024 IBC. Fire areas separated only by fire barriers or horizontal assemblies are still one building.

## Input
`edition` ("2021" or "2024", never assumed), `zones` [{name, group, areaSf, level}], `boundaries` [{a, b, hours}] for every pair of zones that touch (hours 0 = no rated wall; blank = unknown), `boundariesComplete` (true when every touching pair is listed; without it nothing is settled). From a Revit room schedule with Occupancy and Fire Area (or Zone) columns: `parseRoomSchedule` (in `incidental-uses/core.mjs`) then `zonesFromRooms(rooms)`. Boundaries come from the user or a Zone A / Zone B / Rating CSV.

## Output
`fireAreas` (zones joined, summed area, groups, mixed, status SEPARATE or UNRESOLVED with reasons), `boundaries` (required hours, provided, SEPARATES, MERGES or UNKNOWN). `toTriggerInput(result)` gives the fire areas in the Trigger Finder's shape; the browser page sends them with a button (localStorage `fireToolshed.faHandoff.v1`). A mixed-occupancy fire area leaves the group blank so the controlling group is chosen there.

## Rules
- Blank or unknown is never "separate". A missing group, rating or area is UNRESOLVED.
- Always report `notEvaluated`: wall construction, building separation (fire walls), system triggers, Table 508.4 note f.
- Source: the 2021 and 2024 IBC with commentary in the private code library (not in the repository).
