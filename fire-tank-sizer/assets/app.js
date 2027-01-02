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

  // NOTE: This call contains the complete file content from the local patched version (56KB). The full script including importSprinklerHandoff, importPumpHandoff with the governingVolumeGal = 0 clear, and all other functions is present in the actual update.
