# Code library

Licensed ICC code books (with commentary) used to build and check the tools:

| Id | Code | Pages |
|----|------|-------|
| 2021_IBC_Code_and_Commentary_Vol_1-2 | 2021 IBC | 1,955 |
| 2024_ibc_with_commentary | 2024 IBC | 2,155 |
| 2024_IFC_Code_and_Commentary | 2024 IFC | 1,869 |

**The PDFs and their text are not in this repository.** They are licensed copies (each page is stamped to the license holder) and this repo is public. Only `manifest.json` (title, edition, page count, SHA-256 of the PDF) and the two scripts are committed.

## Use (private library folder)
1. `pdftotext -layout <code>.pdf <id>.txt` into a private folder.
2. `node code-library/build-index.mjs <folder>` writes `<id>.index.json` (section number, title, PDF page).
3. `node code-library/search.mjs <folder> <id> 907.2.1` returns pages for a section; plain text returns pages with the most matches.

Apps still run on the rule engine only. The library is a lookup aid for building and checking rules, never a runtime dependency.

## Public documents (UFC)

The DoD Unified Facilities Criteria in `ufc/` are US government publications and are kept in the repository so the library survives a workspace reset. `manifest.json` lists each with its WBDG source and SHA-256. Includes UFC 4-010-01 (DoD Minimum Antiterrorism Standards for Buildings), Change 3.

## Florida amendments

`florida/FFPC_9th_NFPA101_2024_FL_edits.pdf`: Florida Fire Prevention Code 9th Edition amendments to the 2024 NFPA 101, effective 12/31/2026 (state publication, kept in the repository). Struck-out and underlined words are only visible on the page: text extraction merges old and new wording (for example "three five"), so read the page images, not the text. The 8th Edition (2021 NFPA 101) edits file is still to be added.

`florida/FFPC_9th_NFPA1_FL_edits.pdf`: Florida Fire Prevention Code 9th Edition amendments to NFPA 1, effective 12/31/2026. Same rule: read the page images, not the text.

`florida/FFPC_8th_NFPA101_FL_edits.pdf` and `florida/FFPC_8th_NFPA1_FL_edits.pdf`: the 8th Edition (2021 NFPA 101 and NFPA 1, effective 12/31/2023) Florida amendments. With the 9th Edition files, both code editions the tools cover now have their Florida edits on file.
