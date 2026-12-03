---
name: dod-design-analysis
description: For DoD projects, build and check the UFC 3-600-01 fire protection design analysis and life safety plan checklist (required vs. provided), the Major Project test, equivalency register and submittal package. Deterministic; no AI required.
---

# DoD fire protection design analysis (UFC 3-600-01)

Tool: `dod-design-analysis/` (browser app, or `node dod-design-analysis/run.mjs input.json`; add `--csv` for the checklist; exit 0 checklist complete for the chosen submission, 1 open items, 2 Major Project status unresolved or not assessed, 3 bad input). The rule engine decides; AI may only help gather the inputs, and a human checks every value.

## Input
JSON. Header keys: basis (`ufc2016` or `ufc2026`), phase (`initial` or `final`), projectName, location, service, delivery, qfpeName, dfpeName, qfpeEngaged, outsideUS, integrated, hazmat, perfBased, perfAuthorized, exemptions, and the Major Project tests addition, half, newFacility, workOver5000, hvacOver5000, dfpeWaives. Then `items` (per line key: req, prov, na, naReason, equiv, note), `ls` (life safety plan lines: done), `pkg` (submittal lines: state done/progress), `equivalencies` (list) and `linked` (saved inputs of dod-fire-alarm as `fireAlarm` and dod-mass-notification as `mns`). `--example` prints a template.

## Rules
- Blank or unknown is never "no" or "done". Report it as needing facts.
- Two bases, chosen by the user from the contract. 2016 Change 6 paragraph 1-7: 23 items (a to w), mandatory. 2026: the UFC deleted the list; UFS 3-600-01 (12 Jun 2026) 2-1.1 carries 22 bullets, For Information Only. v (non-US conflicts) and w (integrated testing plan) are not in the 2026 list; hazardous materials, lithium batteries and similar is new.
- The tool tracks that each line states required vs. provided with a source. It does not check the engineering. Never describe a complete checklist as a compliance determination.
- Linked tool results are offered as Required text only. Provided is always typed by the engineer.
- The Code Compliance Site Plan checklist is not part of this tool; it is planned as a separate Site Compliance app. Only its status is tracked.
- Always report the `notEvaluated` list. UFC 3-600-01 is a living web document: the 2026 basis carries an asterisk and the live UFC governs.
- Source: `code-library/ufc/UFC_3-600-01_2016_C6.pdf`, `UFC_3-600-01_2026_Change_Summary.pdf`, `UFS_3-600-01_2026.pdf` (public domain, from WBDG).
