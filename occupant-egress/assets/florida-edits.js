/* Florida amendments to NFPA 101 that touch egress, for the Occupant Egress tool. No AI, no network.
 * Source: the Florida State Fire Marshal amendment files kept in code-library/florida/ (read from the page
 * images, because strike and underline marks do not survive text extraction):
 *   FFPC 8th Edition (NFPA 101, 2021 ed.), effective 12/31/2023  ->  FFPC_8th_NFPA101_FL_edits.pdf
 *   FFPC 9th Edition (NFPA 101, 2024 ed.), effective 12/31/2026  ->  FFPC_9th_NFPA101_2024_FL_edits.pdf
 * Each entry is the Florida wording only. The NFPA 101 base text is not in the Toolshed library, so "was" values are
 * the struck-out words shown in the amendment file. Section numbers are the same in both editions for these items.
 * UMD: window.FloridaEdits or require().
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.FloridaEdits = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var EDITIONS = {
    "2021": { nfpa: "2021", ffpc: "8th", effective: "12/31/2023", file: "FFPC_8th_NFPA101_FL_edits.pdf", pdfPage: { stairs: 3, outside: 4, assembly: 5 } },
    "2024": { nfpa: "2024", ffpc: "9th", effective: "12/31/2026", file: "FFPC_9th_NFPA101_2024_FL_edits.pdf", pdfPage: { stairs: 3, outside: 4, assembly: 6 } },
  };
  var SWITCH_DATE = "2026-12-31"; // 9th Edition / NFPA 101-2024 takes effect

  /** Suggested edition for a date (ISO yyyy-mm-dd or Date). The user can always override. */
  function suggestEdition(d) {
    var iso = d instanceof Date ? d.toISOString().slice(0, 10) : String(d || "").slice(0, 10);
    if (!iso) return "2021";
    return iso >= SWITCH_DATE ? "2024" : "2021";
  }

  // groups: ids of NFPA_OCC_GROUPS in app.js; "*" = any
  var ITEMS = [
    { id: "7.2.1.3.3.1", sec: "7.2.1.3.3.1", topic: "Doors", groups: ["residential"], page: "stairs",
      text: "Thresholds at exterior sliding doorways serving dwelling units shall not exceed 3/4 in. (19.1 mm) in height." },
    { id: "7.2.1.13", sec: "7.2.1.13(6)", topic: "Doors", groups: ["*"], page: "stairs",
      text: "Special-purpose horizontally sliding accordion or folding door assemblies in the means of egress: if power operated, the door shall be capable of being operated manually in the event of power failure (added criterion 6)." },
    { id: "7.2.2.2.3.3", sec: "7.2.2.2.3.3", topic: "Stairs", groups: ["*"], page: "stairs",
      text: "Spiral stairs are permitted where the occupant load served does not exceed 5 (struck out: three).", was: "3", now: "5" },
    { id: "7.2.2.4.5.5", sec: "7.2.2.4.5.5", topic: "Stairs", groups: ["*"], page: "stairs",
      text: "New handrails: clearance between the handrail and the wall shall be not less than 1-1/2 in. (38 mm) (struck out: 2-1/4 in. (57 mm)).", was: "2-1/4 in.", now: "1-1/2 in." },
    { id: "7.2.2.5.3.2", sec: "7.2.2.5.3.2", topic: "Stairs", groups: ["*"], page: "stairs",
      text: "Enclosed usable space under stairs: all (struck out: both) criteria must be met, including the added item (3): the space is not used for storage of combustible or flammable liquids or other hazardous materials." },
    { id: "7.2.2.6.3.1", sec: "7.2.2.6.3.1(6)", topic: "Outside stairs", groups: ["*"], page: "outside",
      text: "Outside stairs serving four or fewer stories may be unprotected when connected to each end of an open-ended exit access corridor, only as Chapter 30 allows and only if: (a) the building, corridors, stairs and ramps are sprinklered throughout with a supervised system (Section 9.7); (b) the corridors otherwise meet exit access corridor requirements; (c) where the corridor changes direction by more than 45 degrees, there is a clear opening of at least 35 sq ft (3.3 sq m) or an outside stair." },
    { id: "7.5.2.3", sec: "7.5.2.3", topic: "Hurricane protection", groups: ["residential"], page: "outside",
      text: "Storm shutters and panels may be installed temporarily over emergency escape and rescue openings in residential occupancies during the threat of a storm. They need not meet the operational constraints of 7.2.1.5. While in place, at least one means of escape per occupied unit must be on the first floor of the unit and not within a garage, and occupants must reach it without passing through a lockable door they do not control." },
    { id: "12.3.5.1", sec: "12.3.5.1", topic: "Assembly sprinklers (new)", groups: ["assembly"], page: "assembly", assembly: "new", threshold: 100,
      uses: ["dance halls", "discotheques", "nightclubs", "bars", "restaurants", "assembly occupancies with festival seating"],
      text: "New assembly: where the occupant load exceeds 100, dance halls, discotheques, nightclubs, bars, restaurants and assembly occupancies with festival seating shall be sprinklered throughout (supervised system)." },
    { id: "13.3.5.1", sec: "13.3.5.1", topic: "Assembly sprinklers (existing)", groups: ["assembly"], page: "assembly", assembly: "existing", threshold: 300,
      uses: ["dance halls", "discotheques", "nightclubs", "assembly occupancies with festival seating"],
      text: "Existing assembly: where the occupant load exceeds 300 (struck out: 100), dance halls, discotheques, nightclubs and assembly occupancies with festival seating shall be sprinklered throughout (supervised system). Bars and restaurants are not in the existing list.", was: "100", now: "300" },
    { id: "6.1.14.4.7", sec: "6.1.14.4.7", topic: "Mixed occupancy", groups: ["business", "mercantile"], page: "stairs",
      text: "One- or two-story structures under 10,000 sq ft whose occupancy is business or mercantile under the Florida Building Code and Florida Fire Prevention Code: the AHJ enforces the wall fire-rating provisions for occupancy separation as defined in the Florida Building Code." },
  ];

  /**
   * applicable({ edition:"2021"|"2024", group:"assembly"|..., load:number })
   * Returns the list of Florida edits to show, with a status for the two assembly sprinkler thresholds.
   */
  function applicable(o) {
    o = o || {};
    var ed = EDITIONS[o.edition] || EDITIONS["2021"];
    var g = String(o.group || "");
    var load = Math.max(0, Number(o.load) || 0);
    var out = [];
    ITEMS.forEach(function (it) {
      var all = it.groups.indexOf("*") >= 0;
      if (!all && it.groups.indexOf(g) < 0) return;
      var row = { id: it.id, sec: it.sec, topic: it.topic, text: it.text, was: it.was || null, now: it.now || null,
        source: "FFPC " + ed.ffpc + " Ed. NFPA 101-" + ed.nfpa + " Florida amendments, " + it.sec, status: "NOTE" };
      if (it.threshold) {
        row.threshold = it.threshold;
        row.status = load > it.threshold ? "TRIGGERED" : "BELOW";
        row.detail = "Total occupant load " + load + (load > it.threshold ? " exceeds " : " does not exceed ") + it.threshold +
          (load > it.threshold ? ": if any space is a " + it.uses.join(", ") + ", sprinklers throughout are required." : ".");
      }
      out.push(row);
    });
    return { edition: ed, items: out };
  }

  return { EDITIONS: EDITIONS, ITEMS: ITEMS, SWITCH_DATE: SWITCH_DATE, suggestEdition: suggestEdition, applicable: applicable };
});
