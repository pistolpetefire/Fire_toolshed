/**
 * Occupant Egress: NFPA 101 occupancy egress limits and the 7.7.2 exit discharge share.
 * Browser: window.NfpaLimits. Node: module.exports.
 *
 * Source: NFPA 101 Table A.7.6 (annex summary of the occupancy chapters), read on NFPA LiNK in the 2021 and the
 * 2024 editions on 12/27/2026; every value matches between editions. Chapter numbering checked on LiNK:
 * 12.2.5.2 common path (2021 and 2024), 30.2.5.2 / 30.2.5.3 (2024), 40.2.6 with Table 40.2.6.1 (2024).
 * 7.7.2(1): 2021 and 2024 limit discharge through the level of discharge to 50% of the required exits and
 * capacity; 2024 adds 7.7.2(1)(c), up to 75% of exit stairs through vestibules or foyers meeting 7.7.2(3)(b)
 * where the level of discharge is sprinklered throughout (9.7). Read on LiNK 12/27/2026.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.NfpaLimits = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  /**
     * NFPA 101 occupancy limits (common path, dead end, travel), new and existing buildings.
     * Values: NFPA 101 Table A.7.6 (annex summary), read on NFPA LiNK in both the 2021 and 2024 editions on
     * 12/27/2026; every value is the same in both editions. The requirements sit in each occupancy chapter's
     * x.2.5 (arrangement of means of egress: common path x.2.5.2, dead ends x.2.5.3) and x.2.6 (travel distance).
     * yes = sprinklered throughout, no = not sprinklered. null = not permitted without sprinklers.
     * Infinity = no requirement (NR in Table A.7.6). "existing" overrides only the values that differ.
     */
    var GROUPS = [
      { id: "assembly", label: "Assembly (Ch. 12 new, 13 existing)", ch: { n: "12", e: "13" }, small50: true,
        travel: { yes: 250, no: 200 }, common: { yes: 20, no: 20 }, deadEnd: { yes: 20, no: 20 } },
      { id: "educational", label: "Educational (Ch. 14 new, 15 existing)", ch: { n: "14", e: "15" },
        travel: { yes: 200, no: 150 }, common: { yes: 100, no: 75 }, deadEnd: { yes: 50, no: 20 } },
      { id: "day_care", label: "Day-Care (Ch. 16 new, 17 existing)", ch: { n: "16", e: "17" },
        travel: { yes: 200, no: 150 }, common: { yes: 100, no: 75 }, deadEnd: { yes: 50, no: 20 } },
      { id: "health_care", label: "Health Care (Ch. 18 new, 19 existing)", ch: { n: "18", e: "19" },
        travel: { yes: 200, no: null }, common: { yes: 100, no: null }, deadEnd: { yes: 30, no: null },
        existing: { travel: { yes: 200, no: 150 }, common: { yes: Infinity, no: Infinity }, deadEnd: { yes: 30, no: 30 } } },
      { id: "ambulatory", label: "Ambulatory Health Care (Ch. 20 new, 21 existing)", ch: { n: "20", e: "21" },
        travel: { yes: 200, no: 150 }, common: { yes: 100, no: 75 }, deadEnd: { yes: 50, no: 20 },
        existing: { deadEnd: { yes: 50, no: 50 } } },
      { id: "detention", label: "Detention & Correctional (Ch. 22 new, 23 existing)", ch: { n: "22", e: "23" }, detention: true,
        travel: { yes: 200, no: 150 }, common: { yes: 100, no: 50 }, deadEnd: { yes: 20, no: 20 },
        existing: { deadEnd: { yes: Infinity, no: Infinity } } },
      { id: "residential", label: "Residential: hotels, dormitories, apartments (Ch. 28 to 31)", ch: { n: "28 and 30", e: "29 and 31" }, residential: true,
        travel: { yes: 325, no: 175 }, common: { yes: 50, no: 35 }, deadEnd: { yes: 50, no: 35 },
        existing: { deadEnd: { yes: 50, no: 50 } } },
      { id: "mercantile", label: "Mercantile, Class A, B, C (Ch. 36 new, 37 existing)", ch: { n: "36", e: "37" },
        travel: { yes: 250, no: 150 }, common: { yes: 100, no: 75 }, deadEnd: { yes: 50, no: 20 },
        existing: { deadEnd: { yes: 50, no: 50 } } },
      { id: "business", label: "Business (Ch. 38 new, 39 existing)", ch: { n: "38", e: "39" },
        travel: { yes: 300, no: 200 }, common: { yes: 100, no: 75 }, deadEnd: { yes: 50, no: 20 } },
      { id: "industrial", label: "Industrial, general (Ch. 40)", ch: { n: "40", e: "40" },
        travel: { yes: 250, no: 200 }, common: { yes: 100, no: 50 }, deadEnd: { yes: 50, no: 50 } },
      { id: "industrial_special", label: "Industrial, special-purpose (Ch. 40)", ch: { n: "40", e: "40" },
        travel: { yes: 400, no: 300 }, common: { yes: 100, no: 50 }, deadEnd: { yes: 50, no: 50 } },
      { id: "storage", label: "Storage, ordinary hazard (Ch. 42)", ch: { n: "42", e: "42" },
        travel: { yes: 400, no: 200 }, common: { yes: 100, no: 50 }, deadEnd: { yes: 100, no: 50 } },
      { id: "parking_open", label: "Parking structure, open (42.8)", ch: { n: "42", e: "42" }, parking: true,
        travel: { yes: 400, no: 300 }, common: { yes: 50, no: 50 }, deadEnd: { yes: 50, no: 50 } },
      { id: "parking_enclosed", label: "Parking structure, enclosed (42.8)", ch: { n: "42", e: "42" }, parking: true,
        travel: { yes: 200, no: 150 }, common: { yes: 50, no: 50 }, deadEnd: { yes: 50, no: 50 } },
    ];

    /** Limits for an NFPA 101 group, new or existing building (exported for tests). */
    function limits(g, existing) {
      var o = { travel: g.travel, common: g.common, deadEnd: g.deadEnd };
      if (existing && g.existing) {
        if (g.existing.travel) o.travel = g.existing.travel;
        if (g.existing.common) o.common = g.existing.common;
        if (g.existing.deadEnd) o.deadEnd = g.existing.deadEnd;
      }
      return o;
    }
    function chapterCite(g, existing) {
      var ch = existing ? g.ch.e : g.ch.n;
      if (g.parking) return "NFPA 101 42.8.2.5 and 42.8.2.6 (parking structures; Table A.7.6), 2021 and 2024";
      return "NFPA 101 Chapter " + ch + " (x.2.5 common path and dead ends, x.2.6 travel; Table A.7.6), 2021 and 2024";
    }
  /**
   * 7.7.2(1) share of exit stairs that may discharge through the level of exit discharge.
   * o = { edition: "2021"|"2024", vestibules: bool (vestibules or foyers meeting 7.7.2(3)(b)),
   *       dischargeSprinklered: bool (level of discharge sprinklered throughout, 9.7), detention: bool }
   */
  function dischargeShare(o) {
    o = o || {};
    if (o.detention) return { share: 1, cite: "NFPA 101 7.7.2(1)(a): 100% in detention and correctional occupancies (Chapters 22 and 23)" };
    if (String(o.edition) === "2024" && o.vestibules && o.dischargeSprinklered)
      return { share: 0.75, cite: "NFPA 101-2024 7.7.2(1)(c): up to 75% of the required number and capacity of exit stairs through vestibules or foyers meeting 7.7.2(3)(b), level of discharge sprinklered throughout (9.7)" };
    return { share: 0.5, cite: "NFPA 101-" + (String(o.edition) === "2024" ? "2024" : "2021") + " 7.7.2(1): not more than 50% of the required exits and capacity through areas on the level of discharge" +
      (String(o.edition) === "2024" ? " (75% needs vestibules or foyers meeting 7.7.2(3)(b) and a sprinklered level of discharge)" : " (the 75% option is new in 2024)") };
  }
  /** Check: exit stairs discharging inside vs the required number. */
  function dischargeCheck(o) {
    var r = dischargeShare(o);
    var req = Math.max(0, Math.floor(Number(o.requiredStairs) || 0));
    var inside = Math.max(0, Math.floor(Number(o.insideStairs) || 0));
    if (!req) return { ok: null, share: r.share, cite: r.cite, allowed: null };
    var allowed = Math.floor(req * r.share + 1e-9);
    return { ok: inside <= allowed, share: r.share, cite: r.cite, allowed: allowed, required: req, inside: inside };
  }
  return { GROUPS: GROUPS, limits: limits, chapterCite: chapterCite, dischargeShare: dischargeShare, dischargeCheck: dischargeCheck };
});
