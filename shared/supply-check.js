/* Supply check: hydrant flow test curve vs. sprinkler demand, with elevation and a margin.
 * Shared by the Sprinkler Calc Import tool and the Complete Water Supply Summary.
 * Pure arithmetic, no AI. UMD: works with require() and as window.SupplyCheck.
 *
 * Curve:     P(Q) = Static - (Static - Residual) * (Q / TestFlow)^1.85   (NFPA 291 method)
 * Elevation: +0.433 psi per foot the test hydrant sits ABOVE the riser base (minus when below).
 * Margin:    usable = available * (1 - marginPct/100). It is a project policy, not a code figure.
 * Not included: friction loss in the lead-in/underground from the main to the riser. Pass
 *            leadInLossPsi when it is known; otherwise the result says it is not deducted.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SupplyCheck = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var EXP = 1.85;
  var PSI_PER_FT = 0.433;

  function num(v) {
    if (v === null || v === undefined || v === "") return NaN;
    var n = Number(v);
    return isFinite(n) ? n : NaN;
  }
  function round1(n) { return Math.round(n * 10) / 10; }

  function testOk(t) {
    t = t || {};
    var s = num(t.staticPsi), r = num(t.residualPsi), q = num(t.flowGpm);
    return s > 0 && r >= 0 && r < s && q > 0;
  }

  /** Pressure at the test hydrant's main for a flow, from the test curve. */
  function curvePsi(test, flowGpm) {
    var s = num(test.staticPsi), r = num(test.residualPsi), q = num(test.flowGpm);
    var p = s - (s - r) * Math.pow(flowGpm / q, EXP);
    return p;
  }

  /** Flow the curve delivers at a given residual (inverse of curvePsi). */
  function flowAtPsi(test, psi) {
    var s = num(test.staticPsi), r = num(test.residualPsi), q = num(test.flowGpm);
    if (!(psi < s)) return 0;
    return q * Math.pow((s - psi) / (s - r), 1 / EXP);
  }

  /**
   * check({ test:{staticPsi,residualPsi,flowGpm}, demandGpm, demandPsi,
   *         testElevFt, riserElevFt, marginPct, leadInLossPsi })
   * demandPsi is the required pressure at the base of the riser at demandGpm.
   */
  function check(i) {
    i = i || {};
    var notes = [];
    if (!testOk(i.test)) {
      return { status: "UNRESOLVED", message: "Flow test is missing or not valid (needs static greater than residual, and a flow).", notes: notes };
    }
    var q = num(i.demandGpm), d = num(i.demandPsi);
    if (!(q > 0) || !(d > 0)) {
      return { status: "UNRESOLVED", message: "Demand flow and pressure are both needed.", notes: notes };
    }
    var drop = (num(i.test.staticPsi) - num(i.test.residualPsi)) / num(i.test.staticPsi) * 100;
    if (drop < 10) notes.push("Test pressure drop is only " + round1(drop) + "% of static. Under 10% the N^1.85 curve is unreliable (NFPA 291); ask for a test that drops the residual further.");
    var curve = curvePsi(i.test, q);
    var te = num(i.testElevFt), re = num(i.riserElevFt);
    var elevKnown = isFinite(te) && isFinite(re);
    var elevPsi = elevKnown ? (te - re) * PSI_PER_FT : 0;
    if (!elevKnown) notes.push("Elevations not both entered: no elevation correction applied (hydrant to riser base).");
    var m = num(i.marginPct);
    var marginKnown = isFinite(m) && m >= 0;
    var marginPct = marginKnown ? m : 0;
    if (!marginKnown) notes.push("No supply margin entered: result is against the raw test curve.");
    var avail = curve + elevPsi;
    var usable = avail * (1 - marginPct / 100);
    var loss = num(i.leadInLossPsi);
    var lossKnown = isFinite(loss) && loss >= 0;
    if (!lossKnown) notes.push("Lead-in/underground friction loss is not deducted. Run Service Line Sizer and enter it, or treat the result as the pressure at the main.");
    var net = usable - (lossKnown ? loss : 0);
    var margin = net - d;
    var tf = num(i.test.flowGpm);
    var extrap = q > tf;
    if (q > 1.5 * tf) notes.push("Demand is more than 1.5 times the test flow: the curve is a long extrapolation. Re-test at a higher flow.");
    else if (extrap) notes.push("Demand is above the test flow: the curve is extrapolated.");
    var residualAtDemand = curve;
    if (residualAtDemand < 20 && curve > 0) notes.push("Curve residual at demand is below 20 psi at the main; confirm with the water authority.");
    var status = margin >= 0 ? "PASS" : "FAIL";
    return {
      status: status,
      demandGpm: q,
      demandPsi: d,
      curvePsi: round1(curve),
      elevationPsi: round1(elevPsi),
      elevationApplied: elevKnown,
      availablePsi: round1(avail),
      marginPct: marginPct,
      usablePsi: round1(usable),
      leadInLossPsi: lossKnown ? round1(loss) : null,
      netAvailablePsi: round1(net),
      marginPsi: round1(margin),
      boostNeededPsi: margin < 0 ? round1(-margin) : 0,
      extrapolated: extrap,
      testDropPct: round1(drop),
      notes: notes,
      message: status === "PASS"
        ? "Supply covers demand with " + round1(margin) + " psi to spare after margin" + (lossKnown ? "" : " (lead-in loss not yet deducted)") + "."
        : "Supply is short by " + round1(-margin) + " psi at " + Math.round(q) + " gpm. A pump (or a larger main) is needed.",
    };
  }

  return { EXP: EXP, PSI_PER_FT: PSI_PER_FT, testOk: testOk, curvePsi: curvePsi, flowAtPsi: flowAtPsi, check: check };
});
