# Complete Water Supply Summary

Version **1.0.0**. End-of-path report for the water supply tools. It reads what each app already saved in this browser and prints on its own.

Open it from the [water supply hub](../water-supply/) or from the end of the path: [water-supply-summary/](./).

## What it shows

- Cover: shared report logo (AI&P + Benham, Benham, Haskell, upload, and the other shared choices), project, site, preparer, and date.
- **Final results at a glance.**
- An input check that flags anything missing or not yet run. Those flags stay on the printout.
- Code basis and edition for each step, at section level. No invented table numbers.
- Sprinkler demand and fire flow kept apart. The supply is the **greater** rate and the **greater** flow × duration volume, not the sum.
- Pump discharge demand from the sprinkler capture or the Fire Pump Sizer entry. The hydrant residual, including the fire-flow 20 psi residual, is not the discharge pressure.
- Pump rating and NFPA 20-2022 §6.2 test points (churn, 100%, 150%), with the curve plotted against that discharge demand.
- Tank base gallons, safety and unusable allowances, shell volume, selected tank, and pad when those values were saved.
- Hydrant loop main and lead-in sizes and velocities, and the loop schematic when the saved project can be solved.
- A step-by-step **How we got here** table.

## What the chain does not save

- The Fire Flow Calculator form (construction, area, table overrides) is not stored. Only the capture is.
- The Sprinkler System Estimator stores the form. The calculated duty the rest of the chain uses is the capture. Without Capture, the summary shows the saved inputs and not that duty.
- Main Sizer does not store its lengths or its sized pipe. Sizes on this summary come from Hydrant Loop Sizer.
- Loop site-map and photo attachments are not stored.
- The Fire Pump Sizer room plan is not stored. It prints on that app’s own Print / Save PDF report.

## Help

**Help** on the summary explains the greater-of rule, the discharge-pressure rule, and the print check.
