/**
 * Standpipe Calculator rules: NFPA 14-2019 (FFPC 8th Edition) and NFPA 14-2024 (FFPC 9th Edition).
 * Read on NFPA LiNK 12/27/2026. The two editions have the same flow and pressure rules; 2024 moved design to Chapter 10.
 * Browser: window.StandpipeRules. Node: module.exports.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.StandpipeRules = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var SWITCH_DATE = "2026-12-31";
  var SEC = {
    "2019": { label: "NFPA 14-2019 (FFPC 8th Edition)", residual: "7.8.1", first: "7.10.1.1.1", horiz: "7.10.1.1.2", add: "7.10.1.1.3", big: "7.10.1.1.3.1",
      max: "7.10.1.1.5", cls2: "7.10.2.1.1", size: "7.6.1", sizeComb: "7.6.2" },
    "2024": { label: "NFPA 14-2024 (FFPC 9th Edition)", residual: "10.2.6.1", first: "10.6.1.1.1", horiz: "10.6.1.1.3", add: "10.6.1.1.4", big: "10.6.1.1.4.1",
      max: "10.6.1.1.6", cls2: "10.6.2.1.1", size: "10.3.1.1", sizeComb: "10.3.1.2" }
  };
  function suggestEdition(iso) { return iso && String(iso) >= SWITCH_DATE ? "2024" : "2019"; }
  /**
   * o = { edition, cls: "I"|"II"|"III", n (standpipes), sprinklered, over80k (floor area over 80,000 sq ft per floor), horizontal3 (horizontal standpipe with 3+ connections on a floor) }
   */
  function demand(o) {
    var ed = String(o.edition) === "2024" ? "2024" : "2019";
    var s = SEC[ed], pre = "NFPA 14-" + ed + " ";
    var n = Math.max(1, Math.floor(Number(o.n) || 1));
    if (o.cls === "II") {
      return { edition: ed, flow: 100, residual: 65, steps: [], flowNote: pre + s.cls2 + ": Class II, 100 gpm at the hydraulically most remote hose connection",
        residualNote: pre + s.residual + ": 65 psi at the outlet of the hydraulically most remote 1-1/2 in. hose connection" };
    }
    var steps = [];
    var first = o.horizontal3 ? 750 : 500;
    steps.push(o.horizontal3 ? pre + s.horiz + ": 750 gpm for the hydraulically most demanding horizontal standpipe (3 or more hose connections on a floor)"
                             : pre + s.first + ": 500 gpm for the hydraulically most remote standpipe (250 gpm at each of the two most remote 2-1/2 in. connections)");
    var flow = first;
    for (var i = 2; i <= n; i++) {
      var add = 250;
      if (o.over80k && !o.sprinklered && i === 2) add = 500;
      flow += add;
    }
    if (n > 1) {
      steps.push(o.over80k && !o.sprinklered
        ? pre + s.big + ": over 80,000 sq ft per floor and not sprinklered throughout, the second standpipe adds 500 gpm and the third 250 gpm"
        : pre + s.add + ": 250 gpm for each additional standpipe" + (o.over80k ? " (the 500 gpm second standpipe of " + s.big + " applies only where the building is not sprinklered throughout)" : " (floor area 80,000 sq ft or less per floor)"));
    }
    var cap = o.sprinklered ? 1000 : 1250;
    var capped = flow > cap;
    if (capped) flow = cap;
    steps.push(pre + s.max + ": maximum " + cap + " gpm (" + (o.sprinklered ? "sprinklered throughout per NFPA 13" : "not sprinklered throughout") + ")" + (capped ? ", applied" : ""));
    return { edition: ed, flow: flow, residual: 100, steps: steps, capped: capped,
      flowNote: steps.join("; "),
      residualNote: pre + s.residual + ": 100 psi at the outlet of the hydraulically most remote 2-1/2 in. hose connection" };
  }
  var GARAGE_NOTE = "Florida, FFPC 9th Edition: NFPA 101 42.8.3.5.2 (Florida amendment) requires a Class I standpipe system throughout new parking structures, regardless of height, except private garages of 1,000 sq ft or less serving residential buildings and carports (42.8.3.5.3).";
  return { SEC: SEC, SWITCH_DATE: SWITCH_DATE, suggestEdition: suggestEdition, demand: demand, GARAGE_NOTE: GARAGE_NOTE };
});
