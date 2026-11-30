/* Fire pump accessories: jockey pump, test header / flow meter, NPSH.
 * Pure arithmetic, UMD (window.PumpExtras or require). No AI.
 * These are hydraulic checks with stated assumptions. The NFPA 20 text is not in the Toolshed library, so
 * no NFPA 20 section numbers or tables are quoted here: compare each result with the adopted NFPA 20 edition.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PumpExtras = factory();
})(typeof self !== "undefined" ? self : this, function () {
  function num(v) {
    if (v === null || v === undefined || v === "") return NaN;
    var n = Number(v);
    return isFinite(n) ? n : NaN;
  }
  function r1(n) { return Math.round(n * 10) / 10; }
  function r2(n) { return Math.round(n * 100) / 100; }

  /** Jockey (pressure maintenance) pump: capacity must cover leakage yet stay below one sprinkler's flow. */
  function jockey(o) {
    var leak = num(o.leakageGpm), k = num(o.kFactor), p = num(o.minSprinklerPsi);
    var churn = num(o.firePumpChurnPsi), suc = num(o.staticSuctionPsi);
    var need = [];
    if (!(leak >= 0)) need.push("normal system leakage (gpm)");
    if (!(k > 0)) need.push("smallest sprinkler K-factor");
    if (!(p > 0)) need.push("minimum sprinkler operating pressure (psi)");
    if (need.length) return { status: "UNRESOLVED", need: need, notes: [] };
    var one = k * Math.sqrt(p);
    var notes = [];
    var ok = leak <= one;
    var minCap = Math.max(leak, 1);
    var rec = ok ? "Jockey rated flow at least " + r1(minCap) + " gpm and below " + r1(one) + " gpm." : "";
    if (!ok) notes.push("Leakage is more than one sprinkler would flow (" + r1(one) + " gpm at " + p + " psi). A jockey sized to cover it would hide a single sprinkler opening. Find and fix the leakage, or set the jockey from the leakage test.");
    var settings = null;
    if (churn > 0 && suc >= 0) {
      var maxSys = churn + suc;
      settings = { systemMaxPsi: r1(maxSys), note: "Typical sequence: jockey stops near the pump churn plus static suction (" + r1(maxSys) + " psi), jockey starts about 10 psi below, fire pump starts about 10 psi below that. The controller maker and the AHJ set the final values." };
    }
    return { status: ok ? "PASS" : "FAIL", oneSprinklerGpm: r1(one), minJockeyGpm: r1(minCap), recommendation: rec, settings: settings, notes: notes };
  }

  /** Smooth bore nozzle flow, Freeman: Q = 29.83 * c * d^2 * sqrt(P). d in inches, P in psi. */
  function nozzleGpm(dIn, psi) { return 29.83 * 0.97 * dIn * dIn * Math.sqrt(psi); }

  /** Test header: nozzles needed to discharge 150% of rated flow, or a flow meter range check. */
  function testing(o) {
    var q = num(o.ratedGpm), d = num(o.nozzleIn), p = num(o.nozzlePsi), meter = num(o.meterMaxGpm);
    if (!(q > 0)) return { status: "UNRESOLVED", need: ["pump rated flow"], notes: [] };
    var q150 = q * 1.5;
    var out = { q150: r1(q150), status: "UNRESOLVED", notes: [] };
    if (d > 0 && p > 0) {
      var per = nozzleGpm(d, p);
      out.perNozzleGpm = r1(per);
      out.nozzles = Math.ceil(q150 / per);
      out.status = "PASS";
      out.notes.push(out.nozzles + " nozzle" + (out.nozzles === 1 ? "" : "s") + " of " + d + " in. at " + p + " psi pass " + r1(out.nozzles * per) + " gpm, which covers 150% (" + r1(q150) + " gpm). Compare the hose valve count and outlet size with the NFPA 20 test header table for the adopted edition.");
    }
    if (meter > 0) {
      out.meterMaxGpm = meter;
      out.meterOk = meter >= q150;
      out.status = out.meterOk ? (out.status === "FAIL" ? "FAIL" : "PASS") : "FAIL";
      if (!out.meterOk) out.notes.push("Flow meter maximum " + meter + " gpm is below 150% of rated flow (" + r1(q150) + " gpm).");
      else out.notes.push("Flow meter range covers 150% (" + r1(q150) + " gpm). The meter still needs the straight pipe runs and the return piping its maker requires.");
    }
    if (!(d > 0 && p > 0) && !(meter > 0)) out.need = ["nozzle size and pressure, or flow meter maximum"];
    return out;
  }

  // water vapor pressure, psia, standard steam table values
  var VP = [[40, 0.1217], [50, 0.1781], [60, 0.2563], [70, 0.3631], [80, 0.5069], [90, 0.6982], [100, 0.9492], [120, 1.6924]];
  function vaporPsia(tF) {
    if (tF <= VP[0][0]) return VP[0][1];
    for (var i = 1; i < VP.length; i++) {
      if (tF <= VP[i][0]) { var a = VP[i - 1], b = VP[i]; return a[1] + (b[1] - a[1]) * (tF - a[0]) / (b[0] - a[0]); }
    }
    return NaN;
  }
  /** Standard atmosphere pressure, psia, for elevation in ft. */
  function atmPsia(elevFt) { return 14.696 * Math.pow(1 - 6.8754e-6 * elevFt, 5.2559); }

  /**
   * NPSH available = atmospheric head + static head (water level above pump centerline, negative for lift)
   *                  - vapor pressure head - suction friction loss.
   * Compared with NPSH required at 150% flow from the pump maker's curve plus a margin.
   */
  function npsh(o) {
    var need = [];
    var elev = num(o.siteElevFt), tF = num(o.waterTempF), hs = num(o.staticHeadFt), loss = num(o.suctionLossPsi), req = num(o.npshrFt);
    if (!isFinite(elev)) need.push("site elevation (ft)");
    if (!isFinite(tF)) need.push("design water temperature (F)");
    if (!isFinite(hs)) need.push("static head, water low level to pump centerline (ft, negative if the pump is above it)");
    if (!isFinite(loss)) need.push("suction pipe friction loss at 150% flow (psi)");
    if (need.length) return { status: "UNRESOLVED", need: need, notes: [] };
    var vp = vaporPsia(tF);
    if (!isFinite(vp)) return { status: "UNRESOLVED", need: ["water temperature between 40 and 120 F"], notes: [] };
    var ha = atmPsia(elev) * 2.307, hv = vp * 2.307, hf = loss * 2.307;
    var avail = ha + hs - hv - hf;
    var margin = isFinite(num(o.marginFt)) ? num(o.marginFt) : 5;
    var res = { status: "UNRESOLVED", atmosphericFt: r1(ha), staticFt: r1(hs), vaporFt: r2(hv), frictionFt: r1(hf), npshaFt: r1(avail), marginFt: margin, notes: [] };
    if (hs < 0) res.notes.push("Pump is above the water level (suction lift). NFPA 20 limits lift suction; confirm it is permitted for this water source and pump type.");
    if (!(req > 0)) { res.need = ["NPSH required at 150% flow, from the pump maker's curve (ft)"]; return res; }
    res.npshrFt = req;
    res.status = avail >= req + margin ? "PASS" : "FAIL";
    res.marginActualFt = r1(avail - req);
    res.notes.push("NPSH available " + r1(avail) + " ft against " + req + " ft required plus a " + margin + " ft margin (margin is a design choice, not a code figure).");
    return res;
  }

  return { jockey: jockey, testing: testing, npsh: npsh, nozzleGpm: nozzleGpm, vaporPsia: vaporPsia, atmPsia: atmPsia };
});
