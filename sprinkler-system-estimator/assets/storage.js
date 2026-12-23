/**
 * Storage / ESFR comparison for the Sprinkler System Estimator.
 *
 * Built-in numbers are transcribed from NFPA 13-2022 Table 23.3.1 and
 * FM Data Sheet 8-9 Tables 3, 7, 8 and 14 (copies supplied by the owner),
 * plus the owner's brief (NFPA head count, 85 ft tower case, NFPA hose).
 * Wet systems only. Anything else is user-entered. This file does not
 * invent table cells, K-factor limits, hose values, or an FM revision.
 *
 * Sprinkler demand = (number of heads) × K × √P.
 */
(function (root) {
  "use strict";

  var HOSE_SAMPLE = {
    citation: "NFPA 13-2022 Table 20.15.2.6",
    hoseGpm: 250,
    durationMin: 60,
    note: "Sample hose allowance and duration from the brief, on the NFPA column. Editable.",
  };

  var NFPA_CITE = "NFPA 13-2022 Table 23.3.1";

  /* NFPA 13-2022 Table 23.3.1, minimum psi. 0 = dash in the table.
     Columns: pendent K14, K16.8, K22.4, K25.2; upright K14, K16.8. */
  var NFPA_COLS = { pendent: [14, 16.8, 22.4, 25.2], upright: [14, 16.8] };
  var NFPA_TABLE = {
    "class": { 25: [50, 35, 25, 15, 50, 35], 30: [50, 35, 25, 15, 50, 35], 35: [75, 52, 35, 20, 75, 52], 40: [0, 52, 0, 25, 0, 0], 45: [0, 0, 40, 40, 0, 0] },
    // The 45 ft row for cartoned expanded plastics was not in the supplied copy.
    "cartoned-expanded": { 25: [50, 35, 0, 0, 50, 35], 30: [50, 35, 0, 0, 50, 35], 35: [0, 0, 0, 0, 0, 0], 40: [0, 0, 0, 0, 0, 0] },
    "exposed-unexpanded": { 25: [50, 35, 0, 0, 0, 0], 30: [50, 35, 0, 0, 0, 0], 35: [0, 0, 0, 0, 0, 0], 40: [0, 0, 75, 60, 0, 0], 45: [0, 0, 0, 0, 0, 0] },
    "exposed-expanded": { 25: [0, 0, 0, 0, 0, 0], 30: [0, 0, 0, 30, 0, 0], 32: [0, 0, 0, 0, 0, 0], 35: [0, 0, 0, 0, 0, 0], 40: [0, 0, 0, 60, 0, 0], 45: [0, 0, 0, 0, 0, 0] },
  };
  /* Design sprinklers: from the owner's brief. Table 23.3.1 lists pressure only. */
  var NFPA_HEADS = 12;

  /* FM Data Sheet 8-9 ceiling-level tables, wet system, 160°F. "heads@psi", "" = blank cell.
     Rows are maximum ceiling height in ft. */
  var FM_COLS = {
    "pendent-quick": [11.2, 14, 16.8, 22.4, 25.2, "25.2EC"],
    "pendent-standard": [11.2, 14, 19.6, 25.2],
    "upright-quick": [11.2, 14, 16.8, "25.2EC"],
    "upright-standard": [11.2, 16.8, 25.2],
  };
  function fmRowSet(pq, ps, uq, us) {
    function cells(t) { return t.split(" ").map(function (c) { return c === "-" ? "" : c; }); }
    return { "pendent-quick": cells(pq), "pendent-standard": cells(ps), "upright-quick": cells(uq), "upright-standard": cells(us) };
  }
  var FM_TABLES = {
    "3": {
      10: fmRowSet("12@7 9@7 9@7 9@20 9@20 6@20", "12@7 9@7 9@16 9@7", "12@7 9@7 9@7 6@20", "12@7 9@7 9@7"),
      15: fmRowSet("12@15 12@10 12@7 9@20 9@20 6@20", "12@15 12@10 9@16 10@7", "12@15 12@10 12@7 6@20", "12@15 12@7 10@7"),
      20: fmRowSet("10@30 10@20 10@13 9@20 9@20 6@20", "10@30 10@20 9@16 10@7", "10@30 10@20 10@13 6@20", "10@30 10@13 10@7"),
      25: fmRowSet("10@30 10@20 10@13 9@20 9@20 6@20", "10@30 10@20 9@16 10@7", "10@30 10@20 10@13 6@20", "10@30 10@13 10@7"),
      30: fmRowSet("25@50 12@50 12@35 9@20 9@20 6@30", "25@50 25@32 9@16 9@10", "25@50 12@50 12@35 6@30", "25@50 25@22 12@20"),
      35: fmRowSet("- 9@75 9@52 9@28 9@22 6@60", "- - 15@25 9@30", "- 12@75 12@52 8@40", "- - -"),
      40: fmRowSet("- 9@75 9@52 9@28 9@22 -", "- - - 9@30", "- - - -", "- - -"),
    },
    "7": {
      10: fmRowSet("12@7 9@7 9@7 9@20 9@20 6@20", "12@7 9@7 9@16 9@7", "12@7 9@7 9@7 6@20", "12@7 9@7 9@7"),
      20: fmRowSet("12@10 12@7 12@7 9@20 9@20 6@20", "12@10 12@7 9@16 9@10", "12@10 12@7 12@7 6@20", "12@10 12@7 12@7"),
      25: fmRowSet("15@16 12@16 12@11 9@20 9@20 6@22", "15@16 15@10 9@16 9@10", "15@16 12@16 12@11 6@22", "15@16 15@7 10@20"),
      30: fmRowSet("18@50 12@50 12@35 9@20 9@20 6@30", "18@50 18@32 9@16 9@10", "18@50 12@50 12@35 6@30", "18@50 18@22 12@20"),
      35: fmRowSet("- 12@75 12@52 12@29 12@23 6@60", "- - 15@25 9@30", "- - - 8@40", "- - -"),
      40: fmRowSet("- 12@75 12@52 9@50 9@40 -", "- - - 9@30", "- - - -", "- - -"),
    },
    "8": {
      10: fmRowSet("12@7 9@7 9@7 9@20 9@20 6@20", "12@7 9@7 9@16 9@7", "12@7 9@7 9@7 6@20", "12@7 9@7 9@7"),
      15: fmRowSet("15@16 12@16 12@11 9@20 9@20 6@20", "15@16 12@16 9@16 10@7", "15@16 12@16 12@11 6@20", "15@16 12@11 10@7"),
      20: fmRowSet("12@30 12@18 12@13 9@20 9@20 6@22", "12@30 12@18 9@16 12@7", "12@30 12@18 12@13 6@22", "12@30 12@13 12@7"),
      25: fmRowSet("15@65 9@35 9@24 9@20 9@20 6@22", "15@65 15@42 9@16 12@10", "15@65 12@50 12@35 6@22", "15@65 15@29 12@20"),
      30: fmRowSet("- 12@50 12@35 9@20 9@20 6@30", "- - 9@16 12@15", "- - - 6@30", "- - 12@20"),
      35: fmRowSet("- 12@75 12@52 12@29 12@23 6@60", "- - 15@25 9@30", "- - - 8@40", "- - -"),
      40: fmRowSet("- 12@75 12@52 9@50 9@40 -", "- - - 9@30", "- - - -", "- - -"),
    },
  };
  var FM_HOSE_CITE = "FM Data Sheet 8-9 Table 14";

  /** 85 ft tower case from the owner's brief. It is above the height of Tables 3, 7 and 8. */
  var FM_ROWS = [
    {
      id: "fm-tower-85-k252-shielded",
      citation: "FM Data Sheet 8-9, figure from the owner's brief",
      ceilingFt: 85,
      kFactor: 25.2,
      response: "quick-response",
      fireCase: "shielded",
      heads: 12,
      pressurePsi: 50,
      permitted: true,
      note: "Tower case at 85 ft, quick-response K-25.2, shielded fire. Brief figure: 12 heads at 50 psi. Not in Table 3, 7 or 8; confirm the table on your revision.",
    },
  ];

  var SAMPLE = { commodity: "Class IV", storageFt: 35, ceilingFt: 40, kFactor: 25.2, orientation: "pendent", response: "quick-response", coverage: "standard", fireCase: "" };
  var CASES = [
    { id: "class-iv-35-40", label: "Open-frame racks" },
    { id: "pile", label: "Solid-piled, palletized, shelf or bin-box" },
    { id: "tower-85-shielded", label: "Tower, 85 ft, quick-response K-25.2, shielded fire" },
    { id: "custom", label: "User-entered arrangement" },
  ];

  var DS326 = {
    citation: "FM Data Sheet 3-26 Table 2 and section 2.3.1.14",
    note: "No figure from the brief is stored for Data Sheet 3-26. Enter Table 2 and section 2.3.1.14 from the revision you typed.",
  };

  function num(v) {
    if (v == null || v === "") return null;
    var n = parseFloat(v);
    return Number.isFinite(n) ? n : null;
  }

  function kClose(a, b) {
    if (a == null || b == null) return false;
    return Math.abs(a - b) < 0.051;
  }

  function sameText(a, b) {
    return String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  }

  function esfrSprinklerGpm(heads, k, psi) {
    var n = num(heads);
    var K = num(k);
    var p = num(psi);
    if (n == null || K == null || p == null) return null;
    if (!(n > 0) || !(K > 0) || p < 0) return null;
    return n * K * Math.sqrt(p);
  }

  function roundGpm(q) {
    if (q == null || !Number.isFinite(q)) return null;
    return Math.round(q);
  }

  function formatInt(n) {
    if (n == null || !Number.isFinite(Number(n))) return "—";
    var s = String(Math.round(Number(n)));
    var neg = s.charAt(0) === "-";
    if (neg) s = s.slice(1);
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return neg ? "-" + s : s;
  }

  function format1(n) {
    if (n == null || !Number.isFinite(Number(n))) return "—";
    var r = Math.round(Number(n) * 10) / 10;
    var neg = r < 0;
    var fixed = Math.abs(r).toFixed(1).split(".");
    fixed[0] = fixed[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (neg ? "-" : "") + fixed.join(".");
  }

  function commodityKey(v) {
    var t = String(v || "").trim().toLowerCase().replace(/\s+/g, " ").replace(/nonexpanded/g, "unexpanded");
    var m = t.match(/^(?:class )?(1|2|3|4|i|ii|iii|iv)$/);
    if (m) return "class-" + ({ i: 1, ii: 2, iii: 3, iv: 4 }[m[1]] || Number(m[1]));
    m = t.match(/^(cartoned|exposed) (unexpanded|expanded) plastics?$/);
    return m ? m[1] + "-" + m[2] : "";
  }

  function commodityName(key) {
    if (key.indexOf("class-") === 0) return "Class " + ["", "I", "II", "III", "IV"][Number(key.slice(6))];
    return key.replace("-", " ") + " plastic";
  }

  function orientationOf(input) {
    var t = String((input && input.orientation) || "").toLowerCase();
    return t.indexOf("upright") >= 0 ? "upright" : "pendent";
  }

  function rowHeight(table, ceilingFt) {
    var hs = Object.keys(table).map(Number).sort(function (a, b) { return a - b; });
    for (var i = 0; i < hs.length; i++) if (ceilingFt <= hs[i]) return hs[i];
    return null;
  }

  /** NFPA 13-2022 Table 23.3.1 cell for one K-factor. null = outside the loaded table. */
  function findNfpaRow(input) {
    if (String((input && input.edition) || "") !== "2022") return null;
    if (String(input.coverage || "") === "extended") return null;
    var ck = commodityKey(input.commodity);
    var table = NFPA_TABLE[ck.indexOf("class-") === 0 || ck === "cartoned-unexpanded" ? "class" : ck];
    var ceilingFt = num(input.ceilingFt);
    var storageFt = num(input.storageFt);
    var k = num(input.kFactor);
    if (!table || ceilingFt == null || !(ceilingFt > 0) || k == null) return null;
    if (storageFt != null && storageFt >= ceilingFt) return null;
    var listed = [14, 16.8, 22.4, 25.2].filter(function (x) { return kClose(x, k); })[0];
    var h = rowHeight(table, ceilingFt);
    if (listed == null || h == null) return null;
    var side = orientationOf(input);
    var col = NFPA_COLS[side].indexOf(listed);
    var psi = col < 0 ? 0 : table[h][side === "upright" ? 4 + col : col];
    var racks = input.caseId === "class-iv-35-40";
    var why = "";
    if (ck === "exposed-expanded" && psi && h === 40 && racks) {
      psi = 0;
      why = " The 40 ft figure is limited to palletized and solid-pile closed arrays up to 25 ft (footnote c).";
    }
    var note;
    if (psi) {
      note = "K-" + listed + " " + side + " is permitted: " + NFPA_HEADS + " heads at " + psi + " psi (" + h + " ft ceiling row; head count from the brief).";
      if (ck === "exposed-expanded") {
        note += " Footnote b: applies only when all of Section 27.4 is met, including vertical barriers.";
        if (h === 40) note += " Footnote c: palletized and solid-pile closed arrays up to 25 ft storage only.";
      }
    } else {
      note = "K-" + listed + " is not permitted at a " + h + " ft ceiling for " + commodityName(ck) +
        (storageFt != null ? " commodity stored " + storageFt + " ft" : "") +
        (side === "upright" ? " (upright)" : "") + "." + why;
      if (ck === "exposed-expanded" && h < 30 && side === "pendent" && listed === 25.2) {
        note += " The 30 ft row lists K-25.2 at 30 psi with footnote b (Section 27.4, vertical barriers). Confirm before applying it to a lower ceiling; this tool does not move it down.";
      }
    }
    return {
      citation: NFPA_CITE,
      kFactor: listed,
      ceilingRowFt: h,
      orientation: side,
      heads: psi ? NFPA_HEADS : null,
      pressurePsi: psi || null,
      permitted: !!psi,
      note: note,
    };
  }

  function fmTableFor(input) {
    var ck = commodityKey(input.commodity);
    var high = ck === "class-4" || ck === "cartoned-unexpanded";
    var low = ck === "class-1" || ck === "class-2" || ck === "class-3";
    if (input.caseId === "pile") return high ? "3" : "";
    if (input.caseId === "class-iv-35-40") return high ? "8" : low ? "7" : "";
    return "";
  }

  /** Why there is no FM figure, or the figure itself. */
  function fmLookup(input) {
    var k = num(input.kFactor);
    var ceilingFt = num(input.ceilingFt);
    var storageFt = num(input.storageFt);
    var response = String(input.response || "").toLowerCase();
    var resp = response.indexOf("quick") >= 0 ? "quick" : response.indexOf("standard") >= 0 ? "standard" : "";
    if (input.caseId === "tower-85-shielded" || (input.caseId === "custom" && ceilingFt === 85)) {
      var fire = String(input.fireCase || "").toLowerCase();
      if (ceilingFt === 85 && kClose(k, 25.2) && resp !== "standard" && (fire === "" || fire.indexOf("shield") >= 0)) return { row: FM_ROWS[0] };
    }
    var id = fmTableFor(input);
    if (!id) return { why: "No FM table is loaded for this commodity and arrangement." };
    var cite = "FM Data Sheet 8-9, Table " + id;
    if (!resp) return { why: "Choose quick or standard response.", cite: cite };
    if (ceilingFt == null || !(ceilingFt > 0)) return { why: "Enter the ceiling height.", cite: cite };
    if (storageFt != null && storageFt >= ceilingFt) return { why: "Storage height must be below the ceiling.", cite: cite };
    var h = rowHeight(FM_TABLES[id], ceilingFt);
    if (h == null) return { why: "Table " + id + " stops at a 40 ft ceiling.", cite: cite };
    var side = orientationOf(input);
    var group = side + "-" + resp;
    var ec = String(input.coverage || "") === "extended";
    var cols = FM_COLS[group];
    var col = -1;
    for (var i = 0; i < cols.length; i++) {
      var isEc = cols[i] === "25.2EC";
      if (isEc === ec && kClose(isEc ? 25.2 : cols[i], k)) col = i;
    }
    var label = "K-" + k + (ec ? " extended-coverage" : "") + " " + side + " " + resp + "-response";
    var cell = col < 0 ? "" : FM_TABLES[id][h][group][col];
    if (!cell) return { why: "Table " + id + " gives no design for " + label + " at the " + h + " ft ceiling row.", cite: cite };
    var parts = cell.split("@");
    var note = "Table " + id + ", " + h + " ft maximum ceiling row: " + label + ", " + parts[0] + " heads at " + parts[1] + " psi.";
    if (ec && h === 35 && side === "pendent") note += " Footnote a: 8 heads at 40 psi is an acceptable alternative with 12 ft maximum linear spacing.";
    return { row: { citation: cite, heads: Number(parts[0]), pressurePsi: Number(parts[1]), ceilingRowFt: h, kFactor: k, permitted: true, note: note } };
  }

  function findFmRow(input) {
    return fmLookup(input || {}).row || null;
  }

  /** FM Data Sheet 8-9 Table 14. */
  function fmHose(heads, coverage) {
    var n = num(heads);
    if (n == null || !(n > 0)) return null;
    var ec = String(coverage || "") === "extended";
    var tier = n <= (ec ? 6 : 12) ? 0 : n <= (ec ? 9 : 19) ? 1 : 2;
    return {
      hoseGpm: [250, 500, 500][tier],
      durationMin: [60, 90, 120][tier],
      note: ec && tier === 1 ? "With 12 ft maximum linear spacing, Table 14 allows 250 gpm for 60 min." : "",
    };
  }

  function kFactorFlag(input) {
    var src = input || {};
    if (String(src.edition || "") !== "2022") {
      return {
        status: "user-entered",
        permitted: null,
        citation: "NFPA edition is not 2022",
        message: "Built-in K-factor flags are only for NFPA 13-2022. Enter whether this K-factor is permitted for the edition you selected. No 2022 cell is copied into another edition.",
      };
    }
    var row = findNfpaRow(src);
    if (!row) {
      return {
        status: "no-row",
        permitted: null,
        citation: NFPA_CITE,
        message: "No built-in NFPA 13-2022 Table 23.3.1 cell for this commodity, ceiling height, K-factor, and coverage. Enter the design from your copy.",
      };
    }
    if (!row.permitted) {
      return { status: "not-permitted", permitted: false, kFactor: row.kFactor, citation: row.citation, pressurePsi: null, heads: null, message: row.note + " No design pressure is stored for this K-factor." };
    }
    return { status: "permitted", permitted: true, kFactor: row.kFactor, citation: row.citation, pressurePsi: row.pressurePsi, heads: row.heads, message: row.note };
  }

  function permissionNotes(input) {
    var src = input || {};
    var notes = [];
    [25.2, 16.8, 14, 22.4].forEach(function (k) {
      var row = findNfpaRow(Object.assign({}, src, { kFactor: k }));
      if (row) notes.push({ kFactor: k, permitted: row.permitted, pressurePsi: row.pressurePsi, heads: row.heads, citation: row.citation, note: row.note });
    });
    return notes;
  }

  function applyCase(caseId, current) {
    var out = Object.assign({}, current || {}, { caseId: caseId });
    if (caseId === "tower-85-shielded") {
      Object.assign(out, { commodity: "", storageFt: "", ceilingFt: 85, kFactor: 25.2, orientation: "pendent", response: "quick-response", coverage: "standard", fireCase: "shielded" });
    } else if (caseId !== "custom") {
      // Keep what the user entered; fill the sample only after the tower case cleared it.
      if (!out.commodity) Object.assign(out, SAMPLE);
      out.fireCase = "";
    }
    return out;
  }

  function fillFromRows(input) {
    var out = Object.assign({}, input || {});
    if (out.hoseSource !== "user") {
      out.nfpaHose = HOSE_SAMPLE.hoseGpm;
      out.nfpaDuration = HOSE_SAMPLE.durationMin;
      out.hoseSource = "builtin";
    }
    var nfpa = findNfpaRow(out);
    var fm = findFmRow(out);
    [["nfpa", nfpa], ["fm", fm]].forEach(function (pair) {
      var p = pair[0], row = pair[1];
      [["Psi", "pressurePsi"], ["Heads", "heads"]].forEach(function (f) {
        var key = p + f[0];
        if (out[key + "Source"] === "user") return;
        var v = row && row.permitted !== false ? row[f[1]] : null;
        out[key] = v == null ? "" : v;
        out[key + "Source"] = v == null ? "none" : "builtin";
      });
    });
    if (out.fmHoseSource !== "user") {
      var hose = fmHose(out.fmHeads, out.coverage);
      out.fmHose = hose ? hose.hoseGpm : "";
      out.fmDuration = hose ? hose.durationMin : "";
      out.fmHoseSource = "builtin";
    }
    return out;
  }

  function blankInput() {
    return {
      edition: "2022",
      editionLabel: "",
      fmRevision: "",
      caseId: "class-iv-35-40",
      commodity: "Class IV",
      storageFt: 35,
      ceilingFt: 40,
      kFactor: 25.2,
      orientation: "pendent",
      response: "quick-response",
      coverage: "standard",
      fireCase: "",
      nfpaHeads: "",
      nfpaPsi: "",
      nfpaHeadsSource: "builtin",
      nfpaPsiSource: "builtin",
      fmHeads: "",
      fmPsi: "",
      fmHeadsSource: "builtin",
      fmPsiSource: "builtin",
      nfpaHose: "",
      nfpaDuration: "",
      fmHose: "",
      fmDuration: "",
      hoseSource: "builtin",
      fmHoseSource: "builtin",
      govern: "greater",
      ds326Table2: "",
      ds326Section: "",
    };
  }

  function sampleInput() {
    return fillFromRows(blankInput());
  }

  function fmRevisionText(revision) {
    var rev = String(revision || "").trim();
    if (!rev) return "FM revision not entered — type the revision printed on your data sheets.";
    return "FM revision entered: " + rev + ".";
  }

  function sideResult(entry, flag, citation, builtin) {
    var blocked = !!(flag && flag.permitted === false);
    var arithmetic = esfrSprinklerGpm(entry.heads, entry.kFactor, entry.psi);
    var raw = blocked ? null : arithmetic;
    var sprinklerGpm = raw == null ? null : roundGpm(raw);
    var hose = num(entry.hoseGpm);
    var duration = num(entry.durationMin);
    var total = sprinklerGpm == null || hose == null ? null : sprinklerGpm + hose;
    var builtinPsi = builtin && builtin.pressurePsi != null ? builtin.pressurePsi : null;
    var enteredPsi = num(entry.psi);
    return {
      heads: num(entry.heads),
      psi: enteredPsi,
      kFactor: num(entry.kFactor),
      rawGpm: raw,
      arithmeticGpm: arithmetic,
      sprinklerGpm: sprinklerGpm,
      hoseGpm: hose,
      durationMin: duration,
      totalGpm: total,
      blocked: blocked,
      permitted: flag ? flag.permitted : null,
      flagStatus: flag ? flag.status : "no-row",
      flagMessage: flag ? flag.message : "",
      citation: citation,
      builtinPsi: builtinPsi,
      builtinHeads: builtin && builtin.heads != null ? builtin.heads : null,
      differsFromBuiltin: builtinPsi != null && enteredPsi != null && Math.abs(enteredPsi - builtinPsi) > 0.05,
    };
  }

  function pickGoverning(nfpa, fm, govern) {
    if (govern === "nfpa") return nfpa.totalGpm == null ? null : "nfpa";
    if (govern === "fm") return fm.totalGpm == null ? null : "fm";
    if (nfpa.totalGpm == null && fm.totalGpm == null) return null;
    if (fm.totalGpm == null) return "nfpa";
    if (nfpa.totalGpm == null) return "fm";
    return fm.totalGpm > nfpa.totalGpm ? "fm" : "nfpa";
  }

  function demandSentence(side, label) {
    if (!side || side.sprinklerGpm == null) return label + ": no sprinkler demand (enter heads and pressure, or the K-factor is not permitted).";
    var rawBit = side.rawGpm != null ? format1(side.rawGpm) + " gpm, shown as " + formatInt(side.sprinklerGpm) + " gpm" : formatInt(side.sprinklerGpm) + " gpm";
    return label + ": " + formatInt(side.heads) + " × " + side.kFactor + " × √" + side.psi + " = " + rawBit +
      (side.hoseGpm != null ? ", plus " + formatInt(side.hoseGpm) + " gpm hose" : "") +
      (side.durationMin != null ? " for " + formatInt(side.durationMin) + " min" : "") +
      ". Total " + formatInt(side.totalGpm) + " gpm.";
  }

  function evaluate(input) {
    var src = Object.assign({}, input || {});
    var nfpaRow = findNfpaRow(src);
    var fmFound = fmLookup(src);
    var fmRow = fmFound.row || null;
    var nfpaFlag = kFactorFlag(src);
    var tableHose = src.fmHoseSource === "user" ? null : fmHose(src.fmHeads, src.coverage);
    if (tableHose) {
      src.fmHose = tableHose.hoseGpm;
      src.fmDuration = tableHose.durationMin;
    }
    var fmFlag = fmRow
      ? { status: "permitted", permitted: true, message: fmRow.note, citation: fmRow.citation }
      : {
          status: "no-row",
          permitted: null,
          message: fmFound.why + " Enter heads and pressure from your data sheet. Nothing is inferred.",
          citation: fmFound.cite || "FM Data Sheet 8-9",
        };
    var nfpaCitation = (nfpaRow && nfpaRow.citation) || "NFPA 13-2022 Table 23.3.1";
    if (String(src.edition || "") !== "2022") {
      nfpaCitation = (String(src.editionLabel || "").trim() || "Other NFPA edition") + " — user-entered. Built-in Table 23.3.1 cells are not applied.";
    }
    var fmCitation = ((fmRow && fmRow.citation) || fmFlag.citation) + " " + fmRevisionText(src.fmRevision);
    var nfpa = sideResult(
      { heads: src.nfpaHeads, psi: src.nfpaPsi, kFactor: src.kFactor, hoseGpm: src.nfpaHose, durationMin: src.nfpaDuration },
      nfpaFlag,
      nfpaCitation,
      nfpaRow
    );
    var fm = sideResult(
      { heads: src.fmHeads, psi: src.fmPsi, kFactor: src.kFactor, hoseGpm: src.fmHose, durationMin: src.fmDuration },
      fmFlag,
      fmCitation,
      fmRow
    );
    fm.hoseCitation = tableHose ? FM_HOSE_CITE : "user-entered FM hose and duration";
    fm.hoseNote = tableHose ? tableHose.note : "";
    var key = pickGoverning(nfpa, fm, src.govern || "greater");
    var chosen = key === "fm" ? fm : key === "nfpa" ? nfpa : null;
    var governLabel = key === "fm" ? "FM" : key === "nfpa" ? "NFPA" : "";
    var governing = null;
    if (chosen) {
      var hoseCite = key === "fm" ? fm.hoseCitation : HOSE_SAMPLE.citation;
      governing = {
        key: key,
        label: governLabel,
        heads: chosen.heads,
        psi: chosen.psi,
        kFactor: chosen.kFactor,
        sprinklerGpm: chosen.sprinklerGpm,
        hoseGpm: chosen.hoseGpm,
        durationMin: chosen.durationMin,
        totalGpm: chosen.totalGpm,
        citation: chosen.citation,
        durationBasis: "Duration " + formatInt(chosen.durationMin) + " min. Hose " + formatInt(chosen.hoseGpm) +
          " gpm. " + hoseCite + ". " + (key === "fm" ? fm.hoseNote : HOSE_SAMPLE.note) + " " + fmRevisionText(src.fmRevision),
        demandBasis: "Storage / ESFR comparison. Governing column: " + governLabel +
          (src.govern === "greater" || !src.govern ? " (greater demand)" : " (selected)") + ". " +
          demandSentence(nfpa, "NFPA") + " " + demandSentence(fm, "FM") + " " +
          "NFPA hose: " + HOSE_SAMPLE.citation + ". FM hose: " + fm.hoseCitation + ". " + DS326.citation + ": " +
          (String(src.ds326Table2 || "").trim() || "Table 2 not entered") + ". Section 2.3.1.14: " +
          (String(src.ds326Section || "").trim() || "not entered") + ". " + fmRevisionText(src.fmRevision),
      };
    }
    return {
      edition: String(src.edition || ""),
      editionLabel: String(src.editionLabel || ""),
      fmRevision: String(src.fmRevision || "").trim(),
      fmRevisionText: fmRevisionText(src.fmRevision),
      nfpa: nfpa,
      fm: fm,
      hoseCitation: HOSE_SAMPLE.citation,
      hoseNote: HOSE_SAMPLE.note,
      ds326: {
        citation: DS326.citation,
        note: DS326.note,
        table2: String(src.ds326Table2 || "").trim(),
        section: String(src.ds326Section || "").trim(),
      },
      permissionNotes: permissionNotes(src),
      governingKey: key,
      governing: governing,
    };
  }

  root.FireToolshedStorage = {
    HOSE_SAMPLE: HOSE_SAMPLE,
    NFPA_TABLE: NFPA_TABLE,
    FM_TABLES: FM_TABLES,
    FM_COLS: FM_COLS,
    FM_ROWS: FM_ROWS,
    fmHose: fmHose,
    CASES: CASES,
    DS326: DS326,
    esfrSprinklerGpm: esfrSprinklerGpm,
    roundGpm: roundGpm,
    formatInt: formatInt,
    format1: format1,
    findNfpaRow: findNfpaRow,
    findFmRow: findFmRow,
    kFactorFlag: kFactorFlag,
    permissionNotes: permissionNotes,
    applyCase: applyCase,
    fillFromRows: fillFromRows,
    blankInput: blankInput,
    sampleInput: sampleInput,
    evaluate: evaluate,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
