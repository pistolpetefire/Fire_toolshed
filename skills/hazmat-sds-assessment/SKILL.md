---
name: hazmat-sds-assessment
description: Assess a batch of SDS documents and an owner inventory for hazardous-materials classification (IBC Chapter 3 or NFPA 400) using the Fire Toolshed Hazardous Materials Assessor. Use for SDS intake, hazard classification evidence, owner inventory reconciliation and H-occupancy screening support.
---

# Hazardous materials SDS assessment (Fire Toolshed)

Screening support only. The fire protection engineer of record and the AHJ decide classifications and occupancy. This skill never assigns an occupancy, calculates MAQ compliance, proves compatibility, designs protection or produces a compliant HMMP.

## Modes: what needs AI and what does not

| Step | Needs AI? | No-AI path |
|---|---|---|
| Register PDFs/ZIPs, fingerprints, duplicate detection | No | Browser app (bulk.html) or `node hazardous-materials/run.mjs prepare` |
| Split combined PDFs into materials, confirm page ranges | No | Human confirms every range; text rules pre-fill identity fields |
| Owner inventory workbook (export, fill, import, preview) | No | Browser app; quantities are owner-entered |
| Read SDS sections and propose hazards with evidence | Optional | A reviewer enters hazards by hand in the workspace |
| Online database checks (PubChem, NIOSH, CAMEO) | Optional | Reviewer records the same fields by hand |
| Structure check, Excel/JSON export | No | `run.mjs check`, `run.mjs export` |
| Consistency warnings (CAS check digit, hazard vs physical state, flash point vs flammable/combustible boundary, evidence citing an unlinked SDS, database name vs link) | No | Built in; shown in the assessor, the AI-result preview and the Excel Outstanding items sheet. They never block review |
| Reviewer validation | Never AI | Human only |

The app itself makes no AI or network calls. AI work happens only in the user's own environment, on files the user exports.

## Required inputs (ask if missing; do not guess)
- Every SDS PDF, project name, **selected basis (IBC Chapter 3 or NFPA 400), adopted edition**, local amendments, and the authorized code text for that edition.
- Maximum expected quantities with units, physical state, location, and whether use is storage, closed system or open system. Unknown = null. Zero requires owner confirmation.

## Procedure
1. **Prepare.** Register files with the app or `run.mjs prepare assessment.json SDS1.pdf ...`. Keep original document, material and inventory IDs unchanged.
2. **Work one material at a time.** Each batch ZIP or PDF set is processed separately.
3. **Identity and split.** Confirm page ranges and identity fields. The app pre-fills from text rules; human confirms.
4. **Hazards.** Optional AI proposal with evidence citations. Human enters or confirms.
5. **Owner inventory.** Export workbook, owner fills quantities, re-import, preview.
6. **Consistency.** Review warnings; they do not block.
7. **Export.** Assessment JSON + Excel. List every AI-sourced or unresolved value.

## Output
Assessment JSON (schema fireToolshed.hazardousMaterials.v1) plus the Excel workbook. List every unresolved question and every value that came from AI rather than a document, so the reviewer can check them first.
