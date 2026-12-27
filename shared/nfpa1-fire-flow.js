/**
 * NFPA 1 required fire flow (sprinkler reduction, floors, cap, duration, greater-of),
 * one- and two-family dwellings, and the unsprinklered open parking structure reduction.
 * Browser: window.Nfpa1FireFlow. Node: module.exports.
 *
 * Read on NFPA LiNK 12/27/2026, both editions (same rules, renumbered 18.4.5 -> 18.4.4 in 2024):
 *  - FF_ROWS match NFPA 1-2024 Table 18.4.4.2.1 and NFPA 1-2021 Table 18.4.5.2.1 row by row (26 rows; scripted compare).
 *  - One- and two-family up to 5,000 sq ft: 1,000 gpm for 1 h (x.1.1), 75% sprinkler reduction (x.1.2),
 *    separation reduction 25% / 40% per Table x.1.4, not below 500 gpm (x.1.5).
 *  - One- and two-family over 5,000 sq ft: table flow (x.2.1), sprinklered 75% and 1 h (x.2.2), separation (x.2.3),
 *    sprinklered cap 2,000 gpm for 1 h (x.2.4), not below 500 gpm for 1 h (x.2.5).
 *  - Other buildings: table (x.3.1), 75% with 1,000 gpm minimum (x.3.2), 600 gpm with quick-response (x.3.3),
 *    2,000 gpm for 2 h cap (x.3.4), unsprinklered open parking structure 75% when Type I or II with a Class I standpipe,
 *    not below 1,000 gpm (x.3.5); greater of fire flow and sprinkler demand (18.4.4.4 / 18.4.5.4).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Nfpa1FireFlow = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var INF = Infinity;
  var GROUPS = [
    { key: "I", label: "Types IA and IB (NFPA 1: I (443), I (332), II (222))" },
    { key: "IIA", label: "Types IIA and IIIA (NFPA 1: II (111), III (211))" },
    { key: "IV", label: "Types IV and V-A (NFPA 1: IV (2HH), V (111))" },
    { key: "IIB", label: "Types IIB and IIIB (NFPA 1: II (000), III (200))" },
    { key: "VB", label: "Type V-B (NFPA 1: V (000))" },
  ];
  // gpm, hours, upper bounds [I, IIA, IV, IIB, VB]. null = column already ended. INF = "Greater".
  var FF_ROWS = [
    [1500, 2, 22700, 12700, 8200, 5900, 3600], [1750, 2, 30200, 17000, 10900, 7900, 4800], [2000, 2, 38700, 21800, 12900, 9800, 6200],
    [2250, 2, 48300, 24200, 17400, 12600, 7700], [2500, 2, 59000, 33200, 21300, 15400, 9400], [2750, 2, 70900, 39700, 25500, 18400, 11300],
    [3000, 3, 83700, 47100, 30100, 21800, 13400], [3250, 3, 97700, 54900, 35200, 25900, 15600], [3500, 3, 112700, 63400, 40600, 29300, 18000],
    [3750, 3, 128700, 72400, 46400, 33500, 20600], [4000, 4, 145900, 82100, 52500, 37900, 23300], [4250, 4, 164200, 92400, 59100, 42700, 26300],
    [4500, 4, 183400, 103100, 66000, 47700, 29300], [4750, 4, 203700, 114600, 73300, 53000, 32600], [5000, 4, 225200, 126700, 81100, 58600, 36000],
    [5250, 4, 247700, 139400, 89200, 65400, 39600], [5500, 4, 271200, 152600, 97700, 70600, 43400], [5750, 4, 295900, 166500, 106500, 77000, 47400],
    [6000, 4, INF, INF, 115800, 83700, 51500], [6250, 4, null, null, 125500, 90600, 55700], [6500, 4, null, null, 135500, 97900, 60200],
    [6750, 4, null, null, 145800, 106800, 64800], [7000, 4, null, null, 156700, 113200, 69600], [7250, 4, null, null, 167900, 121300, 74600],
    [7500, 4, null, null, 179400, 129600, 79800], [7750, 4, null, null, 191400, 138300, 85100], [8000, 4, null, null, INF, INF, INF],
  ];

  var UFC_SPECIAL = {
    family1: { gpm: 500, hours: 1.5, note: "Family housing, 1-story: 500 gpm / 90 min." },
    family2: { gpm: 750, hours: 1.5, note: "Family housing, 2-story: 750 gpm / 90 min." },
    family3: { gpm: 1000, hours: 1.5, note: "Family housing, 3+ stories: 1,000 gpm / 90 min." },
    vehicle: { gpm: 500, hours: 2, note: "Vehicle parking areas: 500 gpm / 2 hr." },
    aircraft: { gpm: 1000, hours: 2, note: "Aircraft parking/refueling: 1,000 gpm / 2 hr." },
  };

  var TABLE_NOTE = "Area bands match NFPA 1-2024 Table 18.4.4.2.1 and NFPA 1-2021 Table 18.4.5.2.1 (checked row by row on NFPA LiNK). A typed table flow and duration replaces the lookup. AHJ may modify.";

  // Section numbers by edition (2021 = 18.4.5.x, 2024 = 18.4.4.x).
  function secs(edition) {
    var p = edition === "2024" ? "18.4.4" : "18.4.5";
    return { base: p, table: "Table " + p + ".2.1", f1: p + ".1", f1min: p + ".1.1", f1red: p + ".1.2", f1sep: p + ".1.4", sepTable: "Table " + p + ".1.4", f1floor: p + ".1.5",
      f2: p + ".2", f2tbl: p + ".2.1", f2red: p + ".2.2", f2sep: p + ".2.3", f2cap: p + ".2.4", f2floor: p + ".2.5",
      other: p + ".3.1", red: p + ".3.2", qr: p + ".3.3", cap: p + ".3.4", park: p + ".3.5", greater: (edition === "2024" ? "18.4.4.4" : "18.4.5.4") };
  }

  function normalizeBasis(basis) {
    var s = String(basis || "nfpa1").toLowerCase();
    if (s === "florida" || s === "fl" || s === "nfpa" || s === "nfpa1" || s === "ffpc") return "nfpa1";
    if (s === "ifc" || s === "ibc") return "ifc";
    if (s === "ufc" || s === "dod") return "ufc";
    return "nfpa1";
  }

  function normalizeEdition(edition) {
    return String(edition) === "2024" ? "2024" : "2021";
  }

  function normalizeGroup(group) {
    var g = String(group || "").toUpperCase().replace(/\s+/g, "");
    var map = {
      I: "I", IA: "I", IB: "I", "I(443)": "I", "I(332)": "I", "II(222)": "I",
      IIA: "IIA", IIIA: "IIA", "II(111)": "IIA", "III(211)": "IIA",
      IV: "IV", IVA: "IV", VA: "IV", "IV(2HH)": "IV", "V(111)": "IV",
      IIB: "IIB", IIIB: "IIB", "II(000)": "IIB", "III(200)": "IIB", "TYPEII(000)": "IIB",
      VB: "VB", "V(000)": "VB", "TYPEV(000)": "VB",
    };
    return map[g] || null;
  }

  function groupLabel(key) {
    for (var i = 0; i < GROUPS.length; i++) if (GROUPS[i].key === key) return GROUPS[i].label;
    return key || "";
  }

  function sprinklerKind(input) {
    if (input.sprinklered === true && (input.sprinkler == null || input.sprinkler === "")) return "throughout";
    var s = String(input.sprinkler == null ? "none" : input.sprinkler).toLowerCase();
    if (s === "none" || s === "" || s === "false" || s === "0") return "none";
    if (s === "13d" || s === "irc") return "13d";
    if (s === "13r" || s === "s13r") return "13r";
    return "throughout";
  }

  function isQuick(input) {
    return input.quickResponse === true || input.qr === true || String(input.sprinkler || "").toLowerCase() === "sqr";
  }

  function durationForReduced(gpm) {
    return gpm <= 2750 ? 2 : gpm <= 3750 ? 3 : 4;
  }

  function tableFlow(group, area) {
    var key = normalizeGroup(group);
    var col = ["I", "IIA", "IV", "IIB", "VB"].indexOf(key);
    if (col < 0) return null;
    if (!(area >= 0)) return null;
    for (var i = 0; i < FF_ROWS.length; i++) {
      var hi = FF_ROWS[i][2 + col];
      if (hi === null) continue;
      if (area <= hi) return { gpm: FF_ROWS[i][0], hours: FF_ROWS[i][1], row: i, group: key };
    }
    return null;
  }

  function sectionCite(edition, topic) {
    var n = secs(edition);
    return "NFPA 1-" + edition + " §" + n.red + " (75% reduction, 1,000 gpm minimum), §" + n.qr + " (600 gpm with quick-response sprinklers throughout), §" + n.cap +
      " (2,000 gpm for 2 hours) and §" + n.greater + " (greater of fire flow and sprinkler demand)" + (topic ? "; " + topic : "") + ". AHJ may modify.";
  }

  /**
   * Supply the greater of fire flow and sprinkler demand. Never the sum.
   * Rates and volumes are compared separately: the supply rate is the greater gpm,
   * and the storage volume is the greater of the two (gpm × minutes) products.
   * A tie goes to sprinkler demand, matching the tank sizer's existing comparison.
   */
  function greaterOfSupply(fireGpm, fireMin, sprGpm, sprMin) {
    fireGpm = Math.max(0, Number(fireGpm) || 0);
    fireMin = Math.max(0, Number(fireMin) || 0);
    sprGpm = Math.max(0, Number(sprGpm) || 0);
    sprMin = Math.max(0, Number(sprMin) || 0);
    var fireGal = fireGpm * fireMin;
    var sprinklerGal = sprGpm * sprMin;
    var rateGoverns = sprGpm >= fireGpm && sprGpm > 0 ? "sprinkler" : "fire-flow";
    var volumeGoverns = sprinklerGal >= fireGal && sprinklerGal > 0 ? "sprinkler" : "fire-flow";
    return {
      fireGpm: fireGpm,
      fireMin: fireMin,
      fireGal: fireGal,
      sprinklerGpm: sprGpm,
      sprinklerMin: sprMin,
      sprinklerGal: sprinklerGal,
      supplyGpm: Math.max(fireGpm, sprGpm),
      supplyGal: Math.max(fireGal, sprinklerGal),
      durationMin: volumeGoverns === "sprinkler" ? sprMin : fireMin,
      sumGpm: fireGpm + sprGpm,
      sumGal: fireGal + sprinklerGal,
      rateGoverns: rateGoverns,
      volumeGoverns: volumeGoverns,
      added: false,
    };
  }

  /**
   * NFPA 1 one- and two-family dwellings (§18.4.4.1 / 18.4.4.2 in 2024, §18.4.5.1 / 18.4.5.2 in 2021).
   * input.separationReduction: 0, 25 or 40 (percent, from Table x.1.4). Reductions are applied one after the other
   * (each on the flow left by the one before), which is never less than adding the percentages.
   */
  function oneTwoFamily(input, edition, notes) {
    var n = secs(edition);
    var area = Number(input.area);
    var kind = sprinklerKind(input);
    var spr = kind !== "none";
    var sep = Number(input.separationReduction);
    if (!(sep === 25 || sep === 40)) sep = 0;
    var tableGpm, tableHours, groupKey = normalizeGroup(input.group), big = area > 5000, cites = [];
    if (!(area > 0)) return fail("Enter the fire flow area of the dwelling.");
    if (!big) {
      tableGpm = 1000; tableHours = 1;
      cites.push("§" + n.f1min + " (1,000 gpm for 1 hour up to 5,000 sq ft)");
      notes.push("One- and two-family dwelling, fire flow area 5,000 sq ft or less: 1,000 gpm for 1 hour (§" + n.f1min + ").");
    } else {
      var tg = Number(input.tableGpm), th = Number(input.tableHours);
      if (tg > 0) { tableGpm = tg; tableHours = th > 0 ? th : null; notes.push("Table flow " + tg + " gpm is user-entered, not a lookup."); }
      else {
        var looked = tableFlow(groupKey, area);
        if (!looked) return fail("Enter the construction type, or a table flow and duration.");
        tableGpm = looked.gpm; tableHours = looked.hours; groupKey = looked.group;
        notes.push("Table flow " + tableGpm.toLocaleString() + " gpm for " + tableHours + " h (" + n.table + ").");
      }
      cites.push("§" + n.f2tbl + " (" + n.table + ")");
    }
    var gpm = tableGpm, hours = tableHours, reducedGpm = null, capBinds = false;
    if (spr) {
      gpm = 0.25 * gpm;
      reducedGpm = gpm;
      if (big) { hours = 1; cites.push("§" + n.f2red + " (75% reduction, 1 hour)"); }
      else cites.push("§" + n.f1red + " (75% reduction)");
      notes.push("Approved automatic sprinkler system: 75% reduction" + (big ? " and duration 1 hour." : "."));
    }
    if (sep) {
      gpm = gpm * (1 - sep / 100);
      cites.push("§" + (big ? n.f2sep : n.f1sep) + " and " + n.sepTable + " (" + sep + "% for building separation)");
      notes.push("Building separation reduction " + sep + "% (" + n.sepTable + ": 25% for more than 30 to 50 ft between buildings on a lot or more than 15 to 25 ft to a lot line or easement; 40% beyond 50 ft or 25 ft).");
      if (spr) notes.push("The sprinkler and separation reductions are applied one after the other.");
    }
    if (big && spr && gpm > 2000) { gpm = 2000; hours = 1; capBinds = true; cites.push("§" + n.f2cap + " (2,000 gpm for 1 hour when sprinklered)"); notes.push("Sprinklered maximum 2,000 gpm for 1 hour."); }
    var floorGpm = (spr || sep) ? 500 : null;
    if (floorGpm && gpm < 500) { gpm = 500; notes.push("The reductions cannot take the flow below 500 gpm" + (big ? " for 1 hour" : "") + " (§" + (big ? n.f2floor : n.f1floor) + ")."); }
    if (floorGpm) cites.push("§" + (big ? n.f2floor : n.f1floor) + " (not less than 500 gpm)");
    if (big && floorGpm && gpm === 500) hours = 1;
    if (!(hours > 0)) return fail("Enter the table duration (hours) with a user-entered table flow.");
    if (input.quickResponse) notes.push("The 600 gpm quick-response minimum is for other buildings, not one- and two-family dwellings.");
    gpm = Math.round(gpm);
    notes.push("AHJ may modify.");
    var gallons = Math.round(gpm * hours * 60);
    var supply = greaterOfSupply(gpm, Math.round(hours * 60), input.sprinklerDemandGpm, input.sprinklerDemandMin);
    return { ok: true, basis: "nfpa1", edition: edition, group: groupKey, groupLabel: groupLabel(groupKey), area: area, rule: "nfpa1-one-two-family",
      gpm: gpm, hours: hours, residualPsi: 20, gallons: gallons, tableGpm: tableGpm, tableHours: tableHours, tableSource: big && !(Number(input.tableGpm) > 0) ? "lookup" : (big ? "user-entry" : "fixed"),
      sprinklered: spr, quickResponse: false, reducedGpm: reducedGpm, floorGpm: floorGpm, capBinds: capBinds, durationCapped: false, ahjMayModify: true,
      method: "NFPA 1 one- and two-family dwelling fire flow", cite: "NFPA 1-" + edition + " " + cites.join(", ") + ". AHJ may modify.", notes: notes, supply: supply };
  }

  function fail(message) {
    return { ok: false, error: message };
  }

  /**
   * input: { basis, edition, group, area, sprinkler, sprinklered, quickResponse,
   *          special, tableGpm, tableHours, sprinklerDemandGpm, sprinklerDemandMin }
   * User-entered tableGpm (and tableHours) overrides the lookup. Do not pass a
   * guessed code-table value; pass only a value the user typed or a lookup.
   */
  function requiredFireFlow(input) {
    input = input || {};
    var basis = normalizeBasis(input.basis);
    var edition = normalizeEdition(input.edition);
    var notes = [];
    var special = String(input.special || "");
    if (basis === "ufc" && UFC_SPECIAL[special]) {
      var sp = UFC_SPECIAL[special];
      var spGal = Math.round(sp.gpm * sp.hours * 60);
      var spSupply = greaterOfSupply(sp.gpm, Math.round(sp.hours * 60), input.sprinklerDemandGpm, input.sprinklerDemandMin);
      return {
        ok: true,
        basis: basis,
        edition: edition,
        rule: "ufc-special",
        gpm: sp.gpm,
        hours: sp.hours,
        residualPsi: 20,
        gallons: spGal,
        tableGpm: null,
        tableHours: null,
        tableSource: "ufc-special",
        sprinklered: false,
        quickResponse: false,
        reducedGpm: null,
        floorGpm: null,
        capBinds: false,
        durationCapped: false,
        ahjMayModify: false,
        method: "UFC 3-600-01 facility fire flow",
        cite: "UFC 3-600-01 facility values already in this calculator. DFPE may modify.",
        notes: [sp.note, "DFPE may modify."],
        supply: spSupply,
      };
    }

    var kind = sprinklerKind(input);
    var dwelling = basis === "nfpa1" && String(input.dwelling || "") === "oneTwoFamily";
    if (dwelling) return oneTwoFamily(input, edition, notes);
    var qr = isQuick(input) && kind !== "none" && kind !== "13d";
    var tableGpm = Number(input.tableGpm);
    var tableHours = Number(input.tableHours);
    var tableSource = "lookup";
    var groupKey = normalizeGroup(input.group);
    var area = Number(input.area);
    if (tableGpm > 0) {
      tableSource = "user-entry";
      if (!(tableHours > 0)) tableHours = null;
      notes.push("Table flow " + tableGpm + " gpm is user-entered, not a lookup.");
    } else {
      var looked = tableFlow(groupKey, area);
      if (!looked) return fail("Enter the fire-flow calculation area and construction type, or a table flow and duration.");
      tableGpm = looked.gpm;
      tableHours = looked.hours;
      groupKey = looked.group;
      notes.push("Table flow " + tableGpm.toLocaleString() + " gpm for " + tableHours + " h. " + TABLE_NOTE);
    }

    var gpm = tableGpm;
    var hours = tableHours;
    var rule = "unsprinklered";
    var floorGpm = null;
    var reducedGpm = null;
    var capBinds = false;
    var durationCapped = false;
    var ahj = false;
    var method = "Unsprinklered table fire flow";
    var cite = "";

    var nfpaSprinklered = (basis === "nfpa1" || basis === "ufc") && (kind === "throughout" || kind === "13r");
    if (nfpaSprinklered) {
      if (!(hours > 0)) {
        hours = 2;
        notes.push("Table duration was not entered. Sprinklered duration uses the 2 hour maximum.");
      }
      reducedGpm = 0.25 * tableGpm;
      floorGpm = qr ? 600 : 1000;
      capBinds = reducedGpm > 2000;
      gpm = Math.min(Math.max(reducedGpm, floorGpm), 2000);
      gpm = Math.round(gpm);
      var rawHours = hours;
      hours = Math.min(hours, 2);
      durationCapped = rawHours > 2;
      rule = "nfpa1-sprinkler";
      ahj = true;
      method = basis === "ufc"
        ? "UFC 3-600-01 using the NFPA 1 sprinkler reduction"
        : "NFPA 1 sprinklered fire flow";
      cite = sectionCite(edition, "");
      notes.push("Sprinklered throughout: Q = min(max(25% of table flow, " + floorGpm.toLocaleString() + " gpm), 2,000 gpm).");
      notes.push(qr
        ? "Quick-response sprinklers throughout: minimum 600 gpm."
        : "Minimum 1,000 gpm. Quick-response sprinklers throughout lower that floor to 600 gpm.");
      notes.push("Sprinklered duration = min(table duration, 2 hours).");
      if (capBinds) notes.push("25% of the table flow is above 2,000 gpm, so the result is capped at 2,000 gpm for 2 hours.");
      else if (gpm === 2000 && reducedGpm >= 2000) notes.push("25% of the table flow is 2,000 gpm, which is the sprinklered maximum.");
      if (reducedGpm < floorGpm) notes.push("25% of the table flow is below the minimum, so the floor governs.");
      notes.push("AHJ may modify.");
      if (basis === "ufc") notes.push("DFPE may modify. UFC special facility values are not reduced again.");
    } else if (basis === "ifc" && kind !== "none") {
      reducedGpm = kind === "13d" ? 0.5 * tableGpm : 0.25 * tableGpm;
      if (kind === "13r") {
        floorGpm = 1500;
        gpm = Math.max(reducedGpm, 1500);
        notes.push("IFC Appendix B sprinkler reduction: 25% of the table flow, not less than 1,500 gpm (NFPA 13R). The NFPA 1 2,000 gpm / 2 hour cap is not an IFC rule and is not applied.");
      } else if (kind === "13d") {
        floorGpm = 500;
        gpm = Math.max(reducedGpm, 500);
        notes.push("IFC / IRC one- and two-family reduction already in this calculator: 50% of the table flow, not less than 500 gpm. The NFPA 1 2,000 gpm cap is not applied.");
      } else {
        floorGpm = 1000;
        gpm = Math.max(reducedGpm, 1000);
        notes.push("IFC Appendix B sprinkler reduction: 25% of the table flow, not less than 1,000 gpm (NFPA 13). The NFPA 1 2,000 gpm / 2 hour cap is not applied.");
      }
      gpm = Math.round(gpm);
      hours = durationForReduced(gpm);
      rule = "ifc-b105.2";
      method = "IBC / IFC Appendix B sprinkler reduction";
      cite = "IFC Appendix B. Duration follows the reduced flow. Confirm the adopted edition and local amendments.";
    } else {
      gpm = Math.round(tableGpm);
      hours = tableHours;
      if (!(hours > 0)) return fail("Enter the table duration (hours) with a user-entered table flow.");
      method = basis === "ufc" ? "UFC 3-600-01 unsprinklered fire flow" : basis === "ifc" ? "IBC / IFC Appendix B table fire flow" : "NFPA 1 unsprinklered table fire flow";
      cite = basis === "nfpa1"
        ? "NFPA 1-" + edition + " §" + secs(edition).other + " (" + secs(edition).table + ", not sprinklered). AHJ may modify."
        : basis === "ufc" ? "UFC 3-600-01 unsprinklered facility fire flow. DFPE may modify." : "IFC Appendix B table fire flow. Confirm the adopted edition.";
      if (basis === "nfpa1") notes.push("Not sprinklered throughout: no 75% reduction. AHJ may modify.");
    }

    if (basis === "nfpa1" && !nfpaSprinklered && kind === "none" && input.openParking) {
      var pk = secs(edition).park;
      if (input.typeIorII === true && input.classIStandpipe === true) {
        reducedGpm = 0.25 * tableGpm;
        floorGpm = 1000;
        gpm = Math.round(Math.max(reducedGpm, 1000));
        rule = "nfpa1-open-parking";
        ahj = true;
        method = "NFPA 1 open parking structure reduction";
        cite = "NFPA 1-" + edition + " §" + pk + " (open parking structure not sprinklered throughout: 75% reduction where it complies with the building code, is Type I or II and has a Class I standpipe; not less than 1,000 gpm). AHJ may modify.";
        notes.push("Open parking structure, Type I or II, Class I standpipe (manual dry allowed): 25% of the table flow, not less than 1,000 gpm (§" + pk + "). The structure must also comply with the building code.");
      } else {
        notes.push("Open parking structure: the 75% reduction in §" + pk + " needs Type I or II construction and a Class I standpipe; not applied.");
      }
    }
    if (input.openParking && edition === "2024" && basis === "nfpa1") {
      notes.push("Florida, FFPC 9th Edition: new parking structures must be sprinklered (NFPA 101 42.8.3.5.1) and have a Class I standpipe (42.8.3.5.2), except small residential garages and carports (42.8.3.5.3).");
    }

    if (qr && !nfpaSprinklered) {
      notes.push("The 600 gpm quick-response minimum applies only when the building is sprinklered throughout on the NFPA 1 or UFC basis.");
    }

    var gallons = Math.round(gpm * hours * 60);
    var fireMin = Math.round(hours * 60);
    var supply = greaterOfSupply(gpm, fireMin, input.sprinklerDemandGpm, input.sprinklerDemandMin);
    if ((Number(input.sprinklerDemandGpm) || 0) > 0) {
      notes.push("Required supply is the greater of fire flow (" + gpm.toLocaleString() + " gpm) and sprinkler demand (" + Math.round(Number(input.sprinklerDemandGpm)).toLocaleString() + " gpm), not the sum (" + supply.sumGpm.toLocaleString() + " gpm).");
      notes.push("Storage volume is the greater of the two volumes (" + Math.round(supply.supplyGal).toLocaleString() + " gal), not the sum (" + Math.round(supply.sumGal).toLocaleString() + " gal).");
      if (basis === "nfpa1" || nfpaSprinklered) {
        ahj = true;
        var gsec = secs(edition).greater;
        if (cite.indexOf(gsec) < 0) cite = cite.replace(/\. AHJ may modify\.$/, "") + "; NFPA 1-" + edition + " §" + gsec + " (greater of fire flow and sprinkler demand, not the sum). AHJ may modify.";
      }
    }

    return {
      ok: true,
      basis: basis,
      edition: edition,
      group: groupKey,
      groupLabel: groupLabel(groupKey),
      area: Number.isFinite(area) ? area : null,
      rule: rule,
      gpm: gpm,
      hours: hours,
      residualPsi: 20,
      gallons: gallons,
      tableGpm: tableGpm,
      tableHours: tableSource === "user-entry" ? (Number(input.tableHours) > 0 ? Number(input.tableHours) : null) : tableHours,
      tableSource: tableSource,
      sprinklered: nfpaSprinklered || (basis === "ifc" && kind !== "none"),
      quickResponse: !!(qr && nfpaSprinklered),
      reducedGpm: reducedGpm,
      floorGpm: floorGpm,
      capBinds: capBinds,
      durationCapped: durationCapped,
      ahjMayModify: ahj,
      method: method,
      cite: cite,
      notes: notes,
      supply: supply,
    };
  }

  /**
   * Capture for Pump and Tank.
   * flowGpm × durationMin is the required fire flow at the hydrant residual, one basis.
   * The greater-of supply rate and the sprinkler demand are stored beside it and are
   * not the same product. inputs is the calculator form so a later check can recompute.
   */
  function capturePayload(out, inputs, meta) {
    meta = meta || {};
    if (!out || !out.ok || !(Number(out.gpm) > 0)) return null;
    var supply = out.supply || {};
    var fireMin = Math.round(Number(out.hours) * 60);
    var fireGal = Math.round(Number(out.gallons));
    var supplyGpm = Math.round(Number(supply.supplyGpm) || out.gpm);
    var supplyMin = Math.round(Number(supply.durationMin) || fireMin);
    var supplyGal = Math.round(Number(supply.supplyGal) || fireGal);
    return {
      source: "fire-flow",
      version: meta.version || "",
      flowGpm: Math.round(out.gpm),
      durationMin: fireMin,
      durationHours: out.hours,
      totalGallons: fireGal,
      residualPsi: Number(out.residualPsi) > 0 ? Number(out.residualPsi) : 20,
      fireFlowGpm: Math.round(out.gpm),
      fireFlowDurationMin: fireMin,
      fireFlowGallons: fireGal,
      supplyGpm: supplyGpm,
      supplyDurationMin: supplyMin,
      supplyGallons: supplyGal,
      rateSource: supply.rateGoverns || "fire-flow",
      volumeSource: supply.volumeGoverns || "fire-flow",
      sprinklerDemandGpm: Math.round(Number(supply.sprinklerGpm) || 0),
      sprinklerDemandMin: Math.round(Number(supply.sprinklerMin) || 0),
      hydrantCount: meta.hydrantCount,
      maxPerHydrant: meta.maxPerHydrant == null ? 1250 : meta.maxPerHydrant,
      codeBasis: meta.codeBasis || "",
      edition: out.edition,
      ahjMayModify: !!out.ahjMayModify,
      capturedAt: meta.capturedAt || null,
      notes: out.notes || [],
      inputs: inputs || null,
    };
  }

  return {
    GROUPS: GROUPS,
    FF_ROWS: FF_ROWS,
    TABLE_NOTE: TABLE_NOTE,
    normalizeBasis: normalizeBasis,
    normalizeEdition: normalizeEdition,
    normalizeGroup: normalizeGroup,
    tableFlow: tableFlow,
    greaterOfSupply: greaterOfSupply,
    requiredFireFlow: requiredFireFlow,
    capturePayload: capturePayload,
    sectionCite: sectionCite,
    secs: secs,
  };
});
