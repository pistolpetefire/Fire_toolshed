/**
 * Fire Pump Sizer — standalone printable report (v2.9.0).
 * Reads the open page and saved captures. Does not size the pump and does not import demands.
 * Pump discharge pressure comes from the sprinkler capture or the System Demand Pressure entry.
 * The hydrant residual, including the fire-flow 20 psi residual, is never used as discharge pressure.
 *
 * Browser: window.FirePumpReport. Node: module.exports.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.FirePumpReport = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  var VERSION = "2.9.0";

  /** NFPA 20 edition label from the snapshot (FFPC 8th = 2019, FFPC 9th = 2022). */
  function edLabel(snap) {
    return "NFPA 20-" + (snap && String(snap.nfpa20Edition) === "2019" ? "2019" : "2022");
  }

  function num(v) {
    var n = parseFloat(v);
    return Number.isFinite(n) ? n : NaN;
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function round0(n) { return Math.round(n); }
  function round1(n) { return Math.round(n * 10) / 10; }
  function near(a, b) {
    return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 0.051;
  }

  function readJson(storage, key) {
    try {
      var raw = storage.getItem(key);
      if (!raw) return null;
      var d = JSON.parse(raw);
      return d && typeof d === "object" ? d : null;
    } catch (_) {
      return null;
    }
  }

  function textOf(id) {
    var el = document.getElementById(id);
    return el ? String(el.textContent || "").trim() : "";
  }

  function val(id) {
    var el = document.getElementById(id);
    return el ? String(el.value == null ? "" : el.value).trim() : "";
  }

  /**
   * Pump discharge demand. Never reads the hydrant residual or the fire-flow residual.
   * @returns {{ psi: number|null, source: string, notes: string[] }}
   */
  function dischargeDemand(snap) {
    snap = snap || {};
    var user = num(snap.systemPressure);
    var spr = snap.sprinkler ? num(snap.sprinkler.pressurePsi) : NaN;
    var ffRes = snap.fireflow ? (Number.isFinite(num(snap.fireflow.residualPsi)) ? num(snap.fireflow.residualPsi) : 20) : NaN;
    var notes = [];
    var psi = null;
    var source = "";

    if (spr > 0) {
      psi = spr;
      source = "Sprinkler System Estimator capture";
      if (Number.isFinite(user) && user > 0 && !near(user, spr)) {
        if (Number.isFinite(ffRes) && near(user, ffRes)) {
          notes.push(
            "System Demand Pressure is " + round1(user) +
            " psi, the same as the fire-flow hydrant residual. That residual is not the pump discharge demand. This report uses the sprinkler capture (" +
            round1(spr) + " psi)."
          );
        } else {
          psi = user;
          source = "User entry (System Demand Pressure)";
          notes.push(
            "Sprinkler capture pressure is " + round1(spr) +
            " psi. This report uses the entered System Demand Pressure (" + round1(user) +
            " psi) because it is not the hydrant residual."
          );
        }
      }
    } else if (Number.isFinite(user) && user > 0) {
      if (Number.isFinite(ffRes) && near(user, ffRes)) {
        notes.push(
          "System Demand Pressure matches the fire-flow hydrant residual (" + round1(ffRes) +
          " psi). That value is not shown as pump discharge demand. Enter the sprinkler or hydraulic-calc discharge pressure."
        );
      } else {
        psi = user;
        source = "User entry (System Demand Pressure)";
      }
    } else {
      notes.push("Pump discharge pressure has not been entered and no sprinkler capture is saved.");
    }

    notes.push("Hydrant residual is supply data only. It is not the pump discharge demand.");
    return { psi: psi, source: source, notes: notes };
  }

  /** Greater of sprinkler and fire-flow rate and volume. The two demands are not added. */
  function governing(snap) {
    snap = snap || {};
    var sprQ = snap.sprinkler ? num(snap.sprinkler.flowGpm) : NaN;
    var sprT = snap.sprinkler ? num(snap.sprinkler.durationMin) : NaN;
    var ffQ = snap.fireflow ? num(snap.fireflow.flowGpm) : NaN;
    var ffT = snap.fireflow ? num(snap.fireflow.durationMin) : NaN;
    var sprGal = sprQ > 0 && sprT > 0 ? sprQ * sprT : NaN;
    var ffGal = ffQ > 0 && ffT > 0 ? ffQ * ffT : NaN;
    var flow = NaN;
    var flowSource = "";
    if (sprQ > 0 && ffQ > 0) {
      flow = Math.max(sprQ, ffQ);
      flowSource = sprQ >= ffQ ? "sprinkler demand" : "fire flow";
    } else if (sprQ > 0) {
      flow = sprQ;
      flowSource = "sprinkler demand";
    } else if (ffQ > 0) {
      flow = ffQ;
      flowSource = "fire flow";
    }
    var gallons = NaN;
    var volumeSource = "";
    if (Number.isFinite(sprGal) && Number.isFinite(ffGal)) {
      gallons = Math.max(sprGal, ffGal);
      volumeSource = sprGal >= ffGal ? "sprinkler demand" : "fire flow";
    } else if (Number.isFinite(sprGal)) {
      gallons = sprGal;
      volumeSource = "sprinkler demand";
    } else if (Number.isFinite(ffGal)) {
      gallons = ffGal;
      volumeSource = "fire flow";
    }
    var sumQ = (sprQ > 0 ? sprQ : 0) + (ffQ > 0 ? ffQ : 0);
    var dis = dischargeDemand(snap);
    return {
      flowGpm: Number.isFinite(flow) ? round0(flow) : null,
      flowSource: flowSource,
      gallons: Number.isFinite(gallons) ? round0(gallons) : null,
      volumeSource: volumeSource,
      sumGpm: sprQ > 0 && ffQ > 0 ? round0(sumQ) : null,
      dischargePsi: dis.psi,
      dischargeSource: dis.source,
      dischargeNotes: dis.notes,
      sprinklerGpm: sprQ > 0 ? round0(sprQ) : null,
      sprinklerPsi: sprQ > 0 && num(snap.sprinkler.pressurePsi) > 0 ? round1(num(snap.sprinkler.pressurePsi)) : null,
      sprinklerMin: sprT > 0 ? round0(sprT) : null,
      fireFlowGpm: ffQ > 0 ? round0(ffQ) : null,
      fireFlowMin: ffT > 0 ? round0(ffT) : null,
      fireFlowResidualPsi: snap.fireflow ? (Number.isFinite(num(snap.fireflow.residualPsi)) ? num(snap.fireflow.residualPsi) : 20) : null,
    };
  }

  /** NFPA 20 §6.2 points (same in 2019 and 2022): churn (entered or the 140% limit), 100% rated, 150% flow at 65% pressure. */
  function testPoints(snap, demand) {
    var q = num(snap && snap.ratedGPM);
    var p = num(snap && snap.ratedPSI);
    if (!(q > 0) || !(p > 0)) return [];
    var churnIn = num(snap.churnPSI);
    var churn = Number.isFinite(churnIn) && churnIn > 0 ? churnIn : p * 1.4;
    var E = edLabel(snap);
    var rows = [
      {
        name: "Churn (shutoff)",
        flow: 0,
        psi: round1(churn),
        note: Number.isFinite(churnIn) && churnIn > 0 ? "Entered churn. Limit is 140% of rated pressure (" + E + " §6.2.2)." : "Shown at the 140% limit (" + E + " §6.2.2).",
      },
      { name: "100% rated", flow: round0(q), psi: round1(p), note: "Rated capacity and pressure (" + E + " §6.2)." },
      { name: "150% flow", flow: round0(q * 1.5), psi: round1(p * 0.65), note: "150% of rated flow at not less than 65% of rated pressure (" + E + " §6.2.1)." },
    ];
    if (demand && demand.dischargePsi > 0) {
      var dq = num(snap.systemFlow);
      rows.push({
        name: "Pump discharge demand",
        flow: dq > 0 ? round0(dq) : (demand.flowGpm || 0),
        psi: round1(demand.dischargePsi),
        note: "Discharge pressure from " + (demand.dischargeSource || "the duty entry") + ". Not the hydrant residual.",
      });
    }
    return rows;
  }

  function curveSvg(snap, demand) {
    var q = num(snap && snap.ratedGPM);
    var p = num(snap && snap.ratedPSI);
    var w = 720;
    var h = 320;
    var pad = { l: 56, r: 16, t: 28, b: 42 };
    if (!(q > 0) || !(p > 0)) {
      return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" class="chart screen-only" role="img" aria-label="Pump curve not drawn">' +
        '<rect width="100%" height="100%" fill="#fff" stroke="#cbd5e1"/>' +
        '<text x="24" y="48" font-size="16" font-weight="700" fill="#1e3a8a">Pump curve</text>' +
        '<text x="24" y="80" font-size="14" fill="#b45309">Pump rating is missing, so the curve is not drawn. Enter rated flow and pressure, then print again.</text>' +
        "</svg>"
      );
    }
    var churnIn = num(snap.churnPSI);
    var churn = Number.isFinite(churnIn) && churnIn > 0 ? churnIn : p * 1.4;
    var pts = [{ x: 0, y: churn }, { x: q, y: p }, { x: q * 1.5, y: p * 0.65 }];
    var demandPt = null;
    if (demand && demand.dischargePsi > 0) {
      var dq = num(snap.systemFlow);
      demandPt = { x: dq > 0 ? dq : (demand.flowGpm || 0), y: demand.dischargePsi };
    }
    var maxX = Math.max(q * 1.7, demandPt ? demandPt.x * 1.15 : 0, 100);
    var maxY = Math.max(churn * 1.15, demandPt ? demandPt.y * 1.2 : 0, 50);
    function X(v) { return pad.l + (v / maxX) * (w - pad.l - pad.r); }
    function Y(v) { return pad.t + (1 - v / maxY) * (h - pad.t - pad.b); }
    var d = pts.map(function (pt, i) { return (i ? "L" : "M") + X(pt.x).toFixed(1) + " " + Y(pt.y).toFixed(1); }).join(" ");
    var labels = [["Churn", pts[0]], ["100%", pts[1]], ["150%", pts[2]]];
    var body = [
      '<rect width="100%" height="100%" fill="#fff"/>',
      '<text x="16" y="20" font-size="14" font-weight="700" fill="#1e3a8a">Pump curve vs discharge demand</text>',
      '<line x1="' + pad.l + '" y1="' + (h - pad.b) + '" x2="' + (w - pad.r) + '" y2="' + (h - pad.b) + '" stroke="#94a3b8"/>',
      '<line x1="' + pad.l + '" y1="' + pad.t + '" x2="' + pad.l + '" y2="' + (h - pad.b) + '" stroke="#94a3b8"/>',
      '<text x="' + (w / 2) + '" y="' + (h - 8) + '" text-anchor="middle" font-size="12" fill="#334155">Flow (gpm)</text>',
      '<text x="16" y="' + (h / 2) + '" font-size="12" fill="#334155" transform="rotate(-90 16 ' + (h / 2) + ')">Pressure (psi)</text>',
      '<path d="' + d + '" fill="none" stroke="#1e40af" stroke-width="3"/>',
    ];
    pts.forEach(function (pt) {
      body.push('<circle cx="' + X(pt.x).toFixed(1) + '" cy="' + Y(pt.y).toFixed(1) + '" r="5" fill="#1e40af"/>');
    });
    labels.forEach(function (lb) {
      body.push('<text x="' + (X(lb[1].x) + 8).toFixed(1) + '" y="' + (Y(lb[1].y) - 8).toFixed(1) + '" font-size="11" fill="#1e3a8a">' + esc(lb[0]) + " " + round0(lb[1].x) + " gpm @ " + round1(lb[1].y) + " psi</text>");
    });
    if (demandPt) {
      body.push('<circle cx="' + X(demandPt.x).toFixed(1) + '" cy="' + Y(demandPt.y).toFixed(1) + '" r="7" fill="#dc2626"/>');
      body.push('<text x="' + (X(demandPt.x) + 10).toFixed(1) + '" y="' + (Y(demandPt.y) + 16).toFixed(1) + '" font-size="11" fill="#991b1b">Demand ' + round0(demandPt.x) + " gpm @ " + round1(demandPt.y) + " psi</text>");
    } else {
      body.push('<text x="' + pad.l + '" y="' + (pad.t + 18) + '" font-size="12" class="screen-only" fill="#b45309">Discharge demand is missing, so the demand point is not plotted.</text>');
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" class="chart" role="img" aria-label="Pump curve versus discharge demand" font-family="Arial, Helvetica, sans-serif">' + body.join("") + "</svg>";
  }

  function field(label, value, state) {
    var missing = state === "missing" || state === "not-run";
    var cls = missing ? "flag" : (state === "optional" ? "optional" : "ok");
    var mark = state === "missing" ? "Missing" : state === "not-run" ? "Not yet run" : state === "optional" ? "Not entered" : "Entered";
    return (
      "<tr class=\"" + cls + (state === "ok" ? "" : " screen-only") + "\"><td>" + esc(label) + "</td><td>" + (value === "" || value == null ? "—" : esc(value)) +
      "</td><td>" + mark + "</td></tr>"
    );
  }

  function blank(v) { return v == null || String(v).trim() === ""; }

  function missingFields(snap) {
    snap = snap || {};
    var rows = [];
    function add(label, value, required) {
      var empty = blank(value);
      rows.push({ label: label, value: empty ? "" : String(value), state: empty ? (required ? "missing" : "optional") : "ok" });
    }
    add("Project name", snap.projectName, true);
    add("Required flow at pump (gpm)", snap.systemFlow, true);
    add("System demand pressure / required at pump (psi)", snap.systemPressure, true);
    add("Duration (min)", snap.systemDuration, true);
    add("Rated pump flow (gpm)", snap.ratedGPM, true);
    add("Rated pump pressure (psi)", snap.ratedPSI, true);
    add("Churn pressure (psi)", snap.churnPSI, false);
    add("NFPA 20 edition", edLabel(snap), false);
    add("Driver", snap.driverType, true);
    if (snap.driverType === "diesel") {
      add("Diesel runtime (h)", snap.dieselRuntime, false);
      add("Fuel consumption rate (gph)", snap.fuelRateGph, false);
    } else {
      add("Voltage", snap.voltage, true);
      add("Locked-rotor amps", snap.lockedRotorA, false);
      add("Other full-load amps", snap.otherFlaA, false);
    }
    var direct = snap.suctionMode === "direct";
    add("Suction basis", snap.suctionMode, true);
    if (direct) {
      add("Direct suction, minimum (psi)", snap.suctionMin, true);
      add("Direct suction, maximum (psi)", snap.suctionMax, false);
    } else {
      add("Hydrant static (psi)", snap.hydrantStatic, true);
      add("Hydrant test flow (gpm)", snap.hydrantFlow, true);
      add("Hydrant residual at test flow (psi)", snap.hydrantResidual, true);
      add("Backflow loss (psi)", snap.lossBackflow, false);
      add("Suction pipe loss (psi)", snap.lossPipe, false);
      add("Elevation loss (psi)", snap.lossElev, false);
    }
    add("Max static suction (psi)", snap.maxStaticSuction, false);
    add("Demand 2", snap.demand2, false);
    add("Demand 3", snap.demand3, false);
    add("Demand 4", snap.demand4, false);
    var dis = dischargeDemand(snap);
    rows.push({
      label: "Pump discharge demand (sprinkler capture or user entry)",
      value: dis.psi > 0 ? round1(dis.psi) + " psi — " + dis.source : "",
      state: dis.psi > 0 ? "ok" : "missing",
    });
    rows.push({
      label: "Driver horsepower estimate",
      value: snap.driverHp || "",
      state: snap.driverHp && snap.driverHp !== "—" ? "ok" : "not-run",
    });
    rows.push({
      label: "Pump room plan",
      value: snap.roomPlanHtml ? "Drawn" : "",
      state: snap.roomPlanHtml ? "ok" : "not-run",
    });
    rows.push({
      label: "Sprinkler demand capture",
      value: snap.sprinkler && num(snap.sprinkler.flowGpm) > 0 ? round0(num(snap.sprinkler.flowGpm)) + " gpm" : "",
      state: snap.sprinkler && num(snap.sprinkler.flowGpm) > 0 ? "ok" : "not-run",
    });
    rows.push({
      label: "Fire flow capture",
      value: snap.fireflow && num(snap.fireflow.flowGpm) > 0 ? round0(num(snap.fireflow.flowGpm)) + " gpm @ 20 psi residual" : "",
      state: snap.fireflow && num(snap.fireflow.flowGpm) > 0 ? "ok" : "not-run",
    });
    return rows;
  }

  /** With only one demand saved, name that demand so the report does not read as a comparison of two. */
  function onlyDemand(g) {
    var spr = g.sprinklerGpm != null, ff = g.fireFlowGpm != null;
    return spr === ff ? "" : spr ? "Sprinkler demand" : "Fire flow";
  }

  function demandRow(name, present, flow, pressureLabel, duration, source) {
    if (!present) {
      return "<tr class=\"flag screen-only\"><td>" + esc(name) + "</td><td colspan=\"4\">Not yet run; no saved capture. Source: " + esc(source) + "</td></tr>";
    }
    return (
      "<tr><td>" + esc(name) + "</td><td>" + esc(flow) + "</td><td>" + esc(pressureLabel) + "</td><td>" + esc(duration) +
      "</td><td>" + esc(source) + "</td></tr>"
    );
  }

  var CSS = [
    "body{margin:0;color:#0f172a;font:14px/1.45 system-ui,Segoe UI,sans-serif;background:#fff}",
    "main{max-width:900px;margin:0 auto;padding:1rem 1.1rem 2rem}",
    "h1{font-size:1.45rem;margin:0.2rem 0;color:#1e3a8a}",
    "h2{font-size:1.05rem;margin:1.1rem 0 0.35rem;color:#1e3a8a;border-bottom:2px solid #1e3a8a;padding-bottom:0.15rem;break-after:avoid}",
    ".meta{color:#475569;font-size:0.85rem}",
    "table{width:100%;border-collapse:collapse;margin:0.35rem 0 0.6rem}",
    "th,td{border:1px solid #e2e8f0;padding:0.35rem 0.45rem;text-align:left;vertical-align:top}",
    "th{background:#eff6ff}",
    ".flag td{background:#fff7ed}",
    ".optional td{background:#f8fafc;color:#475569}",
    ".card{border:1px solid #cbd5e1;border-top:4px solid #1e3a8a;padding:0.7rem 0.8rem;margin:0.6rem 0}",
    ".chart,svg.chart{width:100%;height:auto;display:block}",
    ".room svg{max-width:100%;height:auto}",
    ".banner{border:2px solid #b45309;background:#fff7ed;padding:0.7rem 0.8rem;margin:0.6rem 0}",
    ".banner strong{color:#9a3412}",
    "ul{margin:0.3rem 0 0.6rem;padding-left:1.15rem}",
    "@page{size:letter;margin:0.55in}",
    "@media print{body{background:#fff} .no-print,.screen-only{display:none!important} svg,table,.card,.chart{overflow:visible} svg{max-width:100%;height:auto}}",
  ].join("");

  function buildHtml(snap) {
    snap = snap || {};
    var gov = governing(snap);
    var rows = missingFields(snap);
    var bad = rows.filter(function (r) { return r.state === "missing" || r.state === "not-run"; });
    var points = testPoints(snap, gov);
    var logo = snap.logoHtml || "";
    var when = snap.printedAt || "";
    var driverLine = snap.driverType === "diesel"
      ? "Diesel engine estimate " + (snap.driverHp || "—") + (snap.fuelTank ? " · fuel tank " + snap.fuelTank : "")
      : "Electric motor estimate " + (snap.driverHp || "—") + (snap.fla ? " · FLA " + snap.fla : "") + (snap.breaker ? " · breaker " + snap.breaker : "");
    var audit = rows.map(function (r) { return field(r.label, r.value, r.state); }).join("");
    var pointRows = points.length
      ? points.map(function (p) {
        return "<tr><td>" + esc(p.name) + "</td><td>" + esc(String(p.flow)) + "</td><td>" + esc(String(p.psi)) + "</td><td>" + esc(p.note) + "</td></tr>";
      }).join("")
      : "<tr class=\"flag screen-only\"><td colspan=\"4\">Not yet run. Enter a rated flow and pressure.</td></tr>";
    var sprSrc = "Sprinkler System Estimator capture (fireToolshed.sprinklerHandoff.v1)";
    var ffSrc = "Fire Flow Calculator capture (fireToolshed.fireFlowHandoff.v1). 20 psi is the hydrant residual, not pump discharge pressure.";
    var demandTable =
      "<table><thead><tr><th>Demand</th><th>Flow</th><th>Pressure</th><th>Duration</th><th>Source</th></tr></thead><tbody>" +
      demandRow("Sprinkler", gov.sprinklerGpm != null, gov.sprinklerGpm != null ? gov.sprinklerGpm + " gpm" : "", gov.sprinklerPsi != null ? gov.sprinklerPsi + " psi discharge" : "—", gov.sprinklerMin != null ? gov.sprinklerMin + " min" : "—", sprSrc) +
      demandRow("Fire flow", gov.fireFlowGpm != null, gov.fireFlowGpm != null ? gov.fireFlowGpm + " gpm" : "", gov.fireFlowResidualPsi != null ? gov.fireFlowResidualPsi + " psi hydrant residual" : "—", gov.fireFlowMin != null ? gov.fireFlowMin + " min" : "—", ffSrc) +
      "<tr><td><strong>" + (onlyDemand(gov) || "Governing demand") + "</strong></td><td><strong>" +
      (gov.flowGpm != null ? gov.flowGpm + " gpm" : "—") + "</strong></td><td><strong>" +
      (gov.dischargePsi != null ? round1(gov.dischargePsi) + " psi discharge" : "<span class=\"screen-only\">Discharge not entered</span>") +
      "</strong></td><td>" + (gov.gallons != null ? gov.gallons.toLocaleString() + " gal (" + esc(gov.volumeSource) + ")" : "—") +
      "</td><td>" + [
        onlyDemand(gov) ? "" : "Greater of the two demands, not the sum" + (gov.sumGpm != null ? ". The sum would be " + gov.sumGpm + " gpm and is not used." : "."),
        gov.dischargeSource ? "Discharge: " + esc(gov.dischargeSource) + "." : "",
      ].filter(Boolean).join(" ") +
      "</td></tr></tbody></table>";
    var notes = (gov.dischargeNotes || []).map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("");
    var room = snap.roomPlanHtml
      ? "<div class=\"room\">" + snap.roomPlanHtml + "</div>"
      : "<p class=\"banner screen-only\"><strong>Not yet run.</strong> The pump room plan has not been drawn. Open the Pump Room Size tab after a rating is entered, then print again.</p>";
    var code = snap.codeNotesHtml
      ? snap.codeNotesHtml
      : "<ul><li>Performance points follow " + edLabel(snap) + " §6.2: rated duty, churn not over 140% of rated pressure, and 150% flow at not less than 65% of rated pressure.</li><li>UFC 3-600-01 applies when UFC mode is on.</li><li>Diesel fuel storage, when used, follows " + edLabel(snap) + " §11.4.1.3.</li></ul>";

    return (
      "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Fire Pump Sizer report</title><style>" + CSS + "</style></head><body><main>" +
      logo +
      "<h1>Fire Pump Sizer: preliminary report</h1>" +
      "<p class=\"meta\">Fire Toolshed · Fire Pump Sizer v" + esc(VERSION) + (when ? " · " + esc(when) : "") +
      " · Code basis: " + edLabel(snap) + " §6.2" + (snap.ufcMode ? " and UFC 3-600-01" : "") + ". Not a sealed design.</p>" +
      "<section class=\"card\"><h2>Project</h2><p><strong>Project</strong> " + esc(snap.projectName || "—") +
      "<br><strong>UFC mode</strong> " + (snap.ufcMode ? "On" : "Off") +
      "<br><strong>Driver</strong> " + esc(snap.driverType || "—") +
      "<br><strong>Printed</strong> " + esc(when || "—") + "</p></section>" +
      "<section class=\"banner screen-only\" id=\"printAudit\"><strong>Input check before print (screen only, does not print).</strong> " +
      bad.length + " item" + (bad.length === 1 ? "" : "s") + " missing or not yet run. Blank optional fields are marked “Not entered.”" +
      (bad.length ? "<ul>" + bad.map(function (r) { return "<li>" + esc(r.label) + "</li>"; }).join("") + "</ul>" : "<p>Required inputs are filled.</p>") +
      "</section>" +
      "<h2>Inputs</h2><table><thead><tr><th>Field</th><th>Value</th><th>Check</th></tr></thead><tbody>" + audit + "</tbody></table>" +
      "<h2>Demand captures</h2>" + demandTable + "<ul>" + notes + "</ul>" +
      "<h2>Selected pump rating</h2><p>" +
      (num(snap.ratedGPM) > 0 && num(snap.ratedPSI) > 0
        ? "<strong>" + round0(num(snap.ratedGPM)) + " gpm @ " + round1(num(snap.ratedPSI)) + " psi</strong>"
        : "<strong class=\"screen-only\">Not entered.</strong>") +
      " Duty flow in the form: " + (num(snap.systemFlow) > 0 ? round0(num(snap.systemFlow)) + " gpm" : "—") +
      (gov.dischargePsi != null ? ". Discharge demand on this report: " + round1(gov.dischargePsi) + " psi (" + esc(gov.dischargeSource) + ")" : "") +
      ".</p>" +
      "<h2" + (points.length ? "" : " class=\"screen-only\"") + ">NFPA 20 test points</h2><table" + (points.length ? "" : " class=\"screen-only\"") + "><thead><tr><th>Point</th><th>Flow (gpm)</th><th>Pressure (psi)</th><th>Note</th></tr></thead><tbody>" +
      pointRows + "</tbody></table>" +
      "<h2" + (points.length ? "" : " class=\"screen-only\"") + ">Pump curve</h2>" + curveSvg(snap, gov) +
      "<h2>Driver horsepower estimate</h2><p>" + esc(driverLine) + "</p>" +
      (snap.driverDetail ? "<p>" + esc(snap.driverDetail) + "</p>" : "") +
      "<h2" + (snap.roomPlanHtml ? "" : " class=\"screen-only\"") + ">Pump room plan</h2>" + room +
      "<h2>Code notes</h2>" + code +
      "<p class=\"meta\">Preliminary only. Confirm the manufacturer curve, the certified test, and the authority having jurisdiction. Report logo follows the shared Toolshed choice (AI&amp;P + Benham, Benham, Haskell, upload, and the other shared options).</p>" +
      "</main></body></html>"
    );
  }

  function collect() {
    var storage = window.localStorage;
    var spr = readJson(storage, "fireToolshed.sprinklerHandoff.v1");
    var ff = readJson(storage, "fireToolshed.fireFlowHandoff.v1");
    var driver = "electric";
    var picked = document.querySelector('input[name="driverType"]:checked');
    if (picked) driver = picked.value;
    var room = document.getElementById("roomSizingContent");
    var notes = document.getElementById("codeNotesContent");
    var logo = "";
    if (window.FireToolshedLogo && typeof window.FireToolshedLogo.reportHeaderHtml === "function") {
      logo = window.FireToolshedLogo.reportHeaderHtml({ maxHeight: 56 });
    }
    function pair(n, q, p) {
      if (blank(q) && blank(p) && blank(n)) return "";
      return [n, q, p].filter(function (x) { return !blank(x); }).join(" / ");
    }
    return {
      projectName: val("projectName"),
      ufcMode: !!(document.getElementById("ufcToggle") && document.getElementById("ufcToggle").checked),
      systemFlow: val("systemFlow"),
      systemPressure: val("systemPressure"),
      systemDuration: val("systemDuration"),
      hydrantStatic: val("hydrantStatic"),
      hydrantFlow: val("hydrantFlow"),
      hydrantResidual: val("hydrantResidual"),
      suctionMode: val("suctionMode") || "curve",
      suctionMin: val("suctionMin"),
      suctionMax: val("suctionMax"),
      lossBackflow: val("lossBackflow"),
      lossPipe: val("lossPipe"),
      lossElev: val("lossElev"),
      maxStaticSuction: val("maxStaticSuction"),
      ratedGPM: val("ratedGPM"),
      ratedPSI: val("ratedPSI"),
      churnPSI: val("churnPSIIn"),
      driverType: driver,
      voltage: val("voltage"),
      dieselRuntime: val("dieselRuntime"),
      lockedRotorA: val("lockedRotorA"),
      otherFlaA: val("otherFlaA"),
      fuelRateGph: val("fuelRateGph"),
      nfpa20Edition: val("nfpa20Edition"),
      demand2: pair(val("dpName2"), val("dpFlow2"), val("dpPress2")),
      demand3: pair(val("dpName3"), val("dpFlow3"), val("dpPress3")),
      demand4: pair(val("dpName4"), val("dpFlow4"), val("dpPress4")),
      driverHp: driver === "diesel" ? textOf("dieselHP") : textOf("motorHP"),
      fla: textOf("fla"),
      breaker: textOf("breaker"),
      fuelTank: textOf("fuelTank"),
      driverDetail: textOf("flaBasis") || textOf("dieselNote"),
      roomPlanHtml: room ? room.innerHTML : "",
      codeNotesHtml: notes ? notes.innerHTML : "",
      sprinkler: spr && num(spr.flowGpm) > 0 ? spr : null,
      fireflow: ff && num(ff.flowGpm) > 0 ? ff : null,
      logoHtml: logo,
      printedAt: new Date().toLocaleString(),
    };
  }

  function openPrint() {
    if (window.FirePumpSizer && typeof window.FirePumpSizer.calculateAll === "function") {
      window.FirePumpSizer.calculateAll();
    }
    var snap = collect();
    var html = buildHtml(snap);
    var w = window.open("", "fire-pump-report");
    if (!w) {
      var blob = new Blob([html], { type: "text/html;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "fire-pump-report.html";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
      return { blocked: true, missing: missingFields(snap).filter(function (r) { return r.state !== "ok"; }) };
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(function () { w.print(); }, 300);
    return { blocked: false, missing: missingFields(snap).filter(function (r) { return r.state !== "ok"; }) };
  }

  function bind() {
    function go(ev) {
      if (ev) ev.preventDefault();
      openPrint();
    }
    var a = document.getElementById("btnPrintReport");
    var b = document.getElementById("btnPrintReportFooter");
    if (a) a.addEventListener("click", go);
    if (b) b.addEventListener("click", go);
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
    else bind();
  }

  return {
    version: VERSION,
    dischargeDemand: dischargeDemand,
    governing: governing,
    testPoints: testPoints,
    curveSvg: curveSvg,
    missingFields: missingFields,
    buildHtml: buildHtml,
    collect: collect,
    openPrint: openPrint,
  };
});
