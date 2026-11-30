---
name: fire-resistance-ratings
description: For a new building, list the required fire-resistance hours by type of construction (IBC Table 601), the exterior wall rating by fire separation distance (Table 705.5) and the maximum exterior wall openings, for the 2021 or 2024 IBC. Deterministic; no AI required.
---

# Fire-resistance ratings and exterior walls (IBC 2021 or 2024)

Tool: `fire-resistance-ratings/` (browser app, or `node fire-resistance-ratings/run.mjs input.json`; exit 0 nothing applies, 1 something applies, 2 unresolved, 3 bad input). The rule engine decides; AI may only help gather the inputs, and a human checks every value.

## Input
Flat JSON: edition ("2021" or "2024"; the user chooses, never assume), type (IA, IB, IIA, IIB, IIIA, IIIB, IVA, IVB, IVC, IVHT, VA, VB), group (A, B, E, F-1, F-2, H-1 to H-5, I, M, R-3, "R (other than R-3)", S-1, S-2, U), sprinklered, roofOnly, roof20ft, htRoof, htBearingWalls, fsd (ft), bearing, openParking, uGarageOnly, unlimitedOpeningsAllowed, r3Accessory, openingsProtected, openingPct. `--example` prints a template.

## Rules
- Blank or unknown is never "no". Report UNRESOLVED and ask for the fact.
- Table 601, Table 705.5 and the openings table have the same values in 2021 and 2024. Section references differ: the openings table is 705.8 in 2021 and 705.9 in 2024; Table 601 footnote f cites 704.10 (2021) or 704.9 (2024); footnote b adds "or mezzanine" in 2024.
- An exterior bearing wall carries the greater of Table 601 and Table 705.5. Reductions in the footnotes are permitted, not required, and are shown as options.
- Always report the `notEvaluated` list: Section 704, fire walls, incidental uses (Section 509), projections, opening protective ratings, height and area.
- Source: the 2021 and 2024 IBC with commentary in the private code library (not in the repository).
