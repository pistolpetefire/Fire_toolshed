# Rules for anyone (person or agent) changing Fire Toolshed

## Tests are part of the change
- Every new app, and every change to an app, adds or updates its tests in the same commit.
- Work is not done until both suites pass:
  - `node --test $(git ls-files '*.test.mjs' | grep -v '^study-buddy/\|^rset-tool/')`
  - `cd tests/browser && npm ci && npm test`
- A new folder with an `index.html` gets the browser checks automatically (loads, buttons, phone/tablet fit, no links or web addresses in printouts or saved reports).
- Calculation and code-rule tests take expected values from verified code text or an independent hand calc, never from what the app currently outputs.
- `tests/browser/known-issues.json` lists problems that existed when the checks were added. Remove entries as they are fixed. Do not add entries to get a change through.
- Testing tools are for development only. Apps must keep working with no AI calls.

## Printouts
- Printouts and saved reports carry no links or web addresses. Every page loads `shared/print-clean.js`, which handles this; do not remove it.
- Unfinished items (not run, not entered, missing) show on screen only, using the `screen-only` class in report builders. Failed checks always print.

The deploy workflow runs these tests and publishes the site only if they pass.

## Writing (Humanizer)
Use `.claude/skills/humanizer/SKILL.md` when writing or editing Tool Shed text people read: screen help, report wording, printouts, guides.
These limits override the skill:
- Never reword quoted code or standard text, citations, section numbers, rule results, numbers, units, edition names, warnings or legal conditions.
- Do not add facts.
- Client reports must not gain unfinished-sounding wording such as "not checked".
- Games and Study Buddy are out of scope.
