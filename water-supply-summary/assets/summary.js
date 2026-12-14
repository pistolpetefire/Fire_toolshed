/**
 * Complete Water Supply Summary (v1.0.0).
 * Reads each water-path app's saved browser state and captures. Does not recalculate
 * the Fire Pump Sizer import. Pump discharge pressure is the sprinkler capture or the
 * pump form's System Demand Pressure, never the hydrant residual.
 *
 * Browser: window.WaterSupplySummary. Node: module.exports.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.WaterSupplySummary = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  var VERSION = "1.0.0";

  var KEYS = {
    project: "fireToolshed.project.v1",
    pathMode: "fireToolshed.pathMode.v1",
    flowHandoff: "fireToolshed.flowTestHandoff.v1",
    flowState: "flow-test-report:v1",
    fireflow: "fireToolshed.fireFlowHandoff.v1",
    sprinklerHandoff: "fireToolshed.sprinklerHandoff.v1",
    sprinklerState: "sprinklerSystemEstimator.v1",
    loop: "hydrantLoopSizer.v1",
    pumpState: "firePumpSizer.v1",
    pumpHandoff: "fireToolshed.pumpHandoff.v1",
    tankState: "fireTankSizer.v1",
    tankHandoff: "fireToolshed.tankHandoff.v1",
    supplyBasis: "fireToolshed.supplyBasis.v1",
    serviceLine: "fireToolshed.serviceLineHandoff.v1",
  };

  var BASIS = {
    fl: "Florida (FFPC / NFPA 1, NFPA 24)",
    ifc: "IBC / IFC Appendix B and C",
    dod: "DoD (UFC 3-600-01, UFC 3-230-01)",
  };
  var EDITION = {
    fl: { "8": "8th Edition (NFPA 1-2021)", "9": "9th Edition (NFPA 1-2024)" },
    ifc: { "2021": "IFC 2021", "2024": "IFC 2024" },
    dod: { c6: "UFC 3-600-01 Change 6 / UFC 3-230-01 Change 3" },
  };

  function num(v) {
    var n = parseFloat(v);
    return Number.isFinite(n) ? n : NaN;
  }
  function round0(n) { return Math.round(n); }
  function round1(n) { return Math.round(n * 10) / 10; }
  function near(a, b) { return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 0.051; }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function readJson(storage, key) {
    if (!storage || !storage.getItem) return null;
    try {
      var raw = storage.getItem(key);
      if (!raw) return null;
      var d = JSON.parse(raw);
      return d && typeof d === "object" ? d : null;
    } catch (_) {
      return null;
    }
  }

  function nfpa1Cite(edition) {
    var e = String(edition || "");
    if (e.indexOf("2024") !== -1) return "NFPA 1-2024 §18.4.4";
    if (e.indexOf("2021") !== -1) return "NFPA 1-2021 §18.4.5.3 and §18.4.5.4";
    return "NFPA 1 Chapter 18";
  }

  function fireFlowBasis(ff) {
    if (!ff) return { label: "Not yet run", edition: "" };
    var code = String(ff.codeBasis || "");
    var edition = ff.edition ? String(ff.edition) : "";
    if (code === "nfpa1" || code === "nfpa") return { label: nfpa1Cite(edition), edition: edition || "—" };
    if (code === "ifc") return { label: "IFC Appendix B" + (edition ? " (" + edition + ")" : ""), edition: edition || "—" };
    if (code === "ufc") return { label: "UFC 3-600-01" + (edition ? " (" + edition + ")" : ""), edition: edition || "—" };
    return { label: code ? code : "Fire flow capture (code basis not saved)", edition: edition || "—" };
  }

  function sprinklerBasis(state, handoff) {
    var fw = (state && state.framework) || (handoff && handoff.framework) || "";
    if (fw === "ufc") return "UFC 3-600-01";
    if (fw === "fm") return "FM Global Data Sheets (confirm the data sheet used)";
    if (fw === "afsundown") return "Air Force sustainable design criteria (confirm the edition)";
    if (state && state.mode === "storage") return "NFPA 13 storage comparison in the Sprinkler System Estimator";
    if (handoff && handoff.source === "third-party-calc") return (handoff.frameworkLabel || "Third-party hydraulic calc") + " (design basis per the calc)";
    if (fw === "nfpa13" || handoff) return "NFPA 13";
    return "Not yet run";
  }

  function dischargeDemand(pump, sprinkler, fireflow) {
    var user = pump ? num(pump.systemPressure) : NaN;
    var spr = sprinkler ? num(sprinkler.pressurePsi) : NaN;
    var ffRes = fireflow ? (Number.isFinite(num(fireflow.residualPsi)) ? num(fireflow.residualPsi) : 20) : NaN;
    var notes = [];
    var psi = null;
    var source = "";
    if (spr > 0) {
      psi = spr;
      source = sprinkler.source === "third-party-calc" ? (sprinkler.frameworkLabel || "Third-party hydraulic calc") + " via Sprinkler Calc Import" : "Sprinkler System Estimator capture";
      if (Number.isFinite(user) && user > 0 && !near(user, spr)) {
        if (Number.isFinite(ffRes) && near(user, ffRes)) {
          notes.push("The pump form pressure matches the fire-flow hydrant residual and is not used as discharge.");
        } else {
          psi = user;
          source = "User entry on Fire Pump Sizer (System Demand Pressure)";
        }
      }
    } else if (Number.isFinite(user) && user > 0) {
      if (Number.isFinite(ffRes) && near(user, ffRes)) {
        notes.push("The pump form pressure matches the fire-flow hydrant residual (" + round1(ffRes) + " psi) and is not shown as discharge.");
      } else {
        psi = user;
        source = pump && pump.systemFlow ? "User entry or imported hydraulic calc on Fire Pump Sizer" : "User entry on Fire Pump Sizer";
      }
    } else {
      notes.push("Pump discharge pressure has not been entered.");
    }
    return { psi: Number.isFinite(psi) ? round1(psi) : null, source: source, notes: notes };
  }

  function governing(sprinkler, fireflow, discharge) {
    var sprQ = sprinkler ? num(sprinkler.flowGpm) : NaN;
    var sprT = sprinkler ? num(sprinkler.durationMin) : NaN;
    var ffQ = fireflow ? num(fireflow.flowGpm) : NaN;
    var ffT = fireflow ? num(fireflow.durationMin) : NaN;
    var sprGal = sprQ > 0 && sprT > 0 ? sprQ * sprT : NaN;
    var ffGal = ffQ > 0 && ffT > 0 ? ffQ * ffT : NaN;
    var flow = null;
    var flowSource = "";
    if (sprQ > 0 && ffQ > 0) {
      flow = round0(Math.max(sprQ, ffQ));
      flowSource = sprQ >= ffQ ? "sprinkler demand" : "fire flow";
    } else if (sprQ > 0) {
      flow = round0(sprQ);
      flowSource = "sprinkler demand";
    } else if (ffQ > 0) {
      flow = round0(ffQ);
      flowSource = "fire flow";
    }
    var gallons = null;
    var volumeSource = "";
    if (Number.isFinite(sprGal) && Number.isFinite(ffGal)) {
      gallons = round0(Math.max(sprGal, ffGal));
      volumeSource = sprGal >= ffGal ? "sprinkler demand" : "fire flow";
    } else if (Number.isFinite(sprGal)) {
      gallons = round0(sprGal);
      volumeSource = "sprinkler demand";
    } else if (Number.isFinite(ffGal)) {
      gallons = round0(ffGal);
      volumeSource = "fire flow";
    }
    return {
      flowGpm: flow,
      flowSource: flowSource,
      gallons: gallons,
      volumeSource: volumeSource,
      sumGpm: sprQ > 0 && ffQ > 0 ? round0(sprQ + ffQ) : null,
      sumGal: Number.isFinite(sprGal) && Number.isFinite(ffGal) ? round0(sprGal + ffGal) : null,
      dischargePsi: discharge.psi,
      dischargeSource: discharge.source,
      sprinklerGpm: sprQ > 0 ? round0(sprQ) : null,
      fireFlowGpm: ffQ > 0 ? round0(ffQ) : null,
    };
  }

  function sprPressure(sprinkler) {
    var p = sprinkler ? num(sprinkler.pressurePsi) : NaN;
    return p > 0 ? round1(p) : null;
  }

  function tankMath(state) {
    if (!state) return null;
    var flow = Math.max(0, num(state.flowGpm) || 0);
    var dur = Math.max(0, num(state.durationMin) || 0);
    var base = num(state.governingVolumeGal) > 0 ? num(state.governingVolumeGal) : flow * dur;
    var safety = state.safetyPctOverride != null && state.safetyPctOverride !== ""
      ? Math.max(0, num(state.safetyPctOverride) || 0)
      : (state.framework === "ufc" ? 10 : state.framework === "fm" ? 15 : 5);
    var unusable = Math.max(0, num(state.unusablePct) || 0);
    var withSafety = base * (1 + safety / 100);
    var shell = unusable >= 100 ? null : withSafety / (1 - unusable / 100);
    return {
      flowGpm: round0(flow),
      durationMin: round0(dur),
      baseGal: round0(base),
      safetyPct: safety,
      unusablePct: unusable,
      requiredShellGal: shell == null ? null : round0(shell),
      framework: state.framework || "nfpa",
    };
  }

  function padOn(tank, state) {
    var beyond = Math.max(0, num(state.padBeyondFt));
    if (!Number.isFinite(beyond)) beyond = 2;
    var thick = Math.max(0, num(state.padThicknessIn));
    if (!Number.isFinite(thick)) thick = 12;
    var dia = (tank.diaFt || 0) + 2 * beyond;
    var sf = Math.PI * Math.pow(dia / 2, 2);
    tank.pad = { padDiaFt: round1(dia), beyondFt: beyond, thicknessIn: thick, padCuYd: round1((sf * (thick / 12)) / 27) };
    return tank;
  }

  function tankSelection(state, handoff, TankOptions) {
    if (handoff && handoff.tank) {
      return {
        source: "Fire Tank Sizer handoff",
        diaFt: handoff.tank.diaFt,
        htFt: handoff.tank.htFt,
        gal: handoff.tank.gal,
        style: handoff.tank.style,
        pad: handoff.pad || null,
        id: handoff.tank.id,
        count: Math.max(1, Math.round(num(handoff.numTanks)) || 1),
      };
    }
    if (!state) return null;
    var one = tankSelectionOne(state, TankOptions);
    if (one) one.count = Math.max(1, Math.round(num(state.numTanks)) || 1);
    return one;
  }

  function tankSelectionOne(state, TankOptions) {
    if (state.useCustom && num(state.customDiaFt) > 0 && num(state.customHtFt) > 0 && TankOptions) {
      return padOn({
        source: "Custom dimensions on Fire Tank Sizer",
        diaFt: num(state.customDiaFt),
        htFt: num(state.customHtFt),
        gal: Math.round(TankOptions.cylGallons(num(state.customDiaFt), num(state.customHtFt))),
        style: "custom",
        id: "custom",
      }, state);
    }
    if (state.useField && num(state.fieldDiaFt) > 0 && num(state.fieldHtFt) > 0 && TankOptions) {
      return padOn({
        source: "Field-erected screening selection on Fire Tank Sizer",
        diaFt: num(state.fieldDiaFt),
        htFt: num(state.fieldHtFt),
        gal: Math.round(TankOptions.cylGallons(num(state.fieldDiaFt), num(state.fieldHtFt))),
        style: "AWWA D100 field-erected screening",
        id: "field",
      }, state);
    }
    if (state.selectedId && TankOptions && TankOptions.buildPrefabCatalog) {
      var hit = TankOptions.buildPrefabCatalog().filter(function (t) { return t.id === state.selectedId; })[0];
      if (hit) return padOn({ source: "Prefab selection saved on Fire Tank Sizer", diaFt: hit.diaFt, htFt: hit.htFt, gal: hit.computedGal, style: hit.style, id: hit.id }, state);
    }
    if (state.selectedId) return { source: "Selection id saved without dimensions", id: state.selectedId, diaFt: null, htFt: null, gal: null, style: "", pad: null };
    return null;
  }

  function loopReport(saved, engine) {
    if (!saved) return { ran: false, errors: ["Hydrant Loop Sizer has no saved project."], velocities: [], diagram: "" };
    var basis = BASIS[saved.basis] || (saved.source === "pump" ? "NFPA 24" : "Saved loop project");
    var edition = "";
    if (saved.basis && EDITION[saved.basis]) edition = EDITION[saved.basis][saved.edition] || String(saved.edition || "");
    if (saved.source === "pump") edition = "NFPA 24 (" + (saved.nfpa24 || "2022") + ") · NFPA 20 §6.2";
    var out = {
      ran: false,
      basis: basis,
      edition: edition || "—",
      source: saved.source || "test",
      supplySize: saved.supplySize,
      loopSize: saved.loopSize,
      errors: [],
      diagram: "",
      velocities: [],
      resultSize: null,
    };
    if (!engine) {
      out.errors.push("Loop engine was not loaded, so velocities were not recalculated from the saved inputs.");
      return out;
    }
    var res = null;
    try {
      res = saved.source === "pump" ? engine.evaluatePump(saved) : engine.evaluate(saved);
    } catch (err) {
      out.errors.push(err && err.message ? err.message : "Loop engine failed.");
      return out;
    }
    if (!res || res.ok === false) {
      out.errors = (res && res.errors && res.errors.length) ? res.errors.slice() : ["Loop inputs are incomplete, so the sizer has not produced a result."];
      return out;
    }
    out.ran = true;
    out.pass = !!res.pass;
    if (saved.source === "pump" && res.supplyMain) {
      out.supplySize = res.supplyMain.nom;
      out.loopSize = res.loopPipe && res.loopPipe.nom;
      out.velocities.push("Supply main " + round1(res.supplyMain.vel) + " fps at " + round0(res.supplyMain.flow) + " gpm in " + res.supplyMain.nom + " in.");
      if (res.normal) out.velocities.push("Loop " + round1(res.normal.loopVel) + " fps in normal operation.");
      (res.normal && res.normal.risers || []).forEach(function (r, i) {
        out.velocities.push("Lead-in R" + (i + 1) + " " + r.size + " in. at " + round1(r.vel) + " fps.");
      });
      if (engine.pumpDiagramSvg) out.diagram = engine.pumpDiagramSvg(res, engine.unitSet ? engine.unitSet("us") : undefined);
    } else if (res.sizes) {
      var smallest = null;
      res.sizes.forEach(function (s) { if (smallest == null && s.pass) smallest = s; });
      out.resultSize = smallest ? smallest.nom : null;
      if (smallest) {
        out.loopSize = smallest.nom;
        out.velocities.push("Smallest passing main " + smallest.nom + " in., intact velocity " + round1(smallest.intact.maxVel) + " fps.");
        (res.arms || []).forEach(function (a, i) {
          out.velocities.push("Hydrant arm " + (i + 1) + " " + a.size + " in. at " + round1(a.vel) + " fps.");
        });
      } else {
        out.errors.push("No listed main size passes the saved demand.");
      }
      if (engine.diagramSvg) out.diagram = engine.diagramSvg(res, engine.unitSet ? engine.unitSet("us") : undefined);
    }
    return out;
  }

  function curveSvg(pump, demandFlow, demandPsi) {
    var q = pump ? num(pump.ratedGPM) : NaN;
    var p = pump ? num(pump.ratedPSI) : NaN;
    var w = 720;
    var h = 300;
    if (!(q > 0) || !(p > 0)) {
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" class="chart" role="img" aria-label="Pump curve missing"><rect width="100%" height="100%" fill="#fff" stroke="#cbd5e1"/><text x="20" y="40" font-size="15" font-weight="700" fill="#1e3a8a">Pump curve vs demand</text><text x="20" y="72" font-size="14" fill="#b45309">Fire Pump Sizer has no saved rating, so the curve is not drawn.</text></svg>';
    }
    var churn = num(pump.churnPSIIn);
    if (!(churn > 0)) churn = p * 1.4;
    var pts = [{ x: 0, y: churn }, { x: q, y: p }, { x: q * 1.5, y: p * 0.65 }];
    var dmd = demandPsi > 0 ? { x: demandFlow > 0 ? demandFlow : q, y: demandPsi } : null;
    var maxX = Math.max(q * 1.7, dmd ? dmd.x * 1.15 : 0, 100);
    var maxY = Math.max(churn * 1.15, dmd ? dmd.y * 1.2 : 0, 50);
    var pad = { l: 54, r: 16, t: 28, b: 40 };
    function X(v) { return pad.l + (v / maxX) * (w - pad.l - pad.r); }
    function Y(v) { return pad.t + (1 - v / maxY) * (h - pad.t - pad.b); }
    var d = pts.map(function (pt, i) { return (i ? "L" : "M") + X(pt.x).toFixed(1) + " " + Y(pt.y).toFixed(1); }).join(" ");
    var body = [
      '<rect width="100%" height="100%" fill="#fff"/>',
      '<text x="16" y="20" font-size="14" font-weight="700" fill="#1e3a8a">Pump curve vs discharge demand</text>',
      '<path d="' + d + '" fill="none" stroke="#1e40af" stroke-width="3"/>',
    ];
    pts.forEach(function (pt, i) {
      var name = ["Churn", "100%", "150%"][i];
      body.push('<circle cx="' + X(pt.x).toFixed(1) + '" cy="' + Y(pt.y).toFixed(1) + '" r="5" fill="#1e40af"/>');
      body.push('<text x="' + (X(pt.x) + 6).toFixed(1) + '" y="' + (Y(pt.y) - 6).toFixed(1) + '" font-size="11" fill="#1e3a8a">' + name + "</text>");
    });
    if (dmd) {
      body.push('<circle cx="' + X(dmd.x).toFixed(1) + '" cy="' + Y(dmd.y).toFixed(1) + '" r="7" fill="#dc2626"/>');
      body.push('<text x="' + (X(dmd.x) + 8).toFixed(1) + '" y="' + (Y(dmd.y) + 16).toFixed(1) + '" font-size="11" fill="#991b1b">Demand ' + round0(dmd.x) + " gpm @ " + round1(dmd.y) + " psi</text>");
    } else {
      body.push('<text x="70" y="48" font-size="12" fill="#b45309">Discharge demand is missing, so the demand point is not plotted.</text>');
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" class="chart" role="img" aria-label="Pump curve versus demand" font-family="Arial, Helvetica, sans-serif">' + body.join("") + "</svg>";
  }

  function barSvg(gov) {
    var rows = [
      { name: "Sprinkler", v: gov.sprinklerGpm || 0 },
      { name: "Fire flow", v: gov.fireFlowGpm || 0 },
      { name: "Governing (greater)", v: gov.flowGpm || 0 },
    ];
    var max = Math.max(gov.sumGpm || 0, gov.flowGpm || 0, 1);
    var w = 720;
    var h = 220;
    var body = ['<rect width="100%" height="100%" fill="#fff"/>', '<text x="16" y="22" font-size="14" font-weight="700" fill="#1e3a8a">Demand comparison: greater of, not the sum</text>'];
    rows.forEach(function (r, i) {
      var y = 48 + i * 48;
      var bw = Math.max(2, (r.v / max) * 400);
      body.push('<text x="16" y="' + (y + 16) + '" font-size="13" fill="#0f172a">' + esc(r.name) + "</text>");
      body.push('<rect x="210" y="' + y + '" width="' + bw.toFixed(1) + '" height="26" fill="' + (i === 2 ? "#1e3a8a" : "#60a5fa") + '"/>');
      body.push('<text x="' + (218 + bw).toFixed(1) + '" y="' + (y + 18) + '" font-size="13" fill="#0f172a">' + (r.v ? round0(r.v).toLocaleString() + " gpm" : "not saved") + "</text>");
    });
    var cap = gov.sumGpm != null
      ? "The sum would be " + gov.sumGpm.toLocaleString() + " gpm and is not the supply."
      : "One or both demands are not saved, so a sum is not shown.";
    body.push('<text x="16" y="200" font-size="12" fill="#475569">' + esc(cap) + "</text>");
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" class="chart' + (gov.sumGpm != null ? "" : " screen-only") + '" role="img" aria-label="Demand comparison bars" font-family="Arial, Helvetica, sans-serif">' + body.join("") + "</svg>";
  }

  function firstText() {
    for (var i = 0; i < arguments.length; i++) {
      var v = arguments[i];
      if (v != null && String(v).trim()) return String(v).trim();
    }
    return "";
  }

  function gaps() {
    return [
      "Fire Flow Calculator saves a capture only. The construction type, area, and table overrides on that form are not in storage unless they were captured.",
      "Sprinkler System Estimator saves the form. The calculated duty used by the rest of the chain is the capture. If Capture was not clicked, this summary can show the saved inputs but not that calculated duty.",
      "Service Line Sizer saves its sized result when a known demand is used, and the loop result comes from Hydrant Loop Sizer. Neither saves its full geometry. Main and lead-in sizes on this summary come from Hydrant Loop Sizer when that project is saved.",
      "Hydrant Loop Sizer site-map and photo attachments are not stored.",
      "The Fire Pump Sizer room plan is drawn in that app and prints on its own report. The plan geometry is not stored for this summary.",
      "A pump discharge pressure equal to the fire-flow hydrant residual is omitted. Enter the sprinkler or hydraulic discharge pressure on Fire Pump Sizer.",
    ];
  }

  function load(storage, extras) {
    extras = extras || {};
    var project = readJson(storage, KEYS.project) || {};
    var flowH = readJson(storage, KEYS.flowHandoff);
    var flowS = readJson(storage, KEYS.flowState);
    var ff = readJson(storage, KEYS.fireflow);
    var sprH = readJson(storage, KEYS.sprinklerHandoff);
    var sprS = readJson(storage, KEYS.sprinklerState);
    var loop = readJson(storage, KEYS.loop);
    var pumpS = readJson(storage, KEYS.pumpState);
    var pumpH = readJson(storage, KEYS.pumpHandoff);
    var tankS = readJson(storage, KEYS.tankState);
    var tankH = readJson(storage, KEYS.tankHandoff);
    var sprinkler = sprH && num(sprH.flowGpm) > 0 ? sprH : null;
    var fireflow = ff && num(ff.flowGpm) > 0 ? ff : null;
    var discharge = dischargeDemand(pumpS, sprinkler, fireflow);
    var gov = governing(sprinkler, fireflow, discharge);
    gov.sprinklerPsi = sprPressure(sprinkler);
    gov.fireFlowResidualPsi = fireflow ? (Number.isFinite(num(fireflow.residualPsi)) ? num(fireflow.residualPsi) : 20) : null;
    var engine = extras.engine || (typeof window !== "undefined" ? window.HLSEngine : null);
    var tanks = extras.tanks || (typeof window !== "undefined" ? window.TankOptions : null);
    var basisSaved = readJson(storage, KEYS.supplyBasis);
    var SCk = extras.supply || (typeof window !== "undefined" ? window.SupplyCheck : null) || tryRequireSupply();
    var svcH = readJson(storage, KEYS.serviceLine);
    var supply = supplyChecks(flowH, basisSaved, sprinkler, fireflow, pumpS, gov, discharge, SCk, svcH);
    return {
      supply: supply,
      serviceLine: svcH,
      version: VERSION,
      pathMode: (storage && storage.getItem && storage.getItem(KEYS.pathMode)) || "",
      cover: {
        project: firstText(project.projectName, pumpS && pumpS.projectName, tankS && tankS.projectName, sprS && sprS.projectName, loop && loop.projectName, flowH && flowH.projectName),
        site: firstText(project.facility, tankS && tankS.facility, sprS && sprS.facility, loop && loop.address, flowH && flowH.facility, flowS && flowS.address),
        preparer: firstText(tankS && tankS.preparedBy, loop && loop.preparedBy, sprS && sprS.preparedBy, flowH && flowH.engineer, flowS && flowS.engineer),
        date: firstText(tankS && tankS.date, loop && loop.reportDate, sprS && sprS.date, flowH && flowH.testDate),
      },
      flowHandoff: flowH,
      flowState: flowS,
      fireflow: fireflow,
      fireflowBasis: fireFlowBasis(fireflow),
      sprinkler: sprinkler,
      sprinklerState: sprS,
      sprinklerBasis: sprinklerBasis(sprS, sprinkler),
      loop: loop,
      loopReport: loopReport(loop, engine),
      pumpState: pumpS,
      pumpHandoff: pumpH,
      tankState: tankS,
      tankHandoff: tankH,
      tankMath: tankMath(tankS),
      tankPick: tankSelection(tankS, tankH, tanks),
      governing: gov,
      discharge: discharge,
      gaps: gaps(),
    };
  }

  function tryRequireSupply() {
    try { return typeof require === "function" ? require("../../shared/supply-check.js") : null; } catch (e) { return null; }
  }

  /** Net pump pressure at a flow from the three rated points (churn, rated, 150% at 65%). */
  function pumpNetAt(pump, q) {
    var rq = num(pump && pump.ratedGPM), rp = num(pump && pump.ratedPSI);
    if (!(rq > 0) || !(rp > 0)) return null;
    var churn = num(pump.churnPSIIn);
    if (!(churn > 0)) churn = rp * 1.4;
    if (q <= rq) return churn + (rp - churn) * (q / rq);
    if (q <= rq * 1.5) return rp + (rp * 0.65 - rp) * ((q - rq) / (rq * 0.5));
    return null;
  }

  /** Supply and pump checks. Pass/fail only when every input it needs is saved; otherwise UNRESOLVED with the reason. */
  function supplyChecks(flowH, basis, sprinkler, fireflow, pump, gov, discharge, SC, svc) {
    var out = { sprinkler: null, fireflow: null, pump: null, basis: basis || {} };
    if (!SC) return out;
    var test = flowH ? { staticPsi: num(flowH.staticPressure), residualPsi: num(flowH.residualPressure), flowGpm: num(flowH.flowAtResidual) } : null;
    out.testSource = "Flow Test Report";
    if ((!test || !SC.testOk(test)) && sprinkler && sprinkler.flowTest) {
      var ct = { staticPsi: num(sprinkler.flowTest.staticPsi), residualPsi: num(sprinkler.flowTest.residualPsi), flowGpm: num(sprinkler.flowTest.flowGpm) };
      if (SC.testOk(ct)) { test = ct; out.testSource = "flow test printed in the imported calc report (capture the Flow Test Report to replace it)"; }
    }
    if (!test || !SC.testOk(test)) {
      out.reason = "No valid hydrant flow test is saved.";
      return out;
    }
    var b = basis || {};
    var sa = sprinkler && sprinkler.supplyAssessment;
    if (sa && (b.marginPct === "" || b.marginPct == null) && sa.marginPct != null) b = Object.assign({}, b, { marginPct: sa.marginPct });
    function val(v) { var n = num(v); return v === "" || v == null ? null : n; }
    var sl = svc && num(svc.lossExElevationPsi) >= 0 && svc.lossExElevationPsi !== null && svc.lossExElevationPsi !== undefined ? svc : null;
    var loss = val(b.leadInLossPsi);
    var lossSource = loss != null ? "entered on Sprinkler Calc Import" : null;
    if (loss == null && sl) { loss = num(sl.lossExElevationPsi); lossSource = "Service Line Sizer (lead-in and riser friction, backflow and valve loss; elevation is not repeated)"; }
    out.leadInLossSource = lossSource;
    var common = { test: test, testElevFt: val(b.testElevFt), riserElevFt: val(b.riserElevFt), marginPct: val(b.marginPct), leadInLossPsi: loss };
    if (sprinkler && num(sprinkler.flowGpm) > 0 && num(sprinkler.pressurePsi) > 0) {
      out.sprinkler = SC.check(Object.assign({}, common, { demandGpm: num(sprinkler.flowGpm), demandPsi: num(sprinkler.pressurePsi) }));
    }
    if (fireflow && num(fireflow.flowGpm) > 0) {
      var res = Number.isFinite(num(fireflow.residualPsi)) ? num(fireflow.residualPsi) : 20;
      out.fireflow = SC.check({ test: test, demandGpm: num(fireflow.flowGpm), demandPsi: res, marginPct: val(b.marginPct) });
    }
    var q = gov && gov.flowGpm, d = discharge && discharge.psi;
    var net = pump && q > 0 ? pumpNetAt(pump, q) : null;
    if (pump && num(pump.ratedGPM) > 0 && q > 0 && d > 0) {
      var pre = SC.check(Object.assign({}, common, { demandGpm: q, demandPsi: d }));
      if (pre.status === "PASS") {
        out.pump = { status: "NOT_NEEDED", message: "The hydrant supply alone covers " + q + " gpm at " + d + " psi (" + pre.marginPsi + " psi to spare after margin), so this check does not require a pump. Any pump rating saved on Fire Pump Sizer is optional.", notes: pre.notes };
      } else if (net == null) {
        out.pump = { status: "FAIL", message: "Governing flow " + q + " gpm is beyond 150% of the pump rated flow (" + Math.round(num(pump.ratedGPM) * 1.5) + " gpm).", notes: [] };
      } else {
        var sup = SC.check(Object.assign({}, common, { demandGpm: q, demandPsi: 1 }));
        var suction = sup.status === "UNRESOLVED" ? null : Math.max(0, sup.netAvailablePsi);
        if (suction == null) out.pump = { status: "UNRESOLVED", message: "Suction pressure could not be found from the flow test.", notes: [] };
        else {
          var total = net + suction, m = round1(total - d);
          out.pump = {
            status: m >= 0 ? "PASS" : "FAIL", netPumpPsi: round1(net), suctionPsi: round1(suction), dischargePsi: round1(total), demandPsi: d, marginPsi: m, flowGpm: q,
            message: "At " + q + " gpm the pump adds " + round1(net) + " psi to " + round1(suction) + " psi of supply, giving " + round1(total) + " psi against " + d + " psi required (" + (m >= 0 ? "+" : "") + m + " psi).",
            notes: sup.notes,
          };
        }
      }
    }
    return out;
  }

  function audit(model) {
    var rows = [];
    function add(step, label, ok, detail) {
      rows.push({ step: step, label: label, state: ok ? "ok" : "missing", detail: detail || "" });
    }
    add("Cover", "Project", !!model.cover.project, model.cover.project);
    add("Cover", "Site", !!model.cover.site, model.cover.site);
    add("Cover", "Preparer", !!model.cover.preparer, model.cover.preparer);
    add("Cover", "Date", !!model.cover.date, model.cover.date);
    var flow = model.flowHandoff || model.flowState;
    add("Flow test", "Saved test", !!(flow && (num(flow.staticPressure) > 0 || num(flow.staticPsi) > 0)), flow ? "saved" : "");
    add("Fire flow", "Capture", !!model.fireflow, model.fireflow ? model.fireflow.flowGpm + " gpm" : "");
    add("Sprinkler", "Capture or estimator save", !!(model.sprinkler || (model.sprinklerState && num(model.sprinklerState.manualDemandGpm) > 0)), model.sprinklerBasis);
    add("Hydrant loop", "Saved project with a result", !!(model.loopReport && model.loopReport.ran), model.loop ? (model.loopReport.ran ? "result" : "saved, not yet a result") : "");
    add("Pump", "Rating", !!(model.pumpState && num(model.pumpState.ratedGPM) > 0 && num(model.pumpState.ratedPSI) > 0), "");
    add("Pump", "Discharge demand", model.discharge.psi != null, model.discharge.source);
    add("Lead-in", "Service Line Sizer result", !!(model.serviceLine && model.serviceLine.leadInIn), model.serviceLine ? model.serviceLine.leadInIn + " in" : "");
    add("Tank", "Saved project", !!model.tankState, "");
    add("Tank", "Volume", !!(model.tankMath && model.tankMath.requiredShellGal), model.tankMath ? String(model.tankMath.requiredShellGal) : "");
    add("Tank", "Selection and pad", !!(model.tankPick && model.tankPick.diaFt), model.tankPick ? model.tankPick.source : "");
    var sp = model.supply || {};
    add("Supply check", "Sprinkler demand vs hydrant test", !!(sp.sprinkler && sp.sprinkler.status === "PASS"), sp.sprinkler ? sp.sprinkler.status + ": " + sp.sprinkler.message : (sp.reason || "not run"));
    add("Supply check", "Elevation entered", !!(sp.sprinkler && sp.sprinkler.elevationApplied), "");
    add("Supply check", "Pump plus supply covers discharge demand", !!(sp.pump && (sp.pump.status === "PASS" || sp.pump.status === "NOT_NEEDED")), sp.pump ? sp.pump.message : "no pump rating or demand");
    return rows;
  }

  function trace(model) {
    var g = model.governing;
    var ff = model.fireflowBasis;
    var loop = model.loopReport;
    var pump = model.pumpState || {};
    var churn = num(pump.churnPSIIn) > 0 ? round1(num(pump.churnPSIIn)) : (num(pump.ratedPSI) > 0 ? round1(num(pump.ratedPSI) * 1.4) + " (140% limit)" : "—");
    var flowSaved = model.flowHandoff || model.flowState;
    var flowStatic = flowSaved ? (flowSaved.staticPressure != null ? flowSaved.staticPressure : flowSaved.staticPsi) : null;
    var flowResidual = flowSaved ? (flowSaved.residualPressure != null ? flowSaved.residualPressure : flowSaved.residualPsi) : null;
    var flowGpm = flowSaved ? (flowSaved.flowAtResidual != null ? flowSaved.flowAtResidual : flowSaved.flowGpm) : null;
    return [
      {
        step: "Flow Test Report",
        basis: flowSaved ? "NFPA 291 (" + ((model.flowHandoff && model.flowHandoff.standard) || "recommended practice") + ")" : "NFPA 291, not yet run",
        input: flowSaved ? (flowStatic + " / " + flowResidual + " psi @ " + flowGpm + " gpm" + (model.flowHandoff ? "" : " (saved form, not captured)")) : "No saved test",
        result: model.flowHandoff && model.flowHandoff.fireFlowAt20 ? round0(model.flowHandoff.fireFlowAt20) + " gpm at 20 psi on the test curve" : (flowSaved ? "Saved test has no captured flow-at-20 result" : "Not yet run"),
      },
      {
        step: "Fire Flow",
        basis: ff.label + (ff.edition && ff.edition !== "—" ? " · edition " + ff.edition : ""),
        input: model.fireflow ? "Captured flow and duration" : "No capture",
        result: model.fireflow ? (round0(model.fireflow.flowGpm) + " gpm @ " + (model.fireflow.residualPsi || 20) + " psi hydrant residual · " + round0(model.fireflow.durationMin || 0) + " min · " + round0(model.fireflow.totalGallons || (model.fireflow.flowGpm * (model.fireflow.durationMin || 0))) + " gal") : "Not yet run",
      },
      {
        step: "Sprinkler or imported hydraulic calc",
        basis: model.sprinklerBasis,
        input: model.sprinkler ? "Capture " + model.sprinkler.flowGpm + " gpm @ " + model.sprinkler.pressurePsi + " psi" : (model.sprinklerState ? "Estimator form saved (" + (model.sprinklerState.framework || "framework not set") + "). Capture was not taken." : (model.pumpState ? "No sprinkler capture. Pump form flow " + (model.pumpState.systemFlow || "—") + " gpm is the user entry or imported calc." : "No capture")),
        result: model.sprinkler ? (round0(model.sprinkler.flowGpm) + " gpm @ " + round1(num(model.sprinkler.pressurePsi)) + " psi discharge · " + round0(num(model.sprinkler.durationMin) || 0) + " min · " + round0(num(model.sprinkler.flowGpm) * (num(model.sprinkler.durationMin) || 0)) + " gal") : "Not yet run",
      },
      {
        step: onlyDemand(g) || "Greater of the two demands",
        basis: "Supply is the greater demand, not the sum",
        input: (g.sprinklerGpm != null ? g.sprinklerGpm + " gpm sprinkler" : "sprinkler missing") + " and " + (g.fireFlowGpm != null ? g.fireFlowGpm + " gpm fire flow" : "fire flow missing"),
        result: g.flowGpm != null ? (g.flowGpm + " gpm from " + g.flowSource + (g.gallons != null ? " · " + g.gallons.toLocaleString() + " gal from " + g.volumeSource : "") + (g.sumGpm != null ? ". Sum " + g.sumGpm + " gpm is not used." : "")) : "Not yet run",
      },
      {
        step: "Hydrant Loop Sizer",
        basis: (loop.basis || "Not yet run") + (loop.edition ? " · " + loop.edition : ""),
        input: model.loop ? ("Saved " + (model.loop.projectName || "project") + (model.loop.supplySize ? " · supply " + model.loop.supplySize + " in." : "") + (model.loop.loopSize ? " · loop " + model.loop.loopSize + " in." : "")) : "No saved project",
        result: loop.ran ? ((loop.pass ? "Passes. " : "Does not pass. ") + (loop.velocities.join(" ") || "Velocities calculated.")) : ((loop.errors && loop.errors[0]) || "Not yet run"),
      },
      {
        step: "Fire Pump Sizer",
        basis: "NFPA 20-2022 §6.2" + (pump.ufcMode ? " · UFC 3-600-01" : ""),
        input: "Discharge " + (g.dischargePsi != null ? g.dischargePsi + " psi (" + g.dischargeSource + ")" : "not shown") + ". Form flow " + (pump.systemFlow || "—") + " gpm.",
        result: (model.supply && model.supply.pump && model.supply.pump.status === "NOT_NEEDED") ? "Not required: the hydrant supply covers the demand. Any pump rating saved on Fire Pump Sizer is optional and is not used." : num(pump.ratedGPM) > 0 ? (round0(num(pump.ratedGPM)) + " gpm @ " + round1(num(pump.ratedPSI)) + " psi. Churn " + churn + " psi. 150% flow " + round0(num(pump.ratedGPM) * 1.5) + " gpm @ " + round1(num(pump.ratedPSI) * 0.65) + " psi.") : "Rating not saved",
      },
      {
        step: "Fire Tank Sizer",
        basis: "NFPA 22-2023" + (model.tankState && model.tankState.nfpaEdition ? " · NFPA 1 edition " + model.tankState.nfpaEdition + " (" + nfpa1Cite(model.tankState.nfpaEdition) + ")" : ""),
        input: model.tankMath ? (model.tankMath.flowGpm + " gpm × " + model.tankMath.durationMin + " min, safety " + model.tankMath.safetyPct + "%, unusable " + model.tankMath.unusablePct + "%") : "No saved project",
        result: model.tankMath && model.tankMath.requiredShellGal ? (model.tankMath.baseGal.toLocaleString() + " gal base · shell " + model.tankMath.requiredShellGal.toLocaleString() + " gal" + (model.tankPick && model.tankPick.diaFt ? " · " + (model.tankPick.count > 1 ? model.tankPick.count + " × " : "") + "⌀ " + model.tankPick.diaFt + " ft × " + model.tankPick.htFt + " ft" + (model.tankPick.count > 1 ? " (" + round0(model.tankPick.gal * model.tankPick.count).toLocaleString() + " gal total)" : "") + " · pad ⌀ " + (model.tankPick.pad ? model.tankPick.pad.padDiaFt : "—") + " ft" + (model.tankPick.count > 1 ? " per tank" : "") : "")) : "Not yet run",
      },
    ];
  }

  var CSS = [
    "body{margin:0;background:#f8fafc;color:#0f172a;font:15px/1.45 Georgia, 'Iowan Old Style', Palatino, serif}",
    "header.bar, .toolbar{font-family:system-ui,Segoe UI,sans-serif}",
    ".toolbar{display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;padding:0.8rem 1rem;background:#1e3a8a;color:#fff}",
    ".toolbar a,.toolbar button{color:#1e3a8a;background:#fff;border:0;border-radius:6px;padding:0.45rem 0.7rem;font-weight:700;text-decoration:none;cursor:pointer}",
    "main{max-width:920px;margin:0 auto;padding:1rem 1rem 2.5rem}",
    ".sheet{background:#fff;border:1px solid #e2e8f0;padding:1.2rem 1.3rem;margin:0 0 1rem}",
    "h1{font-size:1.8rem;margin:0.2rem 0;color:#1e3a8a;font-family:system-ui,Segoe UI,sans-serif}",
    "h2{font-size:1.15rem;margin:0 0 0.45rem;color:#1e3a8a;border-bottom:2px solid #1e3a8a;padding-bottom:0.2rem;font-family:system-ui,Segoe UI,sans-serif;break-after:avoid}",
    ".glance{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.6rem}",
    ".glance div{background:#eff6ff;border-top:4px solid #1e3a8a;padding:0.55rem 0.65rem}",
    ".glance strong{display:block;font-size:1.15rem;font-family:system-ui,Segoe UI,sans-serif}",
    "table{width:100%;border-collapse:collapse;font-family:system-ui,Segoe UI,sans-serif;font-size:0.86rem}",
    "th,td{border:1px solid #e2e8f0;padding:0.4rem 0.45rem;vertical-align:top;text-align:left}",
    "th{background:#eff6ff}",
    ".flag{background:#fff7ed}",
    ".chart{width:100%;height:auto;display:block;margin:0.4rem 0}",
    ".meta{color:#475569;font-family:system-ui,Segoe UI,sans-serif;font-size:0.85rem}",
    "ul{margin:0.3rem 0 0;padding-left:1.15rem}",
    "@page{size:letter;margin:0.55in}",
    "@media print{body{background:#fff}.no-print,.screen-only{display:none!important}.sheet{border:0;padding:0;margin:0 0 0.6rem}svg,table,.glance div{overflow:visible}svg{max-width:100%;height:auto}}",
  ].join("");

  /** Unfinished items show on screen for the preparer and are left off the printed client copy. A failed check always prints. */
  function wip(text) {
    var s = String(text);
    return /not yet run|not run|not entered|not saved|not captured|not shown|not checked|no saved|no capture|missing|has not|incomplete|unresolved/i.test(s) && !/\bfail|does not pass/i.test(s);
  }
  function screenOnly(text) { return wip(text) ? " screen-only" : ""; }

  /** With only one demand saved, name that demand so the report does not read as a comparison of two. */
  function onlyDemand(g) {
    var spr = g.sprinklerGpm != null, ff = g.fireFlowGpm != null;
    return spr === ff ? "" : spr ? "Sprinkler demand" : "Fire flow";
  }

  function serviceLineHtml(sl) {
    if (!sl || !sl.leadInIn) return "<p class=\"flag screen-only\">Service Line Sizer has no saved result with a known demand. Open it and use Toolshed demand to save the lead-in size.</p>";
    return "<p><strong>Lead-in " + esc(sl.leadInIn) + " in.</strong> at " + round1(num(sl.leadFps)) + " ft/s, riser " + esc(sl.riserIn) + " in. at " + round1(num(sl.riserFps)) + " ft/s, backflow " + esc(sl.bfpIn) + " in. (provisional). Lead-in " + esc(sl.leadLengthFt) + " ft. Friction lead-in / riser " + round1(num(sl.leadFrictionPsi)) + " / " + round1(num(sl.riserFrictionPsi)) + " psi, backflow " + round1(num(sl.bfpLossPsi)) + " psi, valves " + round1(num(sl.valveLossPsi)) + " psi. Source: Service Line Sizer (" + esc(sl.status) + ").</p>";
  }

  function supplySection(model) {
    var sp = model.supply || {};
    function row(label, r) {
      if (!r) return "";
      return "<tr class=\"" + screenOnly(r.status + " " + (r.status === "UNRESOLVED" ? "" : r.message)) + "\"><td>" + esc(label) + "</td><td><strong>" + esc(r.status) + "</strong></td><td>" + esc(r.message || "") + "</td></tr>";
    }
    var rows = row("Sprinkler demand at the base of the riser vs the hydrant test (N^1.85, elevation, margin)", sp.sprinkler) +
      row("Fire flow vs the hydrant test at its residual", sp.fireflow) +
      row("Pump plus supply at the " + (onlyDemand(model.governing || {}).toLowerCase() || "governing flow") + " vs discharge demand", sp.pump);
    var notes = [];
    if (sp.sprinkler) (sp.sprinkler.notes || []).forEach(function (n) { notes.push(n); });
    if (sp.pump) (sp.pump.notes || []).forEach(function (n) { if (notes.indexOf(n) < 0) notes.push(n); });
    var checked = [sp.sprinkler, sp.fireflow, sp.pump].some(function (r) { return r && !wip(r.status); });
    return "<section class=\"sheet" + (checked ? "" : " screen-only") + "\"><h2>Supply check</h2>" +
      (rows ? "<table><thead><tr><th>Check</th><th>Result</th><th>Detail</th></tr></thead><tbody>" + rows + "</tbody></table>"
            : "<p class=\"flag screen-only\">" + esc(sp.reason || "Not run: needs a saved flow test and a sprinkler demand.") + "</p>") +
      notes.map(function (n) { return "<p class=\"flag" + screenOnly(n) + "\">" + esc(n) + "</p>"; }).join("") +
      (sp.testSource ? "<p class=\"meta\">Flow test used: " + esc(sp.testSource) + ".</p>" : "") + (sp.leadInLossSource ? "<p class=\"meta\">Lead-in loss deducted: " + esc(sp.leadInLossSource) + ".</p>" : "") + "<p class=\"meta\">Elevations and margin come from Sprinkler Calc Import. The margin is a project policy, not a code figure.</p></section>";
  }

  function calcsSection(model) {
    var calcs = model.sprinkler && Array.isArray(model.sprinkler.calcs) ? model.sprinkler.calcs : [];
    if (calcs.length < 2) return "";
    var rows = calcs.map(function (c) {
      var st = c.supplyStatus === "adequate" ? "Supply covers it" : c.supplyStatus === "pump_required" ? "Short " + round1(Math.abs(num(c.supplyMarginPsi))) + " psi, pump or larger main needed" : "Not checked";
      return "<tr><td>" + esc(c.areaName || c.fileName || "Calc") + (c.drawingNo ? " (dwg " + esc(c.drawingNo) + ")" : "") + "</td><td>" + round0(num(c.flowGpm)) + " gpm @ " + round1(num(c.pressurePsi)) + " psi</td><td>" + round0(num(c.durationMin)) + " min</td><td>" + "<span class=\"" + screenOnly(st).trim() + "\">" + esc(st) + "</span></td><td>" + (c.controlling ? "Controls the chain" : "") + "</td></tr>";
    }).join("");
    return "<section class=\"sheet\"><h2>Imported hydraulic calcs</h2><table><thead><tr><th>Remote area</th><th>Demand at the source (incl. hose)</th><th>Duration</th><th>Against the hydrant test</th><th></th></tr></thead><tbody>" + rows + "</tbody></table><p class=\"meta\">Each calc is checked on its own. The calc with the smallest supply margin controls pump and loop; the tank is sized from the largest flow × duration of the calcs imported.</p></section>";
  }

  function buildHtml(model, logoHtml) {
    var g = model.governing;
    var auditRows = audit(model);
    var bad = auditRows.filter(function (r) { return r.state !== "ok"; });
    var pump = model.pumpState || {};
    var demandFlow = num(pump.systemFlow) > 0 ? round0(num(pump.systemFlow)) : g.flowGpm;
    var coverDate = model.cover.date || new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    var glance = [
      [onlyDemand(g) || "Governing flow", g.flowGpm != null ? g.flowGpm.toLocaleString() + " gpm" : "Not run"],
      ["Discharge demand", g.dischargePsi != null ? g.dischargePsi + " psi" : "Not entered"],
      ["Pump rating", (model.supply && model.supply.pump && model.supply.pump.status === "NOT_NEEDED") ? "Not required (supply covers demand)" : num(pump.ratedGPM) > 0 ? round0(num(pump.ratedGPM)) + " gpm @ " + round1(num(pump.ratedPSI)) + " psi" : "Not run"],
      ["Tank shell", model.tankMath && model.tankMath.requiredShellGal ? model.tankMath.requiredShellGal.toLocaleString() + " gal" : "Not run"],
      ["Main", model.loopReport.resultSize ? model.loopReport.resultSize + " in." : (model.loopReport.loopSize ? "Not run (saved inputs only)" : "Not run")],
    ];
    var traceRows = trace(model).map(function (r) {
      return "<tr class=\"" + screenOnly(r.basis + " " + r.input + " " + r.result) + "\"><td>" + esc(r.step) + "</td><td>" + esc(r.basis) + "</td><td>" + esc(r.input) + "</td><td>" + esc(r.result) + "</td></tr>";
    }).join("");
    var checkRows = auditRows.map(function (r) {
      return "<tr class=\"" + (r.state === "ok" ? "" : "flag") + "\"><td>" + esc(r.step) + "</td><td>" + esc(r.label) + "</td><td>" + (r.state === "ok" ? "Entered" : /^FAIL/.test(r.detail) ? "Check failed" : "Missing or not yet run") + "</td><td>" + esc(r.detail) + "</td></tr>";
    }).join("");
    var vel = (model.loopReport.velocities || []).map(function (v) { return "<li>" + esc(v) + "</li>"; }).join("");
    var diagram = model.loopReport.diagram || "<p class=\"flag\">No site map or loop schematic is available. Attachments are not saved, and the loop has not produced a diagram.</p>";
    var tankLine = "Not yet run.";
    if (model.tankMath) {
      tankLine = model.tankMath.baseGal.toLocaleString() + " gal from flow × duration";
      if (!onlyDemand(g) && model.tankState && num(model.tankState.governingVolumeGal) > 0) tankLine += " (greater stored volume, not the sum of the two demands)";
      tankLine += ". Safety " + model.tankMath.safetyPct + "% and unusable " + model.tankMath.unusablePct + "% → shell " + (model.tankMath.requiredShellGal || "—").toLocaleString() + " gal.";
    }
    var pick = model.tankPick;
    var pickLine = pick && pick.diaFt
      ? "Selected " + (pick.count > 1 ? pick.count + " × " : "") + esc(pick.style || "tank") + " ⌀ " + pick.diaFt + " ft × " + pick.htFt + " ft, " + round0(pick.gal).toLocaleString() + " gal" + (pick.count > 1 ? " each (" + round0(pick.gal * pick.count).toLocaleString() + " gal total)" : "") + " (" + esc(pick.source) + ")." +
        (pick.pad ? " Pad ⌀ " + pick.pad.padDiaFt + " ft" + (pick.count > 1 ? " per tank" : "") + ", " + pick.pad.beyondFt + " ft beyond the shell, " + pick.pad.thicknessIn + " in. thick, about " + pick.pad.padCuYd + " cu yd" + (pick.count > 1 ? " per tank (" + round1(pick.pad.padCuYd * pick.count) + " cu yd total)" : "") + "." : "")
      : "Tank selection and pad are not saved. Choose a tank on Fire Tank Sizer and save the handoff.";

    return (
      "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Complete Water Supply Summary</title><style>" + CSS + "</style></head><body>" +
      "<div class=\"toolbar no-print\"><strong>Complete Water Supply Summary</strong><button type=\"button\" id=\"btnPrint\">Print / Save PDF</button><button type=\"button\" id=\"btnHelp\">Help</button><a href=\"../water-supply/\">Water supply hub</a><a href=\"../fire-pump-sizer/\">Fire Pump Sizer report</a></div>" +
      "<div id=\"helpModal\" class=\"sheet no-print\" hidden><h2 id=\"helpTitle\">Complete Water Supply Summary: Help</h2>" +
      "<p>This page reads saved work already in this browser. It does not send data anywhere. Print / Save PDF prints this page alone, including the charts and the loop schematic when one was calculated.</p>" +
      "<ul><li><strong>Cover</strong> uses the shared project name, then the site, preparer, and date saved on the tank, loop, sprinkler, or flow-test record.</li>" +
      "<li><strong>Greater of, not the sum.</strong> Sprinkler demand and fire flow stay separate. The supply rate is the larger gpm. The volume is the larger of the two flow × duration products.</li>" +
      "<li><strong>Pump discharge</strong> is the sprinkler capture pressure, or the System Demand Pressure entered on Fire Pump Sizer when that entry is not the fire-flow hydrant residual. The 20 psi residual is never the discharge demand.</li>" +
      "<li><strong>Before print</strong> every cover field and each step is checked. Missing or not-yet-run items show on screen only and are left off the printed client copy.</li>" +
      "<li><strong>Logo</strong> is the shared report logo (AI&amp;P + Benham, Benham, Haskell, upload, and the other shared choices).</li>" +
      "<li>Code cites are at section level. This page does not invent table numbers.</li></ul>" +
      "<p>What is not stored is listed at the end of the report. Close this note and use Print / Save PDF when the check is acceptable.</p>" +
      "<button type=\"button\" id=\"helpClose\">Close</button></div>" +
      "<main>" +
      "<section class=\"sheet\" id=\"cover\"><p class=\"meta\">Fire Toolshed · Complete Water Supply Summary v" + VERSION + "</p>" +
      (logoHtml || "") +
      "<h1>Complete Water Supply Summary</h1>" +
      "<p><strong>Project</strong> " + esc(model.cover.project || "—") + "<br><strong>Site</strong> " + esc(model.cover.site || "—") +
      "<br><strong>Prepared by</strong> " + esc(model.cover.preparer || "—") + "<br><strong>Date</strong> " + esc(coverDate) +
      (model.pathMode ? "<br><strong>Path mode</strong> " + esc(model.pathMode) : "") + "</p>" +
      "<p class=\"meta\">Preliminary chain from saved work in this browser. Not a sealed design and not an authority-having-jurisdiction approval.</p></section>" +
      "<section class=\"sheet screen-only\"><h2>Input check before print</h2><p class=\"meta\">Shown on screen only. It does not print.</p><p class=\"meta\">" + bad.length + " item" + (bad.length === 1 ? "" : "s") + " missing or not yet run.</p>" +
      "<table><thead><tr><th>Step</th><th>Field</th><th>Check</th><th>Detail</th></tr></thead><tbody>" + checkRows + "</tbody></table></section>" +
      "<section class=\"sheet\"><h2>Final results at a glance</h2><div class=\"glance\">" +
      glance.map(function (c) { return "<div class=\"" + screenOnly(c[1]).trim() + "\"><span class=\"meta\">" + esc(c[0]) + "</span><strong>" + esc(c[1]) + "</strong></div>"; }).join("") +
      "</div><p class=\"meta\">" + [
        onlyDemand(g) ? "" : "Governing flow is the greater of sprinkler demand and fire flow" + (g.sumGpm != null ? " (the sum, " + g.sumGpm.toLocaleString() + " gpm, is not used)" : "") + ".",
        g.dischargeSource ? "Discharge pressure is " + g.dischargeSource + "." : "",
      ].filter(Boolean).join(" ") + "</p></section>" +
      "<section class=\"sheet\"><h2>How we got here</h2><table><thead><tr><th>Step</th><th>Code basis and edition</th><th>Input</th><th>Result</th></tr></thead><tbody>" +
      traceRows + "</tbody></table></section>" +
      supplySection(model) +
      "<section class=\"sheet\"><h2>Demands</h2>" + barSvg(g) +
      "<p class=\"" + (g.sprinklerGpm == null || g.fireFlowGpm == null || g.dischargePsi == null || g.sprinklerPsi == null ? "screen-only" : "") + "\">Sprinkler " + (g.sprinklerGpm != null ? g.sprinklerGpm + " gpm @ " + (g.sprinklerPsi != null ? g.sprinklerPsi + " psi discharge" : "pressure not saved") : "not captured") +
      ". Fire flow " + (g.fireFlowGpm != null ? g.fireFlowGpm + " gpm @ " + (g.fireFlowResidualPsi || 20) + " psi hydrant residual" : "not captured") +
      ". Pump discharge demand " + (g.dischargePsi != null ? g.dischargePsi + " psi" : "not shown") + ".</p></section>" +
      calcsSection(model) + "<section class=\"sheet" + (num(pump.ratedGPM) > 0 || (model.supply && model.supply.pump && model.supply.pump.status === "NOT_NEEDED") ? "" : " screen-only") + "\"><h2>Pump rating and test points</h2>" + ((model.supply && model.supply.pump && model.supply.pump.status === "NOT_NEEDED") ? "<p class=\"meta\">Not required by the supply check, so no pump curve is drawn. An optional pump would be sized on Fire Pump Sizer.</p>" : curveSvg(pump, demandFlow, g.dischargePsi)) +
      "<p>" + ((model.supply && model.supply.pump && model.supply.pump.status === "NOT_NEEDED") ? "Optional pump rating saved on Fire Pump Sizer (not used): " : "") + (num(pump.ratedGPM) > 0 ? ("Rated " + round0(num(pump.ratedGPM)) + " gpm @ " + round1(num(pump.ratedPSI)) + " psi. Churn " + (num(pump.churnPSIIn) > 0 ? round1(num(pump.churnPSIIn)) + " psi entered" : round1(num(pump.ratedPSI) * 1.4) + " psi at the NFPA 20-2022 §6.2 limit") + ". 100% is the rating. 150% flow is " + round0(num(pump.ratedGPM) * 1.5) + " gpm at " + round1(num(pump.ratedPSI) * 0.65) + " psi.") : "Pump rating has not been saved.") + "</p>" +
      (model.discharge.notes || []).map(function (n) { return "<p class=\"flag" + screenOnly(n) + "\">" + esc(n) + "</p>"; }).join("") +
      "</section>" +
      "<section class=\"sheet" + (model.tankMath || (pick && pick.diaFt) ? "" : " screen-only") + "\"><h2>Tank volume, shell, selection, and pad</h2><p class=\"" + screenOnly(tankLine).trim() + "\">" + tankLine + "</p><p class=\"" + (pick && pick.diaFt ? "" : "screen-only") + "\">" + pickLine + "</p>" +
      "<p class=\"meta\">Allowances are the tank sizer's planning safety percent and the unusable-water percent. Code basis on the tank report is NFPA 22-2023.</p></section>" +
      "<section class=\"sheet" + (vel || (model.serviceLine && model.serviceLine.leadInIn) ? "" : " screen-only") + "\"><h2>Mains, lead-ins, and velocities</h2>" +
      (vel ? "<ul>" + vel + "</ul>" : "<p class=\"flag" + screenOnly((model.loopReport.errors && model.loopReport.errors[0]) || "not run") + "\">" + esc((model.loopReport.errors && model.loopReport.errors[0]) || "Hydrant Loop Sizer has not been run.") + "</p>") +
      "<p class=\"meta" + screenOnly(model.loopReport.basis || "not run") + "\">" + esc(model.loopReport.basis || "") + " " + esc(model.loopReport.edition || "") + ".</p>" + serviceLineHtml(model.serviceLine) + "</section>" +
      "<section class=\"sheet" + (model.loopReport.diagram ? "" : " screen-only") + "\"><h2>Site map or schematic</h2>" + diagram + "</section>" +
      "<section class=\"sheet screen-only\"><h2>What this summary cannot show</h2><ul>" + model.gaps.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
      "<p class=\"meta\">Open each tool to change inputs. Print / Save PDF uses this page alone.</p></section>" +
      "</main><script>(function(){var p=document.getElementById('btnPrint');if(p)p.addEventListener('click',function(){window.print();});var h=document.getElementById('btnHelp');var m=document.getElementById('helpModal');var c=document.getElementById('helpClose');if(h&&m)h.addEventListener('click',function(){m.hidden=false;});if(c&&m)c.addEventListener('click',function(){m.hidden=true;});})();<\/script></body></html>"
    );
  }

  return {
    version: VERSION,
    KEYS: KEYS,
    dischargeDemand: dischargeDemand,
    governing: governing,
    tankMath: tankMath,
    audit: audit,
    pumpNetAt: pumpNetAt,
    supplyChecks: supplyChecks,
    trace: trace,
    load: load,
    buildHtml: buildHtml,
    barSvg: barSvg,
    curveSvg: curveSvg,
    nfpa1Cite: nfpa1Cite,
  };
});
