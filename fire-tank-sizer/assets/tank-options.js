/**
 * Fire Tank Sizer geometry: prefab planning catalog and field-erected screening sizes.
 * Browser: window.TankOptions. Node: module.exports.
 *
 * The prefab list is the app's existing planning catalog (representative diameters and
 * heights, nominal rounded from a vertical cylinder). It is not a manufacturer's catalog.
 *
 * Field-erected rows are the same kind of geometry: a practical diameter and height
 * whose calculated cylinder volume covers the required gallons. They are a screening
 * list to confirm with the tank manufacturer. AWWA D100 is named as the usual standard
 * for field-erected welded steel ground tanks. No manufacturer model, price, or
 * catalog capacity is stated.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TankOptions = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var GAL_PER_CUFT = 7.48051945;
  var FIELD_DIAMETERS_FT = [30, 35, 40, 45, 50, 55, 60, 70, 80, 90, 100];
  var FIELD_HEIGHTS_FT = [16, 20, 24, 28, 32, 36, 40, 48];
  var FIELD_LABEL = "Screening list — confirm diameter, height, and capacity with the tank manufacturer. Not a manufacturer's catalog. Nominal gallons are the calculated vertical-cylinder volume, rounded up to the next 1,000 gal. AWWA D100 is the usual standard for a field-erected welded steel tank of this size.";

  function cylGallons(diaFt, htFt) {
    var r = Math.max(0, diaFt) / 2;
    return Math.PI * r * r * Math.max(0, htFt) * GAL_PER_CUFT;
  }

  function buildPrefabCatalog() {
    var dias = [11, 13.5, 15.5, 18, 21, 24, 27, 30, 33, 36, 39, 42, 45, 48];
    var heights = [8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32];
    var list = [];
    var id = 0;
    dias.forEach(function (d) {
      heights.forEach(function (h) {
        var gal = Math.round(cylGallons(d, h) / 500) * 500;
        if (gal < 4000 || gal > 400000) return;
        var aspect = d / h;
        var style = "bolted-steel";
        if (aspect >= 1.2) style = "bolted-reservoir";
        else if (aspect < 0.75) style = "standpipe-style";
        list.push({
          id: "pf-" + ++id,
          nominalGal: gal,
          diaFt: d,
          htFt: h,
          style: style,
          computedGal: Math.round(cylGallons(d, h)),
        });
      });
    });
    list.sort(function (a, b) { return a.nominalGal - b.nominalGal || a.htFt - b.htFt; });
    return list;
  }

  function prefabOkCount(needGal, maxHeightFt, maxDiaFt, numTanks) {
    var need = Number(needGal);
    if (!(need > 0) || !isFinite(need)) return 0;
    var maxH = Number(maxHeightFt) || 0;
    var maxD = Number(maxDiaFt) || 0;
    var n = Math.max(1, Math.round(Number(numTanks) || 1));
    return buildPrefabCatalog().filter(function (t) {
      var okH = !(maxH > 0) || t.htFt <= maxH + 1e-9;
      var okD = !(maxD > 0) || t.diaFt <= maxD + 1e-9;
      var okV = t.computedGal * n + 1e-6 >= need;
      return okH && okD && okV;
    }).length;
  }

  /**
   * One screening row per practical diameter: the shortest practical height whose
   * calculated capacity covers needGal. Rows that are more than 2.5× the need are
   * left off so the list stays in a usable size range. Site max height and diameter
   * are marked; they do not drop a row, because the list exists for the case where
   * those limits are why no prefab fits.
   */
  function fieldErectedScreening(needGal, maxHeightFt, maxDiaFt) {
    var need = Number(needGal);
    if (!(need > 0) || !isFinite(need)) return [];
    var maxH = Number(maxHeightFt) || 0;
    var maxD = Number(maxDiaFt) || 0;
    var rows = [];
    FIELD_DIAMETERS_FT.forEach(function (d) {
      var pick = null;
      for (var i = 0; i < FIELD_HEIGHTS_FT.length; i++) {
        var h = FIELD_HEIGHTS_FT[i];
        var computed = cylGallons(d, h);
        if (computed + 1e-6 >= need) { pick = { h: h, computed: computed }; break; }
      }
      if (!pick) return;
      if (pick.computed > need * 2.5) return;
      var computedGal = Math.round(pick.computed);
      rows.push({
        id: "field-" + d + "x" + pick.h,
        diaFt: d,
        htFt: pick.h,
        computedGal: computedGal,
        nominalGal: Math.ceil(computedGal / 1000) * 1000,
        exceedsHeight: maxH > 0 && pick.h > maxH + 1e-9,
        exceedsDiameter: maxD > 0 && d > maxD + 1e-9,
        style: "AWWA D100 field-erected welded steel (screening)",
        standard: "AWWA D100",
        screening: true,
        label: FIELD_LABEL,
      });
    });
    rows.sort(function (a, b) { return a.computedGal - b.computedGal || a.diaFt - b.diaFt; });
    return rows.slice(0, 12);
  }

  /**
   * Shell check is N tanks × one tank's shell, compared with the required shell.
   * One tank below the requirement is not a shortfall when the group covers it.
   */
  function shellCapacityOk(perTankGal, numTanks, requiredShellGal) {
    var n = Math.max(1, Math.round(Number(numTanks) || 1));
    var each = Number(perTankGal);
    if (!isFinite(each)) each = 0;
    var total = each * n;
    var need = Number(requiredShellGal);
    return {
      numTanks: n,
      perTankGal: each,
      totalGal: total,
      requiredShellGal: need,
      ok: isFinite(need) && total + 1e-6 >= need,
    };
  }

  function fmtInt(n) {
    return Math.round(Number(n) || 0).toLocaleString("en-US");
  }

  function sourceName(key) {
    var s = String(key || "");
    if (s === "sprinkler") return "sprinkler";
    if (s === "fireflow" || s === "fire-flow") return "fire flow";
    return s || "demand";
  }

  /**
   * Report copy. The demand equation is the governing volume's own flow × duration.
   * A supply rate from the other demand is labeled on its own and is not multiplied
   * into that gallon total.
   */
  function demandReport(state) {
    state = state || {};
    var flow = Math.round(Math.max(0, Number(state.flowGpm) || 0));
    var dur = Math.round(Math.max(0, Number(state.durationMin) || 0));
    var product = flow * dur;
    var stored = Number(state.governingVolumeGal);
    var base = stored > 0 ? Math.round(stored) : product;
    var sprF = Math.round(Math.max(0, Number(state.sprinklerFlow) || 0));
    var sprD = Math.round(Math.max(0, Number(state.sprinklerDuration) || 0));
    var ffF = Math.round(Math.max(0, Number(state.fireFlowFlow) || 0));
    var ffD = Math.round(Math.max(0, Number(state.fireFlowDuration) || 0));
    var sprGal = sprF * sprD;
    var ffGal = ffF * ffD;
    var volKey = String(state.governingSource || "");
    var rateSrc = sourceName(state.flowSource);
    var volSrc = sourceName(volKey);
    var ffGoverns = (volKey === "fireflow" || volKey === "fire-flow") && ffGal > 0;
    var sprGoverns = volKey === "sprinkler" && sprGal > 0;
    var demandLine = "";
    var detailLine = "";
    var warning = "";
    if (ffGoverns) {
      demandLine = fmtInt(ffF) + " gpm × " + ffD + " min = " + fmtInt(ffGal) + " gal base (fire flow)";
      if (stored > 0 && Math.abs(Math.round(stored) - ffGal) > 1) {
        warning = "Warning: stated volume " + fmtInt(stored) + " gal does not match fire flow " + fmtInt(ffF) + " gpm × " + ffD + " min = " + fmtInt(ffGal) + " gal. These values come from different sources.";
      }
      base = ffGal;
      if (sprGal > 0) detailLine = "Sprinkler demand: " + fmtInt(sprF) + " gpm × " + sprD + " min = " + fmtInt(sprGal) + " gal (sprinkler)";
    } else if (sprGoverns) {
      demandLine = fmtInt(sprF) + " gpm × " + sprD + " min = " + fmtInt(sprGal) + " gal base (sprinkler)";
      if (stored > 0 && Math.abs(Math.round(stored) - sprGal) > 1) {
        warning = "Warning: stated volume " + fmtInt(stored) + " gal does not match sprinkler " + fmtInt(sprF) + " gpm × " + sprD + " min = " + fmtInt(sprGal) + " gal. These values come from different sources.";
      }
      base = sprGal;
      if (ffGal > 0) detailLine = "Fire flow: " + fmtInt(ffF) + " gpm × " + ffD + " min = " + fmtInt(ffGal) + " gal (fire flow)";
    } else if (stored > 0 && Math.abs(product - base) > 1) {
      warning = "Warning: " + fmtInt(flow) + " gpm × " + dur + " min = " + fmtInt(product) + " gal, which does not match " + fmtInt(base) + " gal. These values come from different sources. Flow is from " + rateSrc + "; volume is from " + volSrc + ".";
      demandLine = fmtInt(base) + " gal base (" + volSrc + ")";
    } else {
      demandLine = fmtInt(flow) + " gpm × " + dur + " min = " + fmtInt(base) + " gal base";
    }
    var selectedNote = "";
    if (ffGoverns || sprGoverns) {
      var gF = ffGoverns ? ffF : sprF;
      var gD = ffGoverns ? ffD : sprD;
      var gGal = ffGoverns ? ffGal : sprGal;
      selectedNote = "supply rate " + fmtInt(flow) + " gpm (" + rateSrc + ") · volume " + fmtInt(gGal) + " gal from " + volSrc + " (" + fmtInt(gF) + " gpm × " + gD + " min)";
    }
    var demandText = demandLine + (detailLine ? ". " + detailLine : "") + (warning ? ". " + warning : "");
    return {
      demandLine: demandLine,
      detailLine: detailLine,
      warning: warning,
      demandText: demandText,
      selectedNote: selectedNote,
      baseGal: base,
    };
  }

  /** Map a greater-of supply onto the tank sizer's demand fields. Does not add the two demands. */
  function demandFromSupply(supply) {
    supply = supply || {};
    var rate = supply.rateGoverns === "sprinkler" ? "sprinkler" : "fireflow";
    var volume = supply.volumeGoverns === "sprinkler" ? "sprinkler" : "fireflow";
    return {
      flowGpm: Math.round(Number(supply.supplyGpm) || 0),
      durationMin: Math.round(Number(supply.durationMin) || 0),
      governingVolumeGal: Math.round(Number(supply.supplyGal) || 0),
      fireFlowFlow: Math.round(Number(supply.fireGpm) || 0),
      fireFlowDuration: Math.round(Number(supply.fireMin) || 0),
      sprinklerFlow: Math.round(Number(supply.sprinklerGpm) || 0),
      sprinklerDuration: Math.round(Number(supply.sprinklerMin) || 0),
      flowSource: rate,
      governingSource: volume,
    };
  }

  return {
    GAL_PER_CUFT: GAL_PER_CUFT,
    FIELD_DIAMETERS_FT: FIELD_DIAMETERS_FT,
    FIELD_HEIGHTS_FT: FIELD_HEIGHTS_FT,
    FIELD_LABEL: FIELD_LABEL,
    cylGallons: cylGallons,
    buildPrefabCatalog: buildPrefabCatalog,
    prefabOkCount: prefabOkCount,
    fieldErectedScreening: fieldErectedScreening,
    demandFromSupply: demandFromSupply,
    shellCapacityOk: shellCapacityOk,
    demandReport: demandReport,
  };
});
