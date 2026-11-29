---
name: height-area-check
description: Check building height, number of stories and area per story against IBC Chapter 5 tables. Deterministic; no AI required.
---

# Height & Area Check (screening)

Tool: `height-area/` in the Fire Toolshed. Schema `fireToolshed.heightAreaAssessment.v1`.

## Modes
| Mode | How |
|---|---|
| No AI (default) | Browser app or `node height-area/run.mjs assess input.json out.json` |
| AI assist (optional) | AI may draft input or help transcribe tables; human verifies every value. |

## Notes
2021 and 2024 Tables 504.3, 504.4 and 506.2 transcribed from ICC Code and Commentary. 2024 tables match 2021 cell-for-cell in the built-in set. Table footnotes are not applied. The app states this on screen.

## Procedure
1. Set construction type, occupancy, sprinkler, frontage.
2. Enter height, stories, area per story.
3. Run check; review increases and mixed-occupancy options.
4. Engineer of record and AHJ confirm.
