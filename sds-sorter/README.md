# SDS Sorter

Standalone tool for the hazmat assessment service. It reads a batch of safety data sheets (PDF or ZIP) and sorts the products:

| List | Meaning |
|---|---|
| Hazard list | Read cleanly; at least one hazard the IBC/IFC tables cover. Stays on the list. |
| Needs review | A person decides. Never dropped. Includes scans, combined PDFs and anything with an open reading question. |
| Removed: no hazard | The SDS says no covered hazard **and** the CAS hazard list finds nothing. Off the list; kept in an audit sheet. |

A product is removed only when both checks are clean ("CAS before SDS"). Unreadable files, missing CAS numbers and open questions always stay on the list.

No AI, no network calls. Irritants and sensitisers alone are not hazards (same rules as the assessor).

## Not part of the tool shed package

There is deliberately no card, catalog entry, guide entry or link for this tool anywhere in the tool shed, and no page or export links back to it. The page is `noindex`.

## What it reuses (read-only, from `hazardous-materials/`)

SDS reader and hazard rules, CAS check and CAS hazard list, PDF/ZIP intake and OCR, owner inventory workbook, and the Excel writer. `sorter.mjs` holds only the new sorting rule and the sorted-list workbook. `storage.mjs` uses its own browser database so saved work is never shared with another tool.

## Tests

```
node --test sds-sorter/sorter.test.mjs     # sorting rules
node --test sds-sorter/browser.test.mjs    # real PDFs through headless Chrome
```
