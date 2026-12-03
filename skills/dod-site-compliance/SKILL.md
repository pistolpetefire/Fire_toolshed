---
name: dod-site-compliance
description: For DoD projects, review a to-scale PDF print of the Code Compliance Site Plan against UFC 3-600-01 (12 site plan items, fire lane width, access, FDC and hydrant distances, hydrant spacing). Deterministic; no AI required. Reviews a sheet built elsewhere (Revit); does not build one.
---

# DoD site compliance plan review (UFC 3-600-01)

Tool: `dod-site-compliance/` (browser app: opens the PDF, reads the printed scale and labels, and records your clicked measurements). Headless: `node dod-site-compliance/run.mjs saved-review.json` (add `--csv`; exit 0 clean, 1 open or failing items, 3 bad input). The PDF itself is read only in the browser; the saved JSON holds the measurements, scale and label hits. The rule engine decides; AI may only help gather inputs, and a human checks every value.

## What it checks
- The printed scale (one per sheet: 1" = 40', 1/8" = 1'-0", 1:480) is read from the PDF text. It is trusted only after a cross-check against a known dimension (within 2 percent). The page size is checked against standard sheets to catch a print shrunk to fit; print size (percent) is a stated input.
- The 12 Code Compliance Site Plan items (2016 1-7 a to l; UFS 2-1.5.2). Label hits on the sheet are suggestions; the reviewer confirms each. Other-utility words on the sheet (storm, sanitary, electrical and so on) are flagged because the sheet should show water utilities only.
- Measured rules: fire lane width at least 20 ft (supplied by the user; UFC 9-1 points to NFPA 1), paved access ending within 33 ft of a fire department entry door (9-1.1, facilities over 5,000 sq ft or over two stories), all-weather surface within 150 ft of the FDC (9-1.4), a hydrant within 150 ft of the FDC and every exterior point within 350 ft of a hydrant (9-3.5), hydrant spacing by facility type (300 ft warehouses and exterior storage or tactical parking; 600 ft unsprinklered family housing; 1,000 ft sprinklered family housing), and no more than two hydrants per service lateral (9-3).
- Confirmed rules (not measurable at scale): aerial access, one-person gates, hydrant marking and protection, laterals, backflow in heated enclosure where freezing, pump house, tank volume per NFPA 22 (120 percent), spill containment (NFPA 400).

## Rules
- Blank or unknown is never "no", "done" or "passed". Report it as open.
- Every measurement is a click on the print, accurate to about a line width. Anything within 5 percent of a limit is flagged for a field-verified dimension.
- Numbers come from UFC 3-600-01 (2016, Change 6). The 2026 basis uses the same numbers and says to confirm in the live UFC, because the 4 May 2026 change summary is AI-drafted and unreliable on detail.
- Not evaluated (always report): turnarounds and dead-end limits (NFPA 1; no numbers supplied), aerial lane widths over 20 ft, antiterrorism design (UFC 4-010-01), separation and frontage values (IBC), fire flow and the 1,250 gpm per hydrant limit, and scanned or flattened PDFs with no text.
- The saved JSON can be loaded in `dod-design-analysis` to show its result on the site plan line.
- Source: `code-library/ufc/UFC_3-600-01_2016_C6.pdf`, `UFC_3-600-01_2026_Change_Summary.pdf`, `UFS_3-600-01_2026.pdf` (public domain, from WBDG).
