# Fire Pump Sizer

Standalone web tool for **preliminary** fire pump sizing (system hydraulics + hydrant flow test → NFPA 20 / UFC 3-600-01).

- Runs entirely in the browser  
- **No backend, no accounts, no CDN** after deploy (Chart.js and CSS are local)  
- Works **offline** after first visit (service worker)  
- Saves project inputs on the device (`localStorage`)  
- iPad-friendly (touch targets, safe areas, Add to Home Screen)

> **Engineering disclaimer:** For qualified fire protection engineers. Not a substitute for manufacturer curves, stamped calcs, or AHJ approval.

---

## Share with the team (recommended)

### Option A — Host a permanent URL (best for laptop + iPad)

Host the `fire-pump-sizer` folder as a static site. Anyone opens one link; it caches for offline use.

| Host | How |
|------|-----|
| **GitHub Pages** | Push this folder to a repo → Settings → Pages → deploy `/` or `/docs` |
| **Netlify / Cloudflare Pages** | Drag-and-drop the folder, or connect the repo |
| **SharePoint / internal web server** | Upload the folder and share the `index.html` URL **over https** |

Team members:

1. Open the URL in Chrome, Edge, or Safari  
2. Bookmark it  
3. **iPad:** Safari → Share → **Add to Home Screen** for a full-screen app icon  

### Option B — Zip for offline handoff

1. Zip the entire `fire-pump-sizer` folder  
2. Teammates unzip  
3. Serve it with a tiny local server (do **not** rely on double-clicking `file://` on iPad)

```bash
# From inside fire-pump-sizer/
npx --yes serve -l 4173
# or
python -m http.server 4173
```

Then open `http://localhost:4173` (or the host machine’s LAN IP for tablets on the same Wi‑Fi).

---

## Local development (Windows)

```powershell
cd fire-pump-sizer
npx --yes serve -l 4173
```

Open [http://localhost:4173](http://localhost:4173).

---

## Features

| Area | What it does |
|------|----------------|
| System calc | Flow (GPM) + required discharge pressure (PSI) |
| Hydrant test | Estimates available PSI at design flow + supply quality |
| Pump + driver | Electric HP / FLA / breaker or diesel HP / fuel / tank |
| Verify & curve | NFPA 20-style checks, PSI chart, test-points table |
| High pressure | Warns when churn approaches/exceeds ~175 psi components |
| Room size | Rough SF estimate with NFPA clearances + UFC factor |
| UFC mode | Extra DoD-oriented notes and larger room estimate |
| Copy results | Clipboard summary for emails / reports |

---

## iPad notes

| Do | Don’t |
|----|--------|
| Open via **https** (or local `http` server) | Open `file://` from Files app for daily use |
| Use Safari → **Add to Home Screen** | Depend on Edge “preview” of local files |
| First load online so offline cache installs | Expect Chart.js if assets were never downloaded |

After the first successful load, the app works with airplane mode / poor Wi‑Fi.

---

## Project layout

```
fire-pump-sizer/
  index.html              # App shell
  manifest.webmanifest    # PWA install metadata
  sw.js                   # Offline service worker
  assets/
    app.js                # Calculations + UI logic
    styles.css            # Self-contained styles
    chart.umd.min.js      # Chart.js (vendored)
  icons/                  # App icons
  README.md
```

---

## Privacy

- No telemetry  
- No server uploads  
- Inputs stay in the user’s browser storage on that device only  
- Reset clears saved data for this tool  

---

## Version

**2.9.0** — NFPA 20-2019 (FFPC 8th Edition) or NFPA 20-2022 (FFPC 9th Edition) picker.

**2.8.0** — Standalone Print / Save PDF report, plus a link to the Complete Water Supply Summary.

## Print / Save PDF

**Print / Save PDF** opens a report that prints on its own. It does not need another Toolshed app to be open. The sheet includes the project, the shared report logo (AI&P + Benham, Benham, Haskell, upload, and the other shared choices), the inputs, the sprinkler and fire-flow captures with their sources, the governing demand (the greater of the two, not the sum), the selected pump rating, the NFPA 20-2022 §6.2 test points (churn, 100%, 150%), the pump curve, the driver horsepower estimate, the pump room plan, and the code notes.

Before it prints, every input is checked. Missing values and steps that have not been run are flagged on the sheet.

Pump discharge pressure on the report is the sprinkler capture or the System Demand Pressure you entered. The hydrant residual, including the 20 psi fire-flow residual, is supply data and is not shown as discharge pressure.

The [Complete Water Supply Summary](../water-supply-summary/) reads the saved chain (flow test, fire flow, sprinkler, hydrant loop, pump, and tank) from this browser.

## Changelog

- **2.9.0.** NFPA 20 edition picker in the header: NFPA 20-2019 for the FFPC 8th Edition, NFPA 20-2022 for the FFPC 9th Edition (permits issued on or after 12/31/2026, F.S. 633.208(4)). It defaults by today's date, and a saved project keeps its edition. Both editions were read on NFPA LiNK: 6.2.1 (150% flow at 65% head), 6.2.2 (shutoff not over 140%), 4.20.1.1 and 4.20.1.2 match. The diesel fuel tank differs: 2019 11.4.1.3.1 is 1 gal per hp + 5% + 5% whatever the consumption rate; 2022 sizes 12 h at the entered rate and falls back to 1 gal per hp (11.4.1.3.1.1). The 150% point now cites 6.2.1. Labels, the copy text and the printout name the chosen edition. Service worker cache is `fire-pump-sizer-v15`.
- **2.8.0.** Standalone Print / Save PDF report in `assets/pump-report.js`. It includes the project, shared logo, inputs, labeled sprinkler and fire-flow captures, the greater-of governing demand, the pump rating, NFPA 20-2022 §6.2 churn / 100% / 150% points, the curve, the driver estimate, the room plan, and code notes. Missing inputs are flagged before print. Discharge pressure is the sprinkler capture or the user entry, never the hydrant residual. Service worker cache is `fire-pump-sizer-v12`. The 2.7.4 import fixes stay: Import Fire Flow does not write the 20 psi hydrant residual into System Demand Pressure. Report logo options stay the shared list (AI&P + Benham, Benham, MeadHunt JV, Haskell, upload). Help describes the new report.
- **2.7.4.** Import Fire Flow no longer writes the 20 psi hydrant residual into System Demand Pressure. That residual stays a hydrant reference. Pump discharge pressure comes from the sprinkler capture or from the value you enter. The estimating recommendation labels each flow, duration, and gallon figure with its source, and it warns when those values do not multiply. An imported fire flow is checked against the Fire Flow calculator for the saved inputs. Service worker cache was `fire-pump-sizer-v11`. Report logo options stay the shared list (AI&P + Benham, Benham, MeadHunt JV, Haskell, upload). Help remains.
- **2.7.3.** The Verification tab is wired again. `shared/verify-tab.js` and `assets/verify-cases.js` load in the page head, before the app script, so `?ftverifyrun=1` can run the 50 checks. They were missing, which left the status blank in headless runs. Service worker cache is `fire-pump-sizer-v10`. Report logo options stay the shared list (AI&P + Benham, Benham, MeadHunt JV, Haskell, upload). Help is unchanged. No calculation change.
- **2.7.2.** Report logo list gains a built-in option **AI&P + Benham (a Haskell Company)** (AI&P Alberti Ozzo & Partners + Benham). It is added once in the shared `shared/report-logo.js` (source key `aip`, image `shared/logos/aip-benham.png`), so it shows in this tool's Report logo list and preview and in the printout header. The default logo (Benham) and a saved choice (`fireToolshed.reportLogo.v1`) are unchanged. No layout changes.
