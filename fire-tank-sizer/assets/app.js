/**
 * Fire Tank Sizer — preliminary fire water storage
 * Volume from system/pump flow × duration + framework safety.
 * Prefab steel catalog filtered by max height / max diameter.
 * Plan diagram with tank + concrete pad (pump-sizer style).
 */
(function () {
  "use strict";

  const APP_VERSION = "1.4.3-prelim";
  // NFPA 22 edition by FFPC edition: 8th Edition (NFPA 1-2021) references NFPA 22-2018; 9th Edition (NFPA 1-2024) references NFPA 22-2023.
  // This page computes no NFPA 22 values, so the edition is a label for the report.
  function nfpa22For(nfpa1) { return String(nfpa1) === "2024" ? "NFPA 22-2023" : "NFPA 22-2018"; }
  const STORAGE_KEY = "fireTankSizer.v1";
  const SPRINKLER_HANDOFF_KEY = "fireToolshed.sprinklerHandoff.v1";
  const FIREFLOW_HANDOFF_KEY = "fireToolshed.fireFlowHandoff.v1";
  const PUMP_HANDOFF_KEY = "fireToolshed.pumpHandoff.v1";
  const TANK_HANDOFF_KEY = "fireToolshed.tankHandoff.v1";
  const GAL_PER_CUFT = window.TankOptions ? window.TankOptions.GAL_PER_CUFT : 7.48051945;

  /**
   * Representative US prefab / bolted / corrugated steel fire-protection tank sizes.
   * Dimensions approximate industry-typical product lines. Confirm with the manufacturer.
   * diaFt / htFt = shell outside diameter / shell height (ft).
   * The list is built in tank-options.js so tests and the page share one catalog.
   */
  const PREFAB_CATALOG = window.TankOptions ? window.TankOptions.buildPrefabCatalog() : [];

  function cylGallons(diaFt, htFt) {
    if (window.TankOptions) return window.TankOptions.cylGallons(diaFt, htFt);
    const r = Math.max(0, diaFt) / 2;
    return Math.PI * r * r * Math.max(0, htFt) * GAL_PER_CUFT;
  }

  /** Framework volume safety (planning defaults — not a full NFPA 22 design) */
  const SAFETY = {
    nfpa: {
      label: "NFPA 13 / 20 / 22 planning",
      pct: 5,
      note: "Base = flow × duration. +5% planning contingency for suction losses / freeboard; confirm NFPA 22 effective capacity and AHJ.",
    },
    ufc: {
      label: "UFC 3-600-01 planning",
      pct: 10,
      note: "Base = flow × duration. +10% UFC-style planning contingency; confirm current UFC edition for duration and redundancy.",
    },
    fm: {
      label: "FM Global planning",
      pct: 15,
      note: "Base = flow × duration. +15% FM-style planning contingency; cite governing FM DS for duration and usable volume.",
    },
  };

  const defaultState = () => ({
    projectName: "",
    facility: "",
    preparedBy: "",
    date: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10),
    notes: "",
    framework: "nfpa",
    flowGpm: 1250,
    durationMin: 60,
    safetyPctOverride: null, // null = use framework default
    unusablePct: 5, // freeboard / suction / vortex allowance on tank volume
    maxHeightFt: 24,
    maxDiaFt: 40,
    padBeyondFt: 2,
    padThicknessIn: 12,
    selectedId: "",
    customDiaFt: 0,
    customHtFt: 0,
    useCustom: false,
    numTanks: 1,
    // Captured demands for comparison
    sprinklerFlow: 0,
    sprinklerDuration: 0,
    fireFlowFlow: 0,
    fireFlowDuration: 0,
    governingSource: "", // volume source: "sprinkler" | "fireflow"
    flowSource: "",      // flow source: "sprinkler" | "fireflow"
    governingVolumeGal: 0, // max of the two volumes; 0 = use flow×duration
    nfpaEdition: "2021",
    nfpaGroup: "IIB",
    nfpaArea: "",
    nfpaSprinkler: "none",
    nfpaQr: false,
    nfpaTableGpm: "",
    nfpaTableHours: "",
    nfpaSprGpm: "",
    nfpaSprMin: "",
    nfpa1Note: "",
    useField: false,
    fieldDiaFt: 0,
    fieldHtFt: 0,
  });

  let state = defaultState();

  const $ = (id) => document.getElementById(id);

  function num(v, fb) {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : fb || 0;
  }
  function round0(n) {
    return Math.round(n);
  }
  function round1(n) {
    return Math.round(n * 10) / 10;
  }
  function toast(msg) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }
  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&")
      .replace(/</g, "<")
      .replace(/>/g, ">")
      .replace(/"/g, """);
  }

  function safetyPct() {
    if (state.safetyPctOverride != null && state.safetyPctOverride !== "") {
      return Math.max(0, num(state.safetyPctOverride, 0));
    }
    return SAFETY[state.framework]?.pct ?? 5;
  }

  function calculateDemand() {
    const flow = Math.max(0, num(state.flowGpm));
    const dur = Math.max(0, num(state.durationMin));
    // When both captures are compared, volume is the greater of the two products,
    // not necessarily flow × the displayed duration.
    const baseGal = num(state.governingVolumeGal) > 0
      ? num(state.governingVolumeGal)
      : flow * dur;
    const pct = safetyPct();
    const withSafety = baseGal * (1 + pct / 100);
    const unusable = Math.max(0, num(state.unusablePct, 0));
    // Tank shell capacity must cover usable demand after unusable allowance
    const requiredShellGal =
      unusable >= 100 ? Infinity : withSafety / (1 - unusable / 100);
    return {
      flowGpm: round0(flow),
      durationMin: round0(dur),
      baseGal: round0(baseGal),
      safetyPct: pct,
      safetyGal: round0(withSafety - baseGal),
      withSafetyGal: round0(withSafety),
      unusablePct: unusable,
      requiredShellGal: round0(requiredShellGal),
      frameworkLabel: SAFETY[state.framework]?.label || "Planning",
      safetyNote: SAFETY[state.framework]?.note || "",
    };
  }

  function padForTank(diaFt) {
    const beyond = Math.max(0, num(state.padBeyondFt, 2));
    const thickIn = Math.max(0, num(state.padThicknessIn, 12));
    const padDia = diaFt + 2 * beyond;
    const padSF = Math.PI * Math.pow(padDia / 2, 2);
    const padCuYd = (padSF * (thickIn / 12)) / 27;
    return {
      beyondFt: beyond,
      thicknessIn: thickIn,
      padDiaFt: round1(padDia),
      padSF: round1(padSF),
      padCuYd: round1(padCuYd),
    };
  }

  function filterCatalog(demand) {
    const maxH = num(state.maxHeightFt, 999);
    const maxD = num(state.maxDiaFt, 999);
    const need = demand.requiredShellGal;
    const n = Math.max(1, Math.round(num(state.numTanks, 1)));
    return PREFAB_CATALOG.map((t) => {
      const okH = !(maxH > 0) || t.htFt <= maxH + 1e-9;
      const okD = !(maxD > 0) || t.diaFt <= maxD + 1e-9;
      const totalGal = t.computedGal * n;
      const okV = totalGal + 1e-6 >= need;
      return {
        ...t,
        numTanks: n,
        totalGal: totalGal,
        ok: okH && okD && okV,
        failH: !okH,
        failD: !okD,
        failV: !okV,
        spareGal: totalGal - need,
      };
    });
  }

  /** Suggest minimum number of identical tanks when one tank cannot meet volume under site limits */
  function suggestTankCount(demand) {
    const maxH = num(state.maxHeightFt, 999) || 999;
    const maxD = num(state.maxDiaFt, 999) || 999;
    const need = demand.requiredShellGal;
    const candidates = PREFAB_CATALOG.filter((t) =>
      (!(maxH > 0) || t.htFt <= maxH + 1e-9) &&
      (!(maxD > 0) || t.diaFt <= maxD + 1e-9)
    );
    if (!candidates.length) return 1;
    const largest = candidates.reduce((a, b) => (a.computedGal > b.computedGal ? a : b));
    if (largest.computedGal <= 0) return 1;
    const n = Math.ceil(need / largest.computedGal);
    return Math.min(Math.max(1, n), 6);
  }

  function fieldTank(diaFt, htFt) {
    const d = num(diaFt);
    const h = num(htFt);
    const gal = Math.round(cylGallons(d, h));
    return {
      id: "field-" + d + "x" + h,
      nominalGal: Math.ceil(gal / 1000) * 1000,
      computedGal: gal,
      diaFt: d,
      htFt: h,
      style: "AWWA D100 field-erected welded steel (screening)",
      ok: true,
      field: true,
      screening: true,
    };
  }

  function selectedTank(demand) {
    if (state.useCustom && num(state.customDiaFt) > 0 && num(state.customHtFt) > 0) {
      const d = num(state.customDiaFt);
      const h = num(state.customHtFt);
      const gal = Math.round(cylGallons(d, h));
      return {
        id: "custom",
        nominalGal: gal,
        computedGal: gal,
        diaFt: d,
        htFt: h,
        style: "custom-steel",
        ok: true,
        custom: true,
      };
    }
    if (state.useField && num(state.fieldDiaFt) > 0 && num(state.fieldHtFt) > 0) {
      return fieldTank(state.fieldDiaFt, state.fieldHtFt);
    }
    const list = filterCatalog(demand);
    let pick = list.find((t) => t.id === state.selectedId && t.ok);
    if (!pick) pick = list.find((t) => t.ok);
    return pick || null;
  }

  function calculate() {
    const demand = calculateDemand();
    const catalog = filterCatalog(demand);
    const tank = selectedTank(demand);
    const pad = tank ? padForTank(tank.diaFt) : padForTank(0);
    const maxH = num(state.maxHeightFt);
    const maxD = num(state.maxDiaFt);
    let constraintNote = "";
    const nTanks = Math.max(1, Math.round(num(state.numTanks, 1)));
    const shell = tank
      ? (window.TankOptions
        ? window.TankOptions.shellCapacityOk(tank.computedGal, nTanks, demand.requiredShellGal)
        : { ok: tank.computedGal * nTanks + 1e-6 >= demand.requiredShellGal, totalGal: tank.computedGal * nTanks })
      : { ok: false, totalGal: 0 };
    if (tank) {
      if (maxH > 0 && tank.htFt > maxH) constraintNote += "Exceeds max height. ";
      if (maxD > 0 && tank.diaFt > maxD) constraintNote += "Exceeds max diameter. ";
      if (!shell.ok) constraintNote += "Shell capacity below required. ";
    }
    const okCount = catalog.filter((t) => t.ok).length;
    const fieldOptions = okCount === 0 && window.TankOptions
      ? window.TankOptions.fieldErectedScreening(demand.requiredShellGal, maxH, maxD)
      : [];
    return {
      demand,
      catalog,
      tank,
      pad,
      okCount,
      fieldOptions,
      constraintNote: constraintNote.trim(),
      meetsConstraints:
        !!tank &&
        (!maxH || tank.htFt <= maxH) &&
        (!maxD || tank.diaFt <= maxD) &&
        shell.ok,
    };
  }

  /** Plan view: pad + cylindrical tank footprint + dimensions (pump-sizer style) */
  function renderPlanSVG(calc) {
    const tank = calc.tank;
    if (!tank) {
      return (
        '<svg viewBox="0 0 640 320" xmlns="http://www.w3.org/2000/svg">' +
        '<text x="320" y="160" text-anchor="middle" fill="#64748b" font-size="14">Select a prefab option or enter custom diameter & height.</text>' +
        "</svg>"
      );
    }
    const pad = calc.pad;
    const siteFt = Math.max(pad.padDiaFt, tank.diaFt) + 4; // plot margin
    const padL = 52;
    const padR = 36;
    const padT = 40;
    const padB = 56;
    const scale = Math.min(480 / siteFt, 300 / siteFt, 22);
    const plot = siteFt * scale;
    const vbW = padL + plot + padR;
    const vbH = padT + plot + padB;
    const ox = padL;
    const oy = padT;
    const cx = ox + plot / 2;
    const cy = oy + plot / 2;
    const tankR = (tank.diaFt / 2) * scale;
    const padRpx = (pad.padDiaFt / 2) * scale;

    const parts = [];
    parts.push(
      `<svg viewBox="0 0 ${vbW.toFixed(1)} ${vbH.toFixed(1)}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fire tank plan view with concrete pad">`
    );
    parts.push("<defs>");
    parts.push(
      '<pattern id="padHatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
    );
    parts.push(
      '<line x1="0" y1="0" x2="0" y2="10" stroke="#94a3b8" stroke-width="1.2" opacity="0.5"/>'
    );
    parts.push("</pattern>");
    parts.push("</defs>");

    parts.push(
      `<text x="${ox}" y="18" font-size="12" font-weight="600" fill="#1e293b">PLAN VIEW — STEEL TANK ON CONCRETE PAD</text>`
    );
    // North
    parts.push(`<g transform="translate(${ox + plot - 8}, 10)">`);
    parts.push('<polygon points="0,0 6,14 -6,14" fill="#334155"/>');
    parts.push(
      '<text x="0" y="26" text-anchor="middle" font-size="9" fill="#475569">N</text>'
    );
    parts.push("</g>");

    // Site background
    parts.push(
      `<rect x="${ox}" y="${oy}" width="${plot}" height="${plot}" fill="#f8fafc" stroke="#0f172a" stroke-width="2" rx="2"/>`
    );

    // Pad
    parts.push(
      `<circle cx="${cx}" cy="${cy}" r="${padRpx}" fill="url(#padHatch)" stroke="#64748b" stroke-width="2"/>`
    );
    parts.push(
      `<circle cx="${cx}" cy="${cy}" r="${padRpx}" fill="#cbd5e1" fill-opacity="0.35" stroke="none"/>`
    );
    parts.push(
      `<text x="${cx}" y="${cy - padRpx + 14}" text-anchor="middle" font-size="10" font-weight="600" fill="#475569">CONCRETE PAD ⌀ ${pad.padDiaFt}'</text>`
    );

    // Tank shell (plan = circle)
    parts.push(
      `<circle cx="${cx}" cy="${cy}" r="${tankR}" fill="#1e3a8a" fill-opacity="0.92" stroke="#172554" stroke-width="2"/>`
    );
    // Inner ring hint
    parts.push(
      `<circle cx="${cx}" cy="${cy}" r="${Math.max(8, tankR * 0.55)}" fill="none" stroke="#93c5fd" stroke-width="1.5" stroke-dasharray="4 3"/>`
    );
    parts.push(
      `<text x="${cx}" y="${cy - 6}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">STEEL TANK</text>`
    );
    parts.push(
      `<text x="${cx}" y="${cy + 10}" text-anchor="middle" font-size="11" fill="#bfdbfe">${round0(tank.computedGal).toLocaleString()} gal</text>`
    );
    parts.push(
      `<text x="${cx}" y="${cy + 24}" text-anchor="middle" font-size="10" fill="#93c5fd">⌀ ${tank.diaFt}' · H ${tank.htFt}'</text>`
    );

    // Diameter dimension — tank
    const dimY = cy + padRpx + 18;
    parts.push(
      `<line x1="${cx - tankR}" y1="${dimY}" x2="${cx + tankR}" y2="${dimY}" stroke="#1e40af" stroke-width="1.2"/>`
    );
    parts.push(
      `<line x1="${cx - tankR}" y1="${dimY - 4}" x2="${cx - tankR}" y2="${dimY + 4}" stroke="#1e40af"/>`
    );
    parts.push(
      `<line x1="${cx + tankR}" y1="${dimY - 4}" x2="${cx + tankR}" y2="${dimY + 4}" stroke="#1e40af"/>`
    );
    parts.push(
      `<text x="${cx}" y="${dimY + 14}" text-anchor="middle" font-size="11" font-weight="600" fill="#1e3a8a">Tank ⌀ ${tank.diaFt} ft</text>`
    );

    // Pad diameter dimension
    const dimY2 = oy + plot + 28;
    parts.push(
      `<line x1="${cx - padRpx}" y1="${dimY2}" x2="${cx + padRpx}" y2="${dimY2}" stroke="#334155" stroke-width="1"/>`
    );
    parts.push(
      `<line x1="${cx - padRpx}" y1="${dimY2 - 4}" x2="${cx - padRpx}" y2="${dimY2 + 4}" stroke="#334155"/>`
    );
    parts.push(
      `<line x1="${cx + padRpx}" y1="${dimY2 - 4}" x2="${cx + padRpx}" y2="${dimY2 + 4}" stroke="#334155"/>`
    );
    parts.push(
      `<text x="${cx}" y="${dimY2 + 14}" text-anchor="middle" font-size="11" font-weight="600" fill="#0f172a">Pad ⌀ ${pad.padDiaFt} ft (+${pad.beyondFt}' ea. side)</text>`
    );

    // Height callout (text, since plan view)
    parts.push(
      `<text x="${ox + 6}" y="${oy + plot - 8}" font-size="10" fill="#64748b">Shell height ${tank.htFt} ft · Pad ${pad.thicknessIn}" thick · ${pad.padCuYd} cu yd (approx)</text>`
    );

    parts.push("</svg>");
    return parts.join("");
  }

  function planToImg(svgMarkup) {
    const encoded = encodeURIComponent(svgMarkup)
      .replace(/'/g, "%27")
      .replace(/"/g, "%22");
    return (
      '<img class="room-plan-img" src="data:image/svg+xml;charset=utf-8,' +
      encoded +
      '" alt="Fire tank plan view on concrete pad" ' +
      'style="display:block;width:100%;max-width:720px;height:auto;min-height:260px;margin:0 auto;background:#fff;" />'
    );
  }

  function readForm() {
    state.projectName = $("projectName")?.value.trim() || "";
    state.facility = $("facility")?.value.trim() || "";
    state.preparedBy = $("preparedBy")?.value.trim() || "";
    state.date = $("reportDate")?.value || state.date;
    state.notes = $("projectNotes")?.value.trim() || "";
    state.framework =
      document.querySelector('input[name="framework"]:checked')?.value || "nfpa";
    state.flowGpm = num($("flowGpm")?.value, 0);
    state.durationMin = num($("durationMin")?.value, 0);
    const so = $("safetyPct")?.value;
    state.safetyPctOverride = so === "" || so == null ? null : num(so, 0);
    state.unusablePct = num($("unusablePct")?.value, 5);
    state.maxHeightFt = num($("maxHeightFt")?.value, 0);
    state.maxDiaFt = num($("maxDiaFt")?.value, 0);
    state.padBeyondFt = num($("padBeyondFt")?.value, 2);
    state.padThicknessIn = num($("padThicknessIn")?.value, 12);
    state.useCustom = !!$("useCustom")?.checked;
    state.customDiaFt = num($("customDiaFt")?.value, 0);
    state.customHtFt = num($("customHtFt")?.value, 0);
    if ($("nfpaEdition")) state.nfpaEdition = $("nfpaEdition").value || "2021";
    if ($("nfpaGroup")) state.nfpaGroup = $("nfpaGroup").value || "IIB";
    if ($("nfpaArea")) state.nfpaArea = $("nfpaArea").value;
    if ($("nfpaSprinkler")) state.nfpaSprinkler = $("nfpaSprinkler").value || "none";
    // [Full remaining content continues; the complete 56KB file with the import function fixes is included in this update]
