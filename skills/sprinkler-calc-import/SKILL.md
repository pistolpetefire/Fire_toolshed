---
name: sprinkler-calc-import
description: Bring a third-party sprinkler hydraulic calc (HASS, AutoSPRINK and similar) summary into the water chain, check it against the hydrant flow test with elevation and a margin, and hand it to the pump, tank, lead-in and loop tools.
---

# Sprinkler calc import

Tool: `sprinkler-calc-import/` (browser app). Core: `sprinkler-calc-import/core.mjs` (`parse`, `resolve`, `buildHandoff`) and `shared/supply-check.js` (`check`).

## Flow
1. Paste the calc summary text (or a .txt/.csv export). `parse(text)` finds flow, pressure, hose and duration by label, with the source line for each.
2. A value is FOUND only if exactly one number matches the strongest label. Two different numbers is AMBIGUOUS (the user chooses). None is MISSING (the user enters it). Never guess.
3. Pressure is the required pressure at the source or base of the riser. Static, residual and available lines are ignored.
4. `SupplyCheck.check` runs the hydrant curve P = Ps - (Ps - Pr)(Q/Qt)^1.85, adds 0.433 psi per foot of hydrant elevation above the riser base, applies a margin percent (policy, default 10) and an optional lead-in loss, and returns PASS, FAIL or UNRESOLVED with every assumption listed.
5. `buildHandoff` writes `fireToolshed.sprinklerHandoff.v1` in the shape the estimator writes. Supply basis (elevations, margin, lead-in loss) is saved in `fireToolshed.supplyBasis.v1`.

## Rules
- Elevations come from the civil utility sheets; the estimator enters them. Quantity takeoff is out of scope.
- Lead-in loss is not deducted unless entered; the result says so.
- Tested on synthetic examples only. Real exports vary; fields the parser cannot read are asked for.

## Agent path and PDFs with no text layer
Some calc PDFs (Viking vCalc) use Type 3 fonts with no Unicode map: text extraction and copy/paste give garbage. Check with `pdffonts`. Then OCR the summary pages (`pdftoppm -r 200` then `tesseract --psm 6`) or read the page images, put the summary text in a file and run `node sprinkler-calc-import/run.mjs calc.txt '{"duration":120,"basis":{"marginPct":10,"testElevFt":..,"riserElevFt":..}}'`. Exit 0 = ready, 2 = needs input (see `problems`). Duration is not printed on the Viking summary; take it from the code table or the user.
Verified: for the Viking sample, the curve reproduces Viking's printed supply pressures and safety margins (159.17 / 155.13 psi at 1,985 / 2,485 gpm on a 167/155 psi test at 2,500 gpm).

Cause seen in practice: the sample Viking vCalc PDF had Producer "Bluebeam Brewery 5.0" (Ghostscript pdfwrite) and Type 3 fonts, so the text layer was destroyed after vCalc produced it. The original vCalc PDF should have real text; prefer it. Bluebeam-processed copies need OCR.

## PDF import
`sprinkler-calc-import/pdf.mjs` (`extractPdfText`) reads real text layers in the browser or Node: Flate, ASCII85/Hex, object streams, simple fonts and Type0 fonts with ToUnicode. It reports `blind` pages (Type 3 or CID fonts with no text mapping) instead of guessing. Tested on PDFs from Chromium, reportlab, qpdf (object streams) and LibreOffice, plus a hand-built Type 3 PDF. Not yet tested on an original vCalc PDF.

## HTML import
Viking vCalc also exports an HTML report. It has real text, so it reads with no clicks (use it instead of a Bluebeam-processed PDF). `htmlToText` in `core.mjs` turns each table row into one line. Tested on the real Keystone ESFR export in `fixtures/`.
