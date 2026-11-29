# Engineering Tools (Fire Toolshed)

Browser-based engineering calculators for team use. Hosted with **GitHub Pages**, alongside **Study Buddy** (class study apps).

## Live web apps (share these)

| App | Live URL |
|-----|----------|
| **Fire tools portal** | https://pistolpetefire.github.io/Fire_toolshed/ |
| **Study Buddy** | https://pistolpetefire.github.io/Fire_toolshed/study-buddy/ |
| **Anatomy Hub** | https://pistolpetefire.github.io/Fire_toolshed/study-buddy/classes/occc-bio-ap |
| **OSU PLNT 1213 Agronomy Hub** | https://pistolpetefire.github.io/Fire_toolshed/study-buddy/classes/osu-plnt-1213 |
| **OSU FPST 1213 Fire Protection Hub** | https://pistolpetefire.github.io/Fire_toolshed/study-buddy/classes/osu-fpst-1213 |
| Fire Pump Sizer | https://pistolpetefire.github.io/Fire_toolshed/fire-pump-sizer/ |

Both groups deploy together via GitHub Actions (`.github/workflows/deploy-study-buddy.yml`).

**One-time Pages setup:** [Settings → Pages](https://github.com/pistolpetefire/Fire_toolshed/settings/pages) → Source: **GitHub Actions**.

Details: [STUDY-BUDDY.md](./STUDY-BUDDY.md)

## Water supply tool path

**[Path hub](./water-supply/)** — light shell overview (steps + capture status). Shared chrome (`shared/water-path-shell.js`) appears on every water tool; each app still works alone if bookmarked.

0. **[Flow Test Request](./flow-test-request/)** — Stock request form (suppression or fire flow), NFPA 291 procedures for 2½″ outlets only, base/city fields, hydrant selection reasons, jurisdiction ask.
1. **[Flow Test Report](./flow-test-report/)** — Hydrant static/residual/pitot GPM, N^1.85 supply curve, fire flow @ 20 psi. Capture for Sprinkler Estimator (no system demand).
2. **[Fire Flow Calculator](./fire-flow/)** — Required fire flow at 20 psi. NFPA 1 sprinkler reduction (25% of table flow, 1,000 gpm floor, 600 gpm with quick-response, 2,000 gpm and 2 hour cap). AHJ may modify. Supply is the greater of fire flow and sprinkler demand, not the sum. Also IFC Appendix B and UFC 3-600-01.
3. **[Sprinkler System Estimator](./sprinkler-system-estimator/)** — Prelim demand, pressure stack, duration (NFPA 13 / UFC / FM), plus an ESFR storage comparison of NFPA 13 and FM. Overlay flow-test curve; capture duty for pump sizer.
4. **[Fire Pump Sizer](./fire-pump-sizer/)** — Import sprinkler flow/pressure/duration; NFPA 20 / UFC preliminary pump, driver, room.
5. **[Fire Tank Sizer](./fire-tank-sizer/)** — Tank volume ≈ system/pump flow × duration + NFPA/UFC/FM safety. Can apply the NFPA 1 fire flow above. Prefab steel catalog, and a field-erected AWWA D100 screening list when no prefab fits. Max height/diameter. Concrete pad plan.

**[Complete Water Supply Summary](./water-supply-summary/)** — printable end-of-path report. It reads each tool’s saved inputs and results (flow test, fire flow, sprinkler or the pump’s imported hydraulic calc, hydrant loop, pump, tank). The supply is the greater demand, not the sum. Pump discharge pressure is the sprinkler capture or the entered duty, never the hydrant residual. Fire Pump Sizer also has its own **Print / Save PDF** report (project, logo, demands, NFPA 20 test points, curve, driver, room plan, code notes) that prints without the other apps open. Both reports flag inputs that are missing or not yet run, and they keep charts and schematics on the printout.

The Fire Flow form itself is not stored (only its capture). The sprinkler estimator stores the form; the calculated duty is the capture. Main Sizer does not store its pipe sizes. The pump room plan is stored only on the pump report, not on the summary. Loop photos and site-map files are not stored.

## Atrium smoke path

**[Staff checklist](./atrium-path/)** — start here. The same step strip is on every atrium screen. Checks are saved in the shared project (`fireToolshed.atriumProject.v1`). Source text: [CHECKLIST.md](./atrium-path/CHECKLIST.md).

Phase 1 screens the job and stops at the AHJ kickoff. Phase 2 is [FDS and Smokeview](https://pages.nist.gov/fds-smv/) for the submittal, with [CFAST](https://pages.nist.gov/cfast/) only as an optional cross-check. Phase 3 is the report, approval, construction documents, and the owner’s manual.

1. **[Occupant Load & Egress Capacity](./occupant-egress/)** — loads and exit widths. Enter travel distance per level on the RSET screen.
2. **[Atrium Smoke Exhaust](./atrium-smoke-exhaust/)** — NFPA 92 baseline. [Verification](./atrium-smoke-exhaust/verify.html).
3. **[Atrium scenario matrix](./smoke-exhaust-lab/app/atrium-matrix.html)** — narrow to 4–6 fires. Plugholing stays in the [Scenario Lab workbook](./smoke-exhaust-lab/app/).
4. **[Atrium Zone Model](./atrium-zone-model/)** — first-pass ASET. Not CFAST. [Verification](./atrium-zone-model/verify.html).
5. **[Atrium Field Model](./atrium-field-model/)** — height sensitivity. Not FDS. [Verification](./atrium-field-model/verify.html).
6. **[Transparent RSET Tool](./rset-tool/)** — preliminary RSET, then the final hand method if the AHJ accepted it.
7. **[Screening package](./atrium-report/)** — baseline, matrix, ASET, RSET, and the AHJ handout.

## Other tools

| Tool | Path |
|------|------|
| [Hydrant Loop Sizer](./hydrant-loop-sizer/) | Hydrant flow test or a fire pump and tank: NFPA 291 available flow (0.54) or a pump curve, ring hydraulics (Hazen-Williams, NFPA 24 §11.1) with hydrant arms or riser lead-ins and backflow loss, velocity, single-break case, loop schematic; Florida / IBC-IFC / DoD bases; US or metric |
| [Occupant Load & Egress Capacity](./occupant-egress/) | IBC / NFPA 101 paths — load factors, egress width capacity, IBC minimum exits and loss-of-one-exit, travel checks |
| [FA Power Extenders](./fa-power-extenders/) | NAC horn/strobe + speaker taps (25/70 V), voltage drop, booster / remote-amp warrant (NFPA 72 / UFC) |
| [Transparent RSET Tool](./rset-tool/) | Educational RSET = Detection + Notification + Pre-movement + Movement; guides + assumptions log (React app; build with `npm run build` in `rset-tool/`) |
| [IBC / IFC Hazard Impacts](./ibc-ifc-hazard/) | H occupancy + hazmat classes → construction/mitigations with drivers (2015–2024; defaults to 2024) |
| [MAQ & Control Area Calculator](./maq-control-area/) | MAQ per control area (IFC 5003.1.1(1)/(2), notes d/e/f/g/h), control areas per story (5003.8.3.2), Group H call; 2021/2024 |
| [Concrete Fire Rating Thickness](./concrete-fire-rating/) | Min. concrete / CMU thickness for 1–4 hr FRR (IBC / ACI 216.1 material tables) |
| [Deflagration Vent Sizing](./deflagration-vent/) | NFPA 68-2023 dust (Eq. 8.2.1.1) & gas (Eq. 7.2.1/7.2.2) vent area; IBC/IFC explosion-control context |
| [Smoke Exhaust Scenario Lab](./smoke-exhaust-lab/app/) | Beta smoke exhaust scenarios (team testing package) |
| [Games](./games/) | Browser arcade breaks (Punch-Out!!, Frogger, Ms. Pac Maze fan remakes) |

## Local test

Serve the repo root (not a subfolder only):

```powershell
# If Python is available:
py -m http.server 4173
```

Then open:

- Portal: http://localhost:4173/
- Fire Pump Sizer: http://localhost:4173/fire-pump-sizer/

## GitHub Pages

1. Push this repo to GitHub (public for free Pages).
2. **Settings → Pages → Source:** Deploy from branch `main`, folder `/ (root)`.
3. Site URL: `https://<username>.github.io/<repo-name>/`

## Notes

- Static site only (HTML/CSS/JS).
- No server-side secrets or passwords on free public Pages.
- Project inputs save in each user’s browser (`localStorage`).
