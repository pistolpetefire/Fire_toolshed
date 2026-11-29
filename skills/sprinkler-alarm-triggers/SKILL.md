---
name: sprinkler-alarm-triggers
description: Find which 2024 IBC Section 903.2 sprinkler and 907.2 fire alarm triggers apply to a building's fire areas, with exceptions and unresolved facts. Deterministic; no AI required. Use when screening sprinkler or fire alarm requirements for new buildings under 2024 IBC.
---

# Sprinkler & Alarm Trigger Finder (screening)

Tool: `fire-systems-triggers/` in the Fire Toolshed. Schema `fireToolshed.fireSystemsTriggers.v1`.

## Modes
| Mode | How |
|---|---|
| No AI (default) | Browser app or `node fire-systems-triggers/run.mjs input.json` |
| AI assist (optional) | AI may draft input from a program; human verifies. |

## Limits
2024 IBC only, new buildings. Rules transcribed from the 2024 IBC with Commentary text of 903.2 and 907.2 (thresholds hand-checked). Short paraphrases, not code text. Chapter 4 special-use triggers, Table 903.2.11.6, IFC and local amendments are not evaluated. The app says so. Tests are hand-derived.

## Procedure
1. Enter fire areas and occupancy groups.
2. Answer the questions the tool asks (unknown is allowed).
3. Read TRIGGERED / NOT_TRIGGERED / UNRESOLVED per rule.
4. Engineer of record and AHJ confirm.
