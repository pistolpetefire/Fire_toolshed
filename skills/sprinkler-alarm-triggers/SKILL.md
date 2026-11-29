---
name: sprinkler-alarm-triggers
description: Find which 2024 IBC Section 903.2 sprinkler and 907.2 fire alarm triggers apply to a building's fire areas, with exceptions and unresolved facts. Deterministic; no AI required.
---

# Sprinkler and Alarm Trigger Finder (screening)

Tool: `fire-systems-triggers/`. Edition: 2024 IBC, new buildings. Source: the user's 2024 IBC with Commentary, Sections 903.2 and 907.2.

## Modes
| Mode | How |
|---|---|
| No AI (default) | Browser app, or `node fire-systems-triggers/run.mjs input.json` (exit 0 none, 1 required, 2 unresolved, 3 bad input) |
| AI assist (optional) | AI may draft the input JSON from a program or plans. A human checks every value. The rule engine alone decides the result. |

## Input
`{ "fireAreas": [{name, group, areaSf, occupantLoad, onExitDischargeLevel, ...}], "building": {storiesAboveGradePlane_b, sprinkler9033, waterflowNotification, highestOccupiedFloorFt, ...} }`. `node fire-systems-triggers/run.mjs --example` prints a template. Field names and labels are in `rules.mjs` (FIELDS). Leave unknown values out or null.

## Rules
- Unknown is never "no" or zero. A met trigger stands even when other inputs are missing. "Not required" is reported only when every applicable rule is resolved, and applies to 903.2 and 907.2 only.
- Exceptions are `exempt` (requirement removed), `relax` (requirement kept, scope changed) or `review` (listed, not applied).
- Combined areas and occupant loads (F-1, M, S-1, B, M alarm, shared A exits) are computed from the fire areas.
- Not evaluated: Chapter 4 special-use triggers (402, 403.3, 410, 507), Table 903.2.11.6, 903.2.11.1.1 to .3, the IFC, system types and design, local amendments.
- Rule text is paraphrased; read the section in the adopted code.
