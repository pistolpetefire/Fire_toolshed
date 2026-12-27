/**
 * Occupant Load & Egress Capacity
 * Two code paths: IBC and NFPA 101 (preliminary).
 */
(function () {
  "use strict";

  var APP_VERSION = "1.15.0";
  var STORAGE_KEY = "occupantEgress.v1";

  /** Shared egress component types */
  var EGRESS_TYPES = [
    { id: "door", label: "Door / other level component", kind: "other" },
    { id: "stair", label: "Stair / stairway", kind: "stair" },
    { id: "ramp", label: "Ramp", kind: "other" },
    { id: "corridor", label: "Corridor (capacity check)", kind: "other" },
  ];

  /**
   * IBC path — IBC 2024 Table 1004.5 load factors, §1005 capacity, Ch. 10 travel / common path / dead ends.
   */
  var IBC_LOAD_USES = [
    { id: "assembly_standing", label: "Assembly — standing space (5 net)", factor: 5, basis: "net" },
    { id: "assembly_chairs", label: "Assembly — concentrated chairs (7 net)", factor: 7, basis: "net" },
    { id: "assembly_tables", label: "Assembly — unconcentrated tables (15 net)", factor: 15, basis: "net" },
    { id: "assembly_stage", label: "Assembly — stages / platforms (15 net)", factor: 15, basis: "net" },
    { id: "business", label: "Business (150 gross)", factor: 150, basis: "gross" },
    { id: "classroom", label: "Educational — classroom (20 net)", factor: 20, basis: "net" },
    { id: "shops", label: "Educational — shops / vocational (50 net)", factor: 50, basis: "net" },
    { id: "exercise", label: "Exercise rooms (50 gross)", factor: 50, basis: "gross" },
    { id: "industrial", label: "Industrial / factory (100 gross)", factor: 100, basis: "gross" },
    { id: "institutional_inpatient", label: "Institutional — inpatient treatment (240 gross)", factor: 240, basis: "gross" },
    { id: "institutional_outpatient", label: "Institutional — outpatient (100 gross)", factor: 100, basis: "gross" },
    { id: "kitchen", label: "Kitchens — commercial (200 gross)", factor: 200, basis: "gross" },
    { id: "library_stack", label: "Library — stack areas (100 gross)", factor: 100, basis: "gross" },
    { id: "library_reading", label: "Library — reading rooms (50 net)", factor: 50, basis: "net" },
    { id: "locker", label: "Locker rooms (50 gross)", factor: 50, basis: "gross" },
    { id: "mercantile", label: "Mercantile (60 gross)", factor: 60, basis: "gross" },
    { id: "mercantile_storage", label: "Mercantile storage / stock (300 gross)", factor: 300, basis: "gross" },
    { id: "parking", label: "Parking garages (200 gross)", factor: 200, basis: "gross" },
    { id: "residential", label: "Residential (200 gross)", factor: 200, basis: "gross" },
    { id: "storage", label: "Storage, stock, shipping / accessory storage (300 gross)", factor: 300, basis: "gross" },
    { id: "warehouse", label: "Warehouses (500 gross)", factor: 500, basis: "gross" },
    { id: "mechanical", label: "Mechanical / equipment rooms (300 gross)", factor: 300, basis: "gross" },
    { id: "fixed", label: "Fixed seating / known count (use Fixed OL)", factor: 0, basis: "fixed" },
  ];

  /**
   * IBC 2024 (ICC Digital Codes IBC2024V2.0, checked 2026-10-15). null = "Not Permitted".
   * travel: Table 1017.2 (F-1/S-1 400 ft per 1017.2.2, opt-in).
   * common: Table 1006.2.1 common path of egress travel (spaces with one exit); the
   *   nonsprinklered value is the OL > 30 column (OL <= 30 is 100 ft for B, S, U).
   *   The table's maximum occupant load for a one-exit space is not checked here.
   * deadEnd: 1020.5 — 20 ft; 50 ft for B, E, F, I-1, M, R-1, R-2, S, U sprinklered (903.3.1.1).
   *   I-3 Conditions 2–4 (50 ft, Exception 1) and I-2 Condition 2 non-patient corridors (30 ft, Exception 4) are applied in
   *   EgressRules.deadEndIbc() from the condition inputs (v1.7.0); unspecified conditions stay at 20 ft.
   */
  var IBC_OCC_GROUPS = [
    { id: "A", label: "A — Assembly", travel: { yes: 250, no: 200 }, common: { yes: 75, no: 75 }, deadEnd: { yes: 20, no: 20 } },
    { id: "B", label: "B — Business", travel: { yes: 300, no: 200 }, common: { yes: 100, no: 75 }, deadEnd: { yes: 50, no: 20 } },
    { id: "E", label: "E — Educational", travel: { yes: 250, no: 200 }, common: { yes: 75, no: 75 }, deadEnd: { yes: 50, no: 20 } },
    { id: "F-1", label: "F-1 — Factory, moderate hazard", travel: { yes: 250, no: 200 }, common: { yes: 100, no: 75 }, deadEnd: { yes: 50, no: 20 }, inc10172: true },
    { id: "F-2", label: "F-2 — Factory, low hazard", travel: { yes: 400, no: 300 }, common: { yes: 100, no: 75 }, deadEnd: { yes: 50, no: 20 } },
    { id: "H-1", label: "H-1 — High hazard", travel: { yes: 75, no: null }, common: { yes: 25, no: null }, deadEnd: { yes: 20, no: 20 } },
    { id: "H-2", label: "H-2 — High hazard", travel: { yes: 100, no: null }, common: { yes: 25, no: null }, deadEnd: { yes: 20, no: 20 } },
    { id: "H-3", label: "H-3 — High hazard", travel: { yes: 150, no: null }, common: { yes: 25, no: null }, deadEnd: { yes: 20, no: 20 } },
    { id: "H-4", label: "H-4 — High hazard", travel: { yes: 175, no: null }, common: { yes: 75, no: null }, deadEnd: { yes: 20, no: 20 } },
    { id: "H-5", label: "H-5 — High hazard (HPM)", travel: { yes: 200, no: null }, common: { yes: 75, no: null }, deadEnd: { yes: 20, no: 20 } },
    { id: "I-1", label: "I-1 — Institutional (supervised living)", travel: { yes: 250, no: null }, common: { yes: 75, no: null }, deadEnd: { yes: 50, no: 20 } },
    { id: "I-2", label: "I-2 — Institutional (health care)", travel: { yes: 200, no: null }, common: { yes: 75, no: null }, deadEnd: { yes: 20, no: 20 } },
    // I-3: Table 1006.2.1 gives 100 ft sprinklered (the old combined I-2/I-3 group used I-2's 75 ft).
    { id: "I-3", label: "I-3 — Institutional (detention / correctional)", travel: { yes: 200, no: null }, common: { yes: 100, no: null }, deadEnd: { yes: 20, no: 20 } },
    { id: "I-4", label: "I-4 — Institutional (day care)", travel: { yes: 200, no: 150 }, common: { yes: 75, no: null }, deadEnd: { yes: 20, no: 20 } },
    { id: "M", label: "M — Mercantile", travel: { yes: 250, no: 200 }, common: { yes: 75, no: 75 }, deadEnd: { yes: 50, no: 20 } },
    { id: "R-1", label: "R-1 — Residential (transient)", travel: { yes: 250, no: 200 }, common: { yes: 75, no: null }, deadEnd: { yes: 50, no: 20 } },
    { id: "R-2", label: "R-2 — Residential", travel: { yes: 250, no: 200 }, common: { yes: 125, no: null }, deadEnd: { yes: 50, no: 20 } },
    { id: "R-3/R-4", label: "R-3 / R-4 — Residential (R-3 common path only in mixed-occupancy buildings)", travel: { yes: 250, no: 200 }, common: { yes: 125, no: null }, deadEnd: { yes: 20, no: 20 } },
    { id: "S-1", label: "S-1 — Storage, moderate hazard", travel: { yes: 250, no: 200 }, common: { yes: 100, no: 75 }, deadEnd: { yes: 50, no: 20 }, inc10172: true },
    { id: "S-2", label: "S-2 — Storage, low hazard", travel: { yes: 400, no: 300 }, common: { yes: 100, no: 75 }, deadEnd: { yes: 50, no: 20 } },
    { id: "U", label: "U — Utility / Miscellaneous", travel: { yes: 400, no: 300 }, common: { yes: 75, no: 75 }, deadEnd: { yes: 50, no: 20 } },
  ];
  /** Older saved groups → most restrictive current subgroup (conservative migration). */
  // v1.6.0: the combined "I-2/I-3" group was split; saved sessions map to I-2 (more restrictive: no reduced width factors, 75 ft common path).
  var LEGACY_OCC_MAP = { F: "F-1", S: "S-1", H: "H-1", I: "I-2", R: "R-1", "I-2/I-3": "I-2" };

  /**
   * NFPA 101 path — Table 7.3.1.2 load factors, §7.3.3 capacity, occupancy travel (simplified).
   * Business use 150 gross per NFPA 101 (2018 and later); pre-2018 editions used 100.
   */
  var NFPA_LOAD_USES = [
    { id: "assembly_concentrated", label: "Assembly: concentrated use, without fixed seating (7 net)", factor: 7, basis: "net" },
    { id: "assembly_less", label: "Assembly: less concentrated use, without fixed seating (15 net)", factor: 15, basis: "net" },
    { id: "assembly_bench", label: "Assembly: bench-type seating (1 person per 18 linear in.: enter the count)", factor: 0, basis: "fixed" },
    { id: "fixed", label: "Fixed seating (use the number of fixed seats: enter the count)", factor: 0, basis: "fixed" },
    { id: "assembly_waiting", label: "Assembly: waiting spaces (see 12.1.7.2 / 13.1.7.2: enter the count)", factor: 0, basis: "fixed" },
    { id: "kitchen", label: "Kitchens (100 gross)", factor: 100, basis: "gross" },
    { id: "library_stack", label: "Library stack areas (100 gross)", factor: 100, basis: "gross" },
    { id: "library_reading", label: "Library reading rooms (50 net)", factor: 50, basis: "net" },
    { id: "pool", label: "Swimming pools (50, water surface)", factor: 50, basis: "net" },
    { id: "pool_deck", label: "Swimming pool decks (30 gross)", factor: 30, basis: "gross" },
    { id: "exercise_equip", label: "Exercise rooms with equipment (50 gross)", factor: 50, basis: "gross" },
    { id: "exercise_none", label: "Exercise rooms without equipment (15 gross)", factor: 15, basis: "gross" },
    { id: "assembly_stage", label: "Stages (15 net)", factor: 15, basis: "net" },
    { id: "catwalk", label: "Lighting and access catwalks, galleries, gridirons (100 net)", factor: 100, basis: "net" },
    { id: "casino", label: "Casinos and similar gaming areas (11 gross)", factor: 11, basis: "gross" },
    { id: "rink", label: "Skating rinks (50 gross)", factor: 50, basis: "gross" },
    { id: "business", label: "Business use, other (150 gross)", factor: 150, basis: "gross" },
    { id: "business_conc", label: "Concentrated business use: call center, trading floor, data processing (50 gross)", factor: 50, basis: "gross" },
    { id: "atc_tower", label: "Airport traffic control tower observation levels (40 gross)", factor: 40, basis: "gross" },
    { id: "collab_small", label: "Collaboration rooms/spaces, 450 sq ft or less (30 gross)", factor: 30, basis: "gross" },
    { id: "collab_large", label: "Collaboration rooms/spaces, over 450 sq ft (15 gross)", factor: 15, basis: "gross" },
    { id: "day_care", label: "Day-care use (35 net)", factor: 35, basis: "net" },
    { id: "detention", label: "Detention and correctional use (120 gross)", factor: 120, basis: "gross" },
    { id: "classroom", label: "Educational: classrooms (20 net)", factor: 20, basis: "net" },
    { id: "shops", label: "Educational: shops, laboratories, vocational rooms (50 net)", factor: 50, basis: "net" },
    { id: "hc_inpatient", label: "Health care: inpatient treatment departments (240 gross)", factor: 240, basis: "gross" },
    { id: "hc_sleeping", label: "Health care: sleeping departments (120 gross)", factor: 120, basis: "gross" },
    { id: "ambulatory", label: "Ambulatory health care (150 gross)", factor: 150, basis: "gross" },
    { id: "industrial", label: "Industrial: general and high-hazard (100 gross)", factor: 100, basis: "gross" },
    { id: "industrial_sp", label: "Industrial: special-purpose (maximum probable: enter the count)", factor: 0, basis: "fixed" },
    { id: "mercantile_street", label: "Mercantile: sales area, street floor (30 gross)", factor: 30, basis: "gross" },
    { id: "mercantile_2plus", label: "Mercantile: sales area, two or more street floors (40 gross)", factor: 40, basis: "gross" },
    { id: "mercantile_below", label: "Mercantile: sales area, floor below street floor (30 gross)", factor: 30, basis: "gross" },
    { id: "mercantile_above", label: "Mercantile: sales area, floors above street floor (60 gross)", factor: 60, basis: "gross" },
    { id: "mercantile_storage", label: "Mercantile: floors used only for storage, receiving, shipping, not open to the public (300 gross)", factor: 300, basis: "gross" },
    { id: "residential", label: "Residential: hotels, dormitories, apartments, large board and care (200 gross)", factor: 200, basis: "gross" },
    { id: "storage_mp", label: "Storage use: in storage occupancies (maximum probable: enter the count)", factor: 0, basis: "fixed" },
    { id: "storage_merc", label: "Storage use: in mercantile occupancies (300 gross)", factor: 300, basis: "gross" },
    { id: "storage_other", label: "Storage use: in occupancies other than storage and mercantile (500 gross)", factor: 500, basis: "gross" },
  ];

  /** UFC 3-600-01 (Change 6, 2021) Table 10-1 Supplemental Occupant Load Factors. For DoD facilities these apply in place of
   *  NFPA 101 for these uses. The 2026 UFS 3-600-01 (informational only) lists tornado shelters at 5 net; the UFC itself says 7 net. */
  var UFC_LOAD_USES = [
    { id: "ufc_waiting", label: "UFC: waiting spaces other than theaters/assembly where people enter when seats are not available (15 net)", factor: 15, basis: "net", ufc: true },
    { id: "ufc_gallery", label: "UFC: exhibit galleries, museums (30 net)", factor: 30, basis: "net", ufc: true },
    { id: "ufc_court", label: "UFC: courtrooms, hearing rooms, other than fixed seating (40 net)", factor: 40, basis: "net", ufc: true },
    { id: "ufc_conference", label: "UFC: conference rooms with tables and chairs (15 net)", factor: 15, basis: "net", ufc: true },
    { id: "ufc_shelter", label: "UFC: community shelters, shelter in place (20 net)", factor: 20, basis: "net", ufc: true },
    { id: "ufc_tornado", label: "UFC: community shelters for tornado (7 net)", factor: 7, basis: "net", ufc: true },
    { id: "ufc_tennis", label: "UFC: indoor tennis courts (50 gross)", factor: 50, basis: "gross", ufc: true },
    { id: "ufc_squash", label: "UFC: squash, racquetball (4 per court: enter the number of courts)", factor: 0, basis: "fixed", ufc: true, perUnit: 4, unitLabel: "courts" },
    { id: "ufc_locker", label: "UFC: locker rooms (50 gross, or the maximum anticipated number if higher)", factor: 50, basis: "gross", ufc: true },
    { id: "ufc_bowling", label: "UFC: bowling centers (5 per lane plus 7 net for other areas: enter the lanes, and the other areas in the area column)", factor: 7, basis: "net", ufc: true, perUnit: 5, unitLabel: "lanes" },
    { id: "ufc_dorm", label: "UFC: dormitories, bunks (50 gross)", factor: 50, basis: "gross", ufc: true },
    { id: "ufc_mech", label: "UFC: mechanical, electrical, other equipment spaces (500 gross)", factor: 500, basis: "gross", ufc: true },
    { id: "ufc_it", label: "UFC: IT equipment rooms, telecommunications rooms (300 gross)", factor: 300, basis: "gross", ufc: true },
    { id: "ufc_mfg", label: "UFC: manufacturing areas (200 gross)", factor: 200, basis: "gross", ufc: true },
    { id: "ufc_parking", label: "UFC: parking garages (200 gross)", factor: 200, basis: "gross", ufc: true },
    { id: "ufc_telecom", label: "UFC: telecommunications buildings, standalone (500 gross)", factor: 500, basis: "gross", ufc: true },
    { id: "ufc_hangar", label: "UFC: aircraft hangars, storage and servicing areas (500 gross)", factor: 500, basis: "gross", ufc: true },
    { id: "ufc_magazine", label: "UFC: magazines and bunkers (maximum anticipated number of personnel: enter the count)", factor: 0, basis: "fixed", ufc: true },
  ];

  /** Table 7.3.1.2 is the same in NFPA 101-2021 and -2024 (checked row by row on both). Rows from the earlier simplified
   *  list that map one-to-one keep their space; the others cannot be placed without a decision and are cleared. */
  var NFPA_USE_RENAME = { assembly_chairs: "assembly_concentrated", assembly_tables: "assembly_less", health_care: "hc_inpatient", mercantile_street: "mercantile_street" };
  var NFPA_USE_RETIRED = {
    assembly_standing: "Standing space 5 net is not in Table 7.3.1.2 (waiting spaces: see 12.1.7.2 / 13.1.7.2)",
    exercise: "Exercise rooms are 50 with equipment and 15 without",
    mercantile_other: "Mercantile sales is 40, 30 or 60 depending on the floor",
    storage: "Storage is maximum probable in storage occupancies, 300 in mercantile, 500 elsewhere",
    locker: "Locker rooms are not in Table 7.3.1.2",
    parking: "Parking structures are not in Table 7.3.1.2",
    mechanical: "Mechanical rooms are not in Table 7.3.1.2",
  };


  /** NFPA 101 occupancy limits and 7.7.2 discharge share live in nfpa-limits.js (window.NfpaLimits). */
  var NFPA_OCC_GROUPS = window.NfpaLimits.GROUPS;
  var nfpaGroupLimits = window.NfpaLimits.limits;
  var nfpaChapterCite = window.NfpaLimits.chapterCite;



  var CODE_PATHS = {
    ibc: {
      id: "ibc",
      short: "IBC",
      title: "International Building Code (IBC)",
      loadTable: "IBC Table 1004.5",
      capacityRef: "IBC §1005.3",
      travelRef: "IBC 2024 Table 1017.2 travel · Table 1006.2.1 common path · 1020.5 dead ends (same values in FBC 8th and 9th Editions)",
      loadUses: IBC_LOAD_USES,
      occGroups: IBC_OCC_GROUPS,
      defaultOcc: "B",
      defaultUse: "business",
      widthNote: function (sp) {
        return sp
          ? "IBC 1005.3 (sprinklered): stairs 0.2 in/occ · other egress 0.15 in/occ"
          : "IBC 1005.3 (not sprinklered): stairs 0.3 in/occ · other egress 0.2 in/occ";
      },
    },
    nfpa101: {
      id: "nfpa101",
      short: "NFPA 101",
      title: "NFPA 101 Life Safety Code",
      loadTable: "NFPA 101 Table 7.3.1.2 (same in 2021 and 2024)",
      capacityRef: "NFPA 101 §7.3.3",
      travelRef: "NFPA 101 occupancy chapters x.2.5 and x.2.6 (Table A.7.6 values, same in 2021 and 2024)",
      loadUses: NFPA_LOAD_USES,
      occGroups: NFPA_OCC_GROUPS,
      defaultOcc: "business",
      defaultUse: "business",
      widthNote: function (sp) {
        return sp
          ? "NFPA 101 7.3.3 (sprinklered throughout): stairs 0.2 in/occ · level/ramps 0.15 in/occ"
          : "NFPA 101 7.3.3: stairs 0.3 in/occ · level components & ramps 0.2 in/occ";
      },
    },
  };

  function $(id) {
    return document.getElementById(id);
  }

  function uid() {
    return "id" + Math.random().toString(36).slice(2, 9);
  }

  function toast(msg) {
    var el = document.createElement("div");
    el.textContent = msg;
    el.style.cssText =
      "position:fixed;bottom:1.2rem;left:50%;transform:translateX(-50%);background:#0f172a;color:#fff;padding:0.65rem 1rem;border-radius:999px;font-size:0.85rem;font-weight:600;z-index:99";
    document.body.appendChild(el);
    setTimeout(function () {
      el.remove();
    }, 2600);
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function num(v, fb) {
    var n = parseFloat(v);
    return Number.isFinite(n) ? n : fb != null ? fb : 0;
  }

  function round0(n) {
    return Math.round(n);
  }

  function currentPath() {
    return CODE_PATHS[state.codePath] || null;
  }

  function loadUses() {
    var p = currentPath();
    if (p && p.id === "nfpa101" && state.ufc) return UFC_LOAD_USES.concat(p.loadUses);
    return p ? p.loadUses : IBC_LOAD_USES;
  }

  function occGroups() {
    var p = currentPath();
    return p ? p.occGroups : IBC_OCC_GROUPS;
  }

  function defaultSpace() {
    var p = currentPath();
    return {
      id: uid(),
      name: "",
      useId: p ? p.defaultUse : "business",
      areaSf: 1500,
      fixedOl: "",
    };
  }

  function defaultEgress() {
    return {
      id: uid(),
      name: "Exit 1",
      typeId: "door",
      clearWidthIn: 36,
      qty: 1,
    };
  }

  function defaultState() {
    return {
      codePath: null,
      nfpaEdition: "",
      florida: true,
      ufc: false,
      nfpaCapCat: "auto",
      singleTenant30: false,
      commonSmall50: false,
      dischStairs: "",
      dischInside: "",
      dischVestibule: false,
      dischSprk: false,
      nfpaBuilding: "new",
      projectName: "",
      buildingArea: "",
      sprinklered: "yes",
      voiceAlarm: "no", // conservative default (v1.6.0): reduced factors need voice/alarm per 907.5.2.2
      occupancyGroup: "B",
      inc10172: false,
      spaces: [],
      egress: [],
      travelActual: "",
      commonPathActual: "",
      deadEndActual: "",
      i2Condition: "", // "" = not specified (conservative 20 ft dead end)
      i2NonPatient: false,
      i3Condition: "",
    };
  }

  var state = defaultState();

  function ensureWorkbenchDefaults() {
    var p = currentPath();
    if (!p) return;
    if (p.id === "ibc" && LEGACY_OCC_MAP[state.occupancyGroup]) {
      state.occupancyGroup = LEGACY_OCC_MAP[state.occupancyGroup];
    }
    if (!state.occupancyGroup || !occGroups().some(function (g) { return g.id === state.occupancyGroup; })) {
      state.occupancyGroup = p.defaultOcc;
    }
    if (!Array.isArray(state.spaces) || !state.spaces.length) {
      state.spaces = [defaultSpace()];
    } else {
      // Remap use ids that don't exist on this path
      var uses = loadUses();
      state.spaces.forEach(function (sp) {
        if (p.id === "nfpa101") {
          if (NFPA_USE_RENAME[sp.useId]) sp.useId = NFPA_USE_RENAME[sp.useId];
          if (NFPA_USE_RETIRED[sp.useId]) {
            state.useNotes = (state.useNotes || []).concat([(sp.name || "A space") + ": " + NFPA_USE_RETIRED[sp.useId] + ". Pick the use again."]);
            sp.useId = "fixed";
          }
        }
        if (!uses.some(function (u) { return u.id === sp.useId; })) {
          sp.useId = p.defaultUse;
        }
      });
    }
    if (!Array.isArray(state.egress) || !state.egress.length) {
      state.egress = [
        defaultEgress(),
        Object.assign(defaultEgress(), { name: "Exit 2", clearWidthIn: 36 }),
      ];
    }
  }

  function loadFactor(useId) {
    var uses = loadUses();
    return (
      uses.find(function (u) {
        return u.id === useId;
      }) || uses[0]
    );
  }

  function occGroup(id) {
    var groups = occGroups();
    return (
      groups.find(function (g) {
        return g.id === id;
      }) || groups[0]
    );
  }

  /** NFPA 101 Table 7.3.3.1 capacity factors (same in the 2021 and 2024 editions). Area: board and care, health care
   *  (sprinklered or not), high-hazard contents, all others. There is no sprinkler reduction for "all others". */
  function nfpaCategory() {
    var c = state.nfpaCapCat;
    if (c === "board_care" || c === "high_hazard") return c;
    return state.occupancyGroup === "health_care" ? "health_care" : "all_others";
  }
  function nfpaWidthFactors(sp) {
    var cat = nfpaCategory();
    var t = { board_care: [0.4, 0.2, "Board and care"], high_hazard: [0.7, 0.4, "High-hazard contents"], all_others: [0.3, 0.2, "All others"] }[cat];
    if (cat === "health_care") t = sp ? [0.3, 0.2, "Health care, sprinklered"] : [0.6, 0.5, "Health care, nonsprinklered"];
    return {
      stair: t[0], other: t[1], wideStair: t[0] === 0.3,
      label: "NFPA 101 Table 7.3.3.1 (" + t[2] + "): stairs " + t[0] + " in/person · level components and ramps " + t[1] + " in/person" +
        (t[0] === 0.3 ? ". Stairs wider than 44 in. use 7.3.3.2: C = 146.7 + (Wn − 44) / 0.218." : ""),
    };
  }

  function widthFactors(sprinklered) {
    var sp = sprinklered === "yes";
    var p = currentPath();
    if (p && p.id === "nfpa101") return nfpaWidthFactors(sp);
    if (p && p.id === "ibc" && window.EgressRules) {
      // IBC 2024 1005.3.1 / 1005.3.2: reduced factors not for Group H or I-2, and only with sprinklers + voice/alarm.
      return window.EgressRules.ibcWidthFactors({ sprinklered: sprinklered, voiceAlarm: state.voiceAlarm, group: state.occupancyGroup });
    }
    return {
      stair: sp ? 0.2 : 0.3,
      other: sp ? 0.15 : 0.2,
      label: p ? p.widthNote(sp) : "",
    };
  }

  function spaceOl(sp) {
    var fixed = num(sp.fixedOl, 0);
    if (sp.useId === "ufc_locker") {
      var la = num(sp.areaSf, 0);
      return round0(Math.max(fixed, la > 0 ? la / 50 : 0));
    }
    var use = loadFactor(sp.useId);
    if (use && use.perUnit && num(sp.units, 0) > 0) {
      var ar = num(sp.areaSf, 0);
      return round0(num(sp.units, 0) * use.perUnit + (use.factor && ar > 0 ? ar / use.factor : 0));
    }
    if (fixed > 0) return round0(fixed);
    if (!use.factor || use.basis === "fixed") return 0;
    var area = num(sp.areaSf, 0);
    if (area <= 0) return 0;
    return round0(area / use.factor);
  }

  function totalLoad() {
    return state.spaces.reduce(function (s, sp) {
      return s + spaceOl(sp);
    }, 0);
  }

  function egressCapacity(eg, factors) {
    var type =
      EGRESS_TYPES.find(function (t) {
        return t.id === eg.typeId;
      }) || EGRESS_TYPES[0];
    var factor = type.kind === "stair" ? factors.stair : factors.other;
    var w = Math.max(0, num(eg.clearWidthIn, 0));
    var q = Math.max(1, round0(num(eg.qty, 1)));
    if (w <= 0) return { factor: factor, capacity: 0 };
    if (type.kind === "stair" && factors.wideStair && w > 44) {
      return { factor: factor, capacity: (window.EgressRules ? window.EgressRules.nfpaWideStairCapacity(w) : Math.round(146.7 + (w - 44) / 0.218)) * q, wide: true };
    }
    return { factor: factor, capacity: Math.floor(w / factor) * q };
  }

  function totalCapacity(factors) {
    return state.egress.reduce(function (s, eg) {
      return s + egressCapacity(eg, factors).capacity;
    }, 0);
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) { /* ignore */ }
    publishAtriumHandoff();
  }

  function publishAtriumHandoff() {
    if (typeof window.__atriumOnEgress !== "function") return;
    if (!state.codePath) return;
    var factors = widthFactors(state.sprinklered);
    var exits = state.egress.map(function (eg) {
      var cap = egressCapacity(eg, factors);
      return {
        id: eg.id,
        name: eg.name,
        clearWidth_m: num(eg.clearWidthIn, 0) * 0.0254 * Math.max(1, round0(num(eg.qty, 1))),
        capacity: cap.capacity,
      };
    });
    window.__atriumOnEgress({
      projectName: state.projectName,
      codePath: state.codePath,
      totalOccupantLoad: totalLoad(),
      totalExitWidth_m: exits.reduce(function (sum, item) {
        return sum + item.clearWidth_m;
      }, 0),
      spaces: state.spaces.map(function (sp) {
        return { id: sp.id, name: sp.name, occupantLoad: spaceOl(sp) };
      }),
      exits: exits,
    });
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (!d || typeof d !== "object") return;
      state = Object.assign(defaultState(), d);
      // migrate old codeBasis → codePath
      if (!state.codePath && d.codeBasis) {
        if (String(d.codeBasis).indexOf("nfpa") >= 0) state.codePath = "nfpa101";
        else state.codePath = "ibc";
      }
      if (state.codePath && !CODE_PATHS[state.codePath]) state.codePath = null;
      if (state.codePath === "ibc" && LEGACY_OCC_MAP[state.occupancyGroup]) {
        if (state.occupancyGroup === "I-2/I-3") state.groupMigratedFrom = "I-2/I-3";
        state.occupancyGroup = LEGACY_OCC_MAP[state.occupancyGroup];
      }
    } catch (_) { /* ignore */ }
  }

  function useOptionsHtml(selected) {
    return loadUses()
      .map(function (u) {
        return (
          '<option value="' +
          u.id +
          '"' +
          (u.id === selected ? " selected" : "") +
          ">" +
          escapeHtml(u.label) +
          "</option>"
        );
      })
      .join("");
  }

  function egressTypeOptions(selected) {
    return EGRESS_TYPES.map(function (t) {
      return (
        '<option value="' +
        t.id +
        '"' +
        (t.id === selected ? " selected" : "") +
        ">" +
        escapeHtml(t.label) +
        "</option>"
      );
    }).join("");
  }

  function renderSpaces() {
    var body = $("spaceBody");
    if (!body) return;
    body.innerHTML = state.spaces
      .map(function (sp) {
        var ol = spaceOl(sp);
        return (
          '<tr data-space="' +
          sp.id +
          '">' +
          '<td><input data-f="name" type="text" value="' +
          escapeHtml(sp.name) +
          '" placeholder="Room name" /></td>' +
          '<td><select data-f="useId">' +
          useOptionsHtml(sp.useId) +
          "</select></td>" +
          '<td class="num"><input class="num-in" data-f="areaSf" type="number" min="0" step="1" value="' +
          (sp.areaSf != null ? sp.areaSf : "") +
          '" /></td>' +
          (function () {
            var u = loadFactor(sp.useId);
            if (u && u.perUnit) {
              return '<td class="num"><input class="num-in" data-f="units" type="number" min="0" step="1" value="' + (sp.units != null ? sp.units : "") + '" placeholder="' + u.unitLabel + '" title="Number of ' + u.unitLabel + '" /></td>';
            }
            return '<td class="num"><input class="num-in" data-f="fixedOl" type="number" min="0" step="1" value="' + (sp.fixedOl != null ? sp.fixedOl : "") + '" placeholder="—" /></td>';
          })() +
          '<td class="num"><strong>' +
          ol +
          "</strong></td>" +
          '<td><button type="button" class="ghost icon-btn" data-del-space="' +
          sp.id +
          '">×</button></td>' +
          "</tr>"
        );
      })
      .join("");
  }

  function renderEgress(factors) {
    var body = $("egressBody");
    if (!body) return;
    body.innerHTML = state.egress
      .map(function (eg) {
        var c = egressCapacity(eg, factors);
        return (
          '<tr data-egress="' +
          eg.id +
          '">' +
          '<td><input data-f="name" type="text" value="' +
          escapeHtml(eg.name) +
          '" /></td>' +
          '<td><select data-f="typeId">' +
          egressTypeOptions(eg.typeId) +
          "</select></td>" +
          '<td class="num"><input class="num-in" data-f="clearWidthIn" type="number" min="0" step="0.5" value="' +
          (eg.clearWidthIn != null ? eg.clearWidthIn : "") +
          '" /></td>' +
          '<td class="num"><input class="num-in" data-f="qty" type="number" min="1" step="1" value="' +
          (eg.qty != null ? eg.qty : 1) +
          '" /></td>' +
          '<td class="num">' +
          c.factor.toFixed(2) +
          "</td>" +
          '<td class="num"><strong>' +
          c.capacity +
          "</strong></td>" +
          '<td><button type="button" class="ghost icon-btn" data-del-egress="' +
          eg.id +
          '">×</button></td>' +
          "</tr>"
        );
      })
      .join("");
  }

  /**
   * IBC 2024 Table 1006.3.3 minimum exits, 1005.3 required width (rounded up to the whole inch) and the 1005.5
   * loss-of-one-exit check. IBC path only; see assets/egress-rules.js.
   */
  function exitModel(p, load, factors) {
    var R = window.EgressRules;
    if (R && p && p.id === "nfpa101") {
      var cnt = 0;
      state.egress.forEach(function (eg) {
        if (eg.typeId === "corridor" || num(eg.clearWidthIn, 0) <= 0) return;
        cnt += Math.max(1, round0(num(eg.qty, 1)));
      });
      var narrow = state.egress.filter(function (eg) { return eg.typeId !== "door" && num(eg.clearWidthIn, 0) > 0 && num(eg.clearWidthIn, 0) < 36; })
        .map(function (eg) { return eg.name || "a component"; });
      var corrNarrow = state.occupancyGroup === "business" ? state.egress.filter(function (eg) { return eg.typeId === "corridor" && num(eg.clearWidthIn, 0) > 0 && num(eg.clearWidthIn, 0) < 44; })
        .map(function (eg) { return eg.name || "a corridor"; }) : [];
      var req = R.minExitsIbc(load); // NFPA 101 7.4.1.2: 2, then 3 over 500, 4 over 1,000 (same steps)
      if (existingBuilding() && state.occupancyGroup === "business") req = Math.min(req, 2); // 39.2.4.1 (2021 and 2024): 2 per story, 7.4.1.2 steps not used
      return { applies: true, nfpa: true, required: req, provided: cnt, countOk: load > 0 ? cnt >= req : null, narrow: narrow, corrNarrow: corrNarrow, load: load,
        widthOther: R.requiredWidthIn(load, factors.other), widthStair: R.requiredWidthIn(load, factors.stair), loss: { pass: null } };
    }
    if (!R || !p || p.id !== "ibc") return { applies: false };
    var units = [];
    state.egress.forEach(function (eg) {
      if (eg.typeId === "corridor") return;
      var w = num(eg.clearWidthIn, 0);
      if (w <= 0) return;
      var q = Math.max(1, round0(num(eg.qty, 1)));
      var per = egressCapacity(Object.assign({}, eg, { qty: 1 }), factors).capacity;
      for (var i = 0; i < q; i++) units.push({ name: (eg.name || "exit") + (q > 1 ? " #" + (i + 1) : ""), capacity: per });
    });
    var required = R.minExitsIbc(load);
    var provided = units.length;
    return {
      applies: true,
      required: required,
      provided: provided,
      countOk: load > 0 ? provided >= required : null,
      widthOther: R.requiredWidthIn(load, factors.other),
      widthStair: R.requiredWidthIn(load, factors.stair),
      loss: R.lossOfOneExit(units, load),
    };
  }

  function exitCheckHtml(m) {
    var x = m.exits;
    if (!x || !x.applies) return "Exit count checks run on the IBC and NFPA 101 paths.";
    if (!(m.load > 0)) return "Enter spaces to get the required number of exits (IBC 2024 Table 1006.3.3).";
    var f = m.factors;
    var lines = [];
    if (x.nfpa) {
      var exB = existingBuilding() && state.occupancyGroup === "business";
      if (exB) lines.push("<strong>Existing business building (NFPA 101 Chapter 39, read from both the 2021 and 2024 editions; the numbers are the same).</strong> The 300 ft travel limit needs an approved, <em>supervised</em> sprinkler system (39.2.6.3).");
      lines.push("Minimum exits per story (" + (exB ? "NFPA 101 39.2.4.1, two exits on every story" : "NFPA 101 7.4.1.2") + ", " + m.load + " occupants): <strong data-x=\"req\">" + x.required + "</strong> · provided <strong data-x=\"prov\">" + x.provided + "</strong> → <strong data-x=\"count\">" + (x.countOk ? "PASS" : "FAIL") + "</strong>");
      lines.push("Required width (7.3.3): other components " + m.load + " × " + f.other.toFixed(2) + " = " + x.widthOther.exact + " in · stairs " + m.load + " × " + f.stair.toFixed(2) + " = " + x.widthStair.exact + " in (rounded up to the whole inch: " + x.widthOther.roundedUp + " in / " + x.widthStair.roundedUp + " in)");
      lines.push("Use each story's own occupant load for its exit count, and do not reduce the number of exits in the direction of travel (7.4.1.4). Single exits, existing-building counts and remoteness are not evaluated.");
      lines.push(x.narrow.length ? "<strong>Below 36 in.</strong> (7.3.4.1): " + x.narrow.map(escapeHtml).join(", ") + ". Allowed only for existing exit access (28 in., 7.3.4.1.2) or exit access serving 6 people or fewer within 50 ft (18 in. at and below 38 in. high, 28 in. above, 7.3.4.1.1). Doors follow 7.2.1.2." : "Minimum width (7.3.4.1): 36 in. except doors, assembly aisles and industrial equipment access; 28 in. for existing exit access.");
      if (state.occupancyGroup === "business" && exB) {
        lines.push(x.corrNarrow.length ? "<strong>Corridor under 44 in.</strong> (39.2.3.2): " + x.corrNarrow.map(escapeHtml).join(", ") + ". A corridor or passageway serving an occupant load of 50 or more needs at least 44 in. clear." : "Corridors serving an occupant load of 50 or more need at least 44 in. clear (39.2.3.2, 2021 and 2024).");
        lines.push("Two separate exits are needed on every story and must be reachable from every part of the story (39.2.4.1). Single exit is allowed only for: a room or area under 100 persons with a direct exit to the outside and 100 ft or less of travel, stairs 15 ft or less in height and enclosed (39.2.4.3); a building of three stories or fewer and 30 persons or fewer per story with a direct exit outside, 100 ft or less to the outside and an enclosed stair serving no other story (39.2.4.4); a mezzanine within the common path limit of 75 ft, or 100 ft sprinklered (39.2.4.5); a single-tenant space or building of two stories or fewer, sprinklered throughout with an approved, supervised system, 100 ft or less to the outside (39.2.4.6); a single-tenant building of three stories or fewer and 15 persons or fewer per story with a supervised sprinkler system, smoke detection, building-wide notification and 100 ft or less to the outside (39.2.4.7). The app does not pass or fail these.");
        lines.push(m.load >= 1000 ? "<strong>Emergency lighting (7.9) is required</strong>: the occupant load is " + m.load + " (1,000 or more, 39.2.9.1(3))." : "Emergency lighting (7.9) is required in an existing business building of three or more stories, with 100 or more occupants above or below the level of exit discharge, with 1,000 or more total occupants, and for underground or limited-access structures (39.2.9, 2021 and 2024). The load here is under 1,000; confirm the other conditions.");
      } else if (state.occupancyGroup === "business") {
        lines.push(x.corrNarrow.length ? "<strong>Corridor under 44 in.</strong> (38.2.3.2): " + x.corrNarrow.map(escapeHtml).join(", ") + ". A corridor or passageway serving an occupant load of 50 or more needs at least 44 in. clear." : "Corridors serving an occupant load of 50 or more need at least 44 in. clear (38.2.3.2).");
        lines.push("Single exit (new business use, 38.2.4): a room or area under 100 persons (38.2.4.3), a building of three stories or fewer with 30 or fewer persons per story (38.2.4.4), a mezzanine within the common path limit (38.2.4.5), or a single-tenant space or building of two stories or fewer that is sprinklered throughout with total travel to the outside of 100 ft or less (38.2.4.6). Each has its own discharge, travel and enclosure conditions, so the app does not pass or fail them.");
        lines.push(m.load >= 300 ? "<strong>Emergency lighting (7.9) is required</strong>: the occupant load is " + m.load + " (300 or more, 38.2.9.1(3))." : "Emergency lighting (7.9) is required in a business building of three or more stories, with 50 or more occupants above or below the level of exit discharge, with 300 or more total occupants, and for underground or limited-access structures (38.2.9). The load here is under 300; confirm the other conditions. (Same in NFPA 101-2021 and -2024.)");
      }
      lines.push("A corridor's required capacity is the load using it divided by the number of exits it connects to, and not less than the required capacity of the exit it leads to (7.3.3.3).");
      return lines.join("<br>");
    }
    lines.push(
      "Minimum exits (IBC 2024 Table 1006.3.3, " + m.load + " occupants): <strong data-x=\"req\">" + x.required + "</strong> · provided <strong data-x=\"prov\">" +
        x.provided + "</strong> → <strong data-x=\"count\">" + (x.countOk ? "PASS" : "FAIL") + "</strong>"
    );
    lines.push(
      "Required width (IBC 1005.3): other components " + m.load + " × " + f.other.toFixed(2) + " = " + x.widthOther.exact +
        " in → <strong data-x=\"wOther\">" + x.widthOther.roundedUp + " in</strong> · stairs " + m.load + " × " + f.stair.toFixed(2) + " = " +
        x.widthStair.exact + " in → <strong data-x=\"wStair\">" + x.widthStair.roundedUp + " in</strong> (rounded up to the whole inch)"
    );
    var L = x.loss;
    lines.push(
      L.pass == null
        ? "Loss of one exit (IBC 1005.5): add exits to evaluate."
        : "Loss of one exit (IBC 1005.5): without the largest exit (" + escapeHtml(L.largestName) + ", " + L.largest + " occ) " +
            L.remaining + " of " + m.load + " required remain (" + (Number.isFinite(L.pct) ? L.pct.toFixed(1) : "—") +
            "%; need ≥ 50%) → <strong data-x=\"loss\">" + (L.pass ? "PASS" : "FAIL") + "</strong>"
    );
    return lines.join("<br>");
  }

  function calcModel() {
    var p = currentPath();
    var factors = widthFactors(state.sprinklered);
    var load = totalLoad();
    var cap = totalCapacity(factors);
    var margin = cap - load;
    var group = occGroup(state.occupancyGroup);
    var spKey = state.sprinklered === "yes" ? "yes" : "no";
    var isNfpa = !!(p && p.id === "nfpa101");
    var lims = isNfpa && group.ch ? nfpaGroupLimits(group, existingBuilding()) : group;
    var travelLim = lims.travel[spKey];
    var incApplied = !!(group.inc10172 && state.inc10172 && spKey === "yes");
    if (incApplied) travelLim = 400;
    var allow = {
      travel: travelLim,
      common: lims.common[spKey],
      deadEnd: lims.deadEnd[spKey],
      deadEndSource: "",
    };
    if (isNfpa && group.ch && group.id !== "business") {
      allow.travelSource = nfpaChapterCite(group, existingBuilding());
      if (group.small50) {
        if (state.commonSmall50) {
          allow.common = 75;
          allow.commonSource = "NFPA 101 " + (existingBuilding() ? "13" : "12") + ".2.5.2 (2021 and 2024): 75 ft where the common path serves not more than 50 occupants";
        } else {
          allow.commonSource = "NFPA 101 " + (existingBuilding() ? "13" : "12") + ".2.5.2 (2021 and 2024): 20 ft where the common path serves more than 50 occupants (75 ft only for 50 or fewer)";
        }
      }
      if (group.residential) allow.commonSource = "Corridor common path, from the unit or suite door to an exit; travel within a dwelling unit is not counted (30.2.5.2.3). Table A.7.6 note g.";
      if (group.detention) allow.deadEndSource = existingBuilding() ? "Existing detention (Chapter 23): no dead-end limit in Table A.7.6" : "New detention: 20 ft is the Use Condition V limit; Use Conditions II, III and IV allow 50 ft (Table A.7.6)";
      if (group.id === "health_care" && !existingBuilding()) allow.deadEndSource = "New health care must be sprinklered throughout (Chapter 18); dead end 30 ft";
      if (group.id === "industrial") allow.travelSource += ". In a one-story building, 400 ft is permitted only with a performance-based analysis (Table 40.2.6.1 note)";
      if (group.parking) allow.travelSource += ". See 42.8.2.6.2 for open parking structures";
    }
    if (p && p.id === "ibc" && window.EgressRules && window.EgressRules.deadEndIbc) {
      var de = window.EgressRules.deadEndIbc({
        group: group.id, tableValue: allow.deadEnd,
        i2Condition: state.i2Condition, i2NonPatient: state.i2NonPatient, i3Condition: state.i3Condition,
      });
      allow.deadEnd = de.limit;
      allow.deadEndSource = de.source;
    }
    if (p && p.id === "nfpa101" && group.id === "business" && existingBuilding()) {
      allow.deadEnd = 50;
      allow.deadEndSource = "NFPA 101 39.2.5.3 (existing business, 2021 and 2024): 50 ft whether or not sprinklered";
      if (state.singleTenant30) {
        allow.common = Infinity;
        allow.commonSource = "NFPA 101 39.2.5.2.2 (existing business, 2021 and 2024): no common path limit within a single tenant space of 30 persons or fewer";
      } else {
        allow.commonSource = "NFPA 101 39.2.5.2 (existing business, 2021 and 2024): 100 ft on a story sprinklered throughout (approved system), 75 ft otherwise";
      }
    } else if (p && p.id === "nfpa101" && group.id === "business" && state.singleTenant30) {
      allow.common = Math.max(allow.common || 0, 100);
      allow.commonSource = "NFPA 101 38.2.5.2.2 (2021 and 2024): 100 ft within a single tenant space of 30 persons or fewer";
    }
    var travel = num(state.travelActual, NaN);
    var common = num(state.commonPathActual, NaN);
    var dead = num(state.deadEndActual, NaN);
    var travelOk =
      !Number.isFinite(travel) || travel <= 0 ? null : allow.travel == null ? false : travel <= allow.travel;
    var commonOk =
      !Number.isFinite(common) || common <= 0 ? null : allow.common == null ? false : common <= allow.common;
    var deadOk = !Number.isFinite(dead) || dead <= 0 ? null : allow.deadEnd == null ? false : dead <= allow.deadEnd;

    var capStatus = "incomplete";
    if (load > 0 && cap > 0) capStatus = margin >= 0 ? "pass" : "fail";
    else if (load > 0 || cap > 0) capStatus = "partial";

    var exits = exitModel(p, load, factors);
    var discharge = p && p.id === "nfpa101" && window.NfpaLimits
      ? window.NfpaLimits.dischargeCheck({ edition: nfpaEdition(), vestibules: state.dischVestibule, dischargeSprinklered: state.dischSprk,
          detention: group.id === "detention", requiredStairs: state.dischStairs, insideStairs: state.dischInside })
      : null;

    return {
      path: p,
      factors: factors,
      load: load,
      cap: cap,
      margin: margin,
      group: group,
      discharge: discharge,
      allow: allow,
      incApplied: incApplied,
      travel: travel,
      common: common,
      dead: dead,
      travelOk: travelOk,
      commonOk: commonOk,
      deadOk: deadOk,
      capStatus: capStatus,
      exits: exits,
      spaces: state.spaces.map(function (sp) {
        return Object.assign({}, sp, { ol: spaceOl(sp), use: loadFactor(sp.useId) });
      }),
      egress: state.egress.map(function (eg) {
        var c = egressCapacity(eg, factors);
        var type =
          EGRESS_TYPES.find(function (t) {
            return t.id === eg.typeId;
          }) || EGRESS_TYPES[0];
        return Object.assign({}, eg, {
          capacity: c.capacity,
          factor: c.factor,
          typeLabel: type.label,
        });
      }),
    };
  }

  function showPathPick(show) {
    var pick = $("pathPick");
    var work = $("workbench");
    var actions = $("workActions");
    if (pick) {
      if (show) pick.classList.remove("hidden");
      else pick.classList.add("hidden");
    }
    if (work) {
      if (show) work.classList.add("hidden");
      else work.classList.remove("hidden");
    }
    if (actions) {
      // hide print/save until path chosen (keep portal)
      var kids = actions.querySelectorAll("button, a.btn-link");
      kids.forEach(function (el) {
        if (el.id === "btnChangePath" || el.id === "btnPrintPdf" || el.id === "btnSave" || el.id === "btnReset") {
          el.style.display = show ? "none" : "";
        }
      });
    }
    var lead = $("headerLead");
    if (lead) {
      lead.innerHTML = show
        ? "Choose a code path, then calculate <strong>occupant load</strong>, <strong>egress capacity</strong>, and travel-distance checks."
        : "Path active — factors and limits follow the selected code.";
    }
  }

  function selectPath(pathId) {
    if (!CODE_PATHS[pathId]) return;
    state.codePath = pathId;
    ensureWorkbenchDefaults();
    populateOccGroups();
    writeFormMeta();
    showPathPick(false);
    render();
    toast(CODE_PATHS[pathId].short + " path selected");
  }

  function changePath() {
    if (
      !confirm(
        "Change code path? Occupant-load use factors and travel limits will switch. Space uses that do not exist on the other path will reset."
      )
    ) {
      return;
    }
    state.codePath = null;
    showPathPick(true);
    saveState();
  }

  function populateOccGroups() {
    var occ = $("occupancyGroup");
    if (!occ) return;
    var groups = occGroups();
    occ.innerHTML = groups
      .map(function (g) {
        return (
          '<option value="' + g.id + '">' + escapeHtml(g.label) + "</option>"
        );
      })
      .join("");
    if (!groups.some(function (g) { return g.id === state.occupancyGroup; })) {
      state.occupancyGroup = groups[0].id;
    }
    occ.value = state.occupancyGroup;
    var lab = $("occupancyGroupLabel");
    var p = currentPath();
    if (lab && p) {
      lab.textContent =
        p.id === "nfpa101"
          ? "Occupancy classification (travel limits)"
          : "Primary occupancy group (travel limits)";
    }
    if ($("inc10172Field")) $("inc10172Field").hidden = !(p && p.id === "ibc");
    var gId = state.occupancyGroup;
    if ($("i2ConditionField")) $("i2ConditionField").hidden = !(p && p.id === "ibc" && gId === "I-2");
    if ($("i3ConditionField")) $("i3ConditionField").hidden = !(p && p.id === "ibc" && gId === "I-3");
    if ($("voiceAlarmField")) $("voiceAlarmField").hidden = !(p && p.id === "ibc");
  }

  /** Edition in use: the user's choice, else the date-based suggestion (9th Edition / NFPA 101-2024 starts 12/31/2026). */
  function existingBuilding() { return state.nfpaBuilding === "existing"; }
  function lim(v) { return v === Infinity ? "no limit" : v + " ft"; }

  function nfpaEdition() {
    if (state.nfpaEdition === "2021" || state.nfpaEdition === "2024") return state.nfpaEdition;
    return window.FloridaEdits ? window.FloridaEdits.suggestEdition(new Date()) : "2021";
  }

  function floridaModel(m) {
    if (!window.FloridaEdits || !state.codePath || state.codePath !== "nfpa101" || state.florida === false) return null;
    return window.FloridaEdits.applicable({ edition: nfpaEdition(), group: m.group.id, load: m.load });
  }

  function floridaHtml(f, forPrint) {
    if (!f) return "";
    var ed = f.edition;
    var rows = f.items.map(function (it) {
      var tag = it.status === "TRIGGERED" ? " <strong>(applies at this occupant load)</strong>" : it.status === "BELOW" ? " (below the load threshold)" : "";
      return "<li><strong>" + escapeHtml(it.sec) + " " + escapeHtml(it.topic) + "</strong>" + tag + ": " + escapeHtml(it.text) +
        (it.detail ? " " + escapeHtml(it.detail) : "") + "</li>";
    }).join("");
    return (forPrint ? "<h2>" : '<h3 class="subhead">') + "Florida amendments, FFPC " + ed.ffpc + " Edition (NFPA 101-" + ed.nfpa + ", effective " + ed.effective + ")" +
      (forPrint ? "</h2>" : "</h3>") + "<ul class=\"notes\">" + rows + "</ul>" +
      "<p class=\"hint\">Source: " + escapeHtml(ed.file) + " (Toolshed code library). Only the Florida wording is shown; check the NFPA 101 base text and the full amendment file for the edition adopted on the project.</p>";
  }

  function dischargeHtml(d) {
    if (!d) return "";
    if (d.ok === null) return "Up to " + Math.round(d.share * 100) + "% of the required exit stairs may discharge through the level of discharge. " + escapeHtml(d.cite) + ". Enter the stair counts to check.";
    return "<strong>" + (d.ok ? "PASS" : "FAIL") + "</strong>: " + d.inside + " of " + d.required + " required exit stairs discharge through the level of discharge; " +
      d.allowed + " allowed (" + Math.round(d.share * 100) + "%). " + escapeHtml(d.cite) + ".";
  }

  function render() {
    if (!state.codePath) {
      showPathPick(true);
      saveState();
      return;
    }
    showPathPick(false);
    ensureWorkbenchDefaults();

    var m = calcModel();
    var p = m.path;
    if ($("i2ConditionField")) $("i2ConditionField").hidden = !(p && p.id === "ibc" && m.group.id === "I-2");
    if ($("i3ConditionField")) $("i3ConditionField").hidden = !(p && p.id === "ibc" && m.group.id === "I-3");

    if ($("pathBanner") && p) {
      $("pathBanner").innerHTML =
        '<span><span class="path-tag">' +
        escapeHtml(p.short) +
        "</span> " +
        escapeHtml(p.title) +
        " · Load: " +
        escapeHtml(p.loadTable) +
        " · Capacity: " +
        escapeHtml(p.capacityRef) +
        (p.id === "nfpa101" ? " · Edition: " + nfpaEdition() + (state.florida !== false ? " + Florida (FFPC " + (nfpaEdition() === "2024" ? "9th" : "8th") + ")" : "") : "") +
        "</span>";
    }
    var isN = !!(p && p.id === "nfpa101");
    if ($("editionField")) $("editionField").hidden = !isN;
    if ($("floridaField")) $("floridaField").hidden = !isN;
    if ($("ufcField")) $("ufcField").hidden = !isN;
    if ($("capCatField")) $("capCatField").hidden = !isN;
    if ($("tenantField")) $("tenantField").hidden = !(isN && state.occupancyGroup === "business");
    if ($("buildingField")) $("buildingField").hidden = !isN;
    if ($("dischargeField")) $("dischargeField").hidden = !isN;
    if ($("small50Field")) $("small50Field").hidden = !(isN && state.occupancyGroup === "assembly");
    if ($("editionSub") && isN) {
      var sugg = window.FloridaEdits ? window.FloridaEdits.suggestEdition(new Date()) : "2021";
      $("editionSub").textContent = (state.nfpaEdition ? "Chosen by you." : "Suggested from today's date (" + sugg + "). Change it to match the building permit.") +
        " The FFPC applies the new edition to buildings whose building permit is issued on or after its effective date (F.S. 633.208(4)); many fire departments use the permit application date to match the Florida Building Code.";
    }
    var fl = floridaModel(m);
    var ufcWarn = "";
    if (state.ufc && p && p.id === "nfpa101") {
      var over = state.spaces.filter(function (sp) { var ar = num(sp.areaSf, 0); return ar > 0 && spaceOl(sp) > ar / 7 + 1e-9; });
      ufcWarn = '<div class="callout info"><strong>DoD facility (UFC 3-600-01 Table 10-1 factors in use).</strong> UFC 10-3 caps a space or facility at 1 person per 7 sq ft net or the egress capacity, whichever is less.' +
        (over.length ? '<br><strong>Over the 1 per 7 sq ft cap:</strong> ' + over.map(function (sp) { return escapeHtml(sp.name || "A space") + " (" + spaceOl(sp) + " persons in " + sp.areaSf + " sq ft)"; }).join("; ") + ". Use the lower number or confirm the area is not net floor space." : "") +
        "<br>Source: UFC 3-600-01 Change 6 (kept in the Toolshed code library). The 2026 UFS 3-600-01 is informational and lists tornado shelters at 5 net; the UFC says 7 net." + "</div>";
    }
    if ($("floridaBox")) $("floridaBox").innerHTML = ufcWarn + floridaHtml(fl, false) + (state.useNotes && state.useNotes.length ? '<div class="callout warn"><strong>Uses changed with the Table 7.3.1.2 update:</strong><ul class="notes">' + state.useNotes.map(function (n) { return "<li>" + escapeHtml(n) + "</li>"; }).join("") + "</ul></div>" : "");

    if ($("sprinklerHint") && p) {
      $("sprinklerHint").textContent = m.factors.label || p.widthNote(state.sprinklered === "yes");
    }

    if ($("mLoad")) $("mLoad").textContent = String(m.load);
    if ($("mCap")) $("mCap").textContent = String(m.cap);
    if ($("mMargin")) {
      $("mMargin").textContent = (m.margin >= 0 ? "+" : "") + m.margin;
    }
    var statusEl = $("mStatus");
    var sub = $("mStatusSub");
    var metric = statusEl && statusEl.closest(".metric");
    if (metric) metric.classList.remove("ok", "bad", "warn");
    if (statusEl) {
      if (m.capStatus === "pass") {
        statusEl.textContent = "PASS";
        if (sub) sub.textContent = "Capacity ≥ load";
        if (metric) metric.classList.add("ok");
      } else if (m.capStatus === "fail") {
        statusEl.textContent = "FAIL";
        if (sub) sub.textContent = "Need more egress width";
        if (metric) metric.classList.add("bad");
      } else if (m.capStatus === "partial") {
        statusEl.textContent = "—";
        if (sub) sub.textContent = "Complete both tables";
        if (metric) metric.classList.add("warn");
      } else {
        statusEl.textContent = "—";
        if (sub) sub.textContent = "Enter spaces & exits";
      }
    }

    if ($("spaceTotalHint")) {
      $("spaceTotalHint").textContent =
        "Total occupant load = " +
        m.load +
        " persons · factors from " +
        (p ? p.loadTable : "code") +
        ".";
    }
    if ($("egressTotalHint")) {
      $("egressTotalHint").textContent =
        "Total egress capacity = " + m.cap + " persons · " + m.factors.label;
    }

    if ($("dischargeResult")) {
      $("dischargeResult").innerHTML = m.discharge ? dischargeHtml(m.discharge) : "—";
      $("dischargeResult").className = "callout " + (m.discharge && m.discharge.ok === false ? "warn" : "info");
    }
    if ($("allowBox")) {
      $("allowBox").innerHTML =
        (m.allow.travel == null
          ? "Travel: <strong>Not permitted without sprinklers</strong>"
          : "Travel ≤ <strong>" + m.allow.travel + " ft</strong>") +
        (m.incApplied ? " (1017.2.2)" : "") +
        (m.allow.common == null
          ? " · Common path: <strong>Not permitted without sprinklers</strong>"
          : " · Common path ≤ <strong>" + lim(m.allow.common) + "</strong>") +
        (m.allow.deadEnd == null
          ? " · Dead-end: <strong>Not permitted without sprinklers</strong>"
          : " · Dead-end ≤ <strong>" + lim(m.allow.deadEnd) + "</strong>") +
        "<br><span class='sub' style='margin:0'>" +
        escapeHtml(m.group.label) +
        (state.sprinklered === "yes" ? " · sprinklered" : " · nonsprinklered") +
        " · " +
        (p ? escapeHtml(p.travelRef) : "") +
        "</span>" +
        (m.allow.travelSource ? "<br><span class='sub' id='travelSource' style='margin:0'>Basis: " + escapeHtml(m.allow.travelSource) + "</span>" : "") +
        (m.allow.commonSource ? "<br><span class='sub' id='commonSource' style='margin:0'>Common path: " + escapeHtml(m.allow.commonSource) + "</span>" : "") +
        (m.allow.deadEndSource
          ? "<br><span class='sub' id='deadEndSource' style='margin:0'>Dead end: " + escapeHtml(m.allow.deadEndSource) + "</span>"
          : "") +
        (state.groupMigratedFrom
          ? "<br><span class='sub' id='groupMigrationNote' style='margin:0'>Saved group " + escapeHtml(state.groupMigratedFrom) +
            " was mapped to I-2 (conservative: no reduced width factors, 75 ft common path). Choose I-3 if this is a detention occupancy.</span>"
          : "");
    }

    var tr = $("travelResult");
    if (tr) {
      var bits = [];
      if (m.travelOk === true)
        bits.push("Travel distance OK (" + m.travel + " ≤ " + m.allow.travel + " ft)");
      if (m.travelOk === false)
        bits.push(
          m.allow.travel == null
            ? "Occupancy not permitted without sprinklers (IBC Table 1017.2)"
            : "Travel distance EXCEEDS limit (" + m.travel + " > " + m.allow.travel + " ft)"
        );
      if (m.commonOk === true)
        bits.push("Common path OK (" + m.common + " ≤ " + lim(m.allow.common) + ")");
      if (m.commonOk === false)
        bits.push(
          m.allow.common == null
            ? "Common path not permitted without sprinklers (IBC Table 1006.2.1)"
            : "Common path EXCEEDS limit (" + m.common + " > " + m.allow.common + " ft)"
        );
      if (m.deadOk === true)
        bits.push("Dead-end OK (" + m.dead + " ≤ " + lim(m.allow.deadEnd) + ")");
      if (m.deadOk === false)
        bits.push(
          (m.allow.deadEnd == null ? "Dead-end: not permitted without sprinklers" : "Dead-end EXCEEDS limit (" + m.dead + " > " + m.allow.deadEnd + " ft)")
        );
      if (!bits.length) {
        tr.className = "callout info";
        tr.textContent =
          "Optional: enter measured/design distances to compare against the limits for this code path.";
      } else {
        var anyFail =
          m.travelOk === false || m.commonOk === false || m.deadOk === false;
        tr.className = "callout " + (anyFail ? "bad" : "ok");
        tr.innerHTML = bits.map(escapeHtml).join("<br>");
      }
    }

    if ($("factorBox")) {
      $("factorBox").textContent = m.factors.label;
    }

    if ($("summaryBox")) {
      var statusClass =
        m.capStatus === "pass" ? "pass" : m.capStatus === "fail" ? "fail" : "";
      var statusText =
        m.capStatus === "pass"
          ? "PASS — capacity ≥ occupant load"
          : m.capStatus === "fail"
            ? "FAIL — capacity short by " + Math.abs(m.margin) + " persons"
            : "Incomplete — add spaces and egress components";
      $("summaryBox").innerHTML =
        '<div class="row"><span>Code path</span><strong>' +
        escapeHtml(p ? p.short : "—") +
        "</strong></div>" +
        '<div class="row"><span>Project</span><strong>' +
        escapeHtml(state.projectName || "—") +
        "</strong></div>" +
        '<div class="row"><span>Area / story</span><strong>' +
        escapeHtml(state.buildingArea || "—") +
        "</strong></div>" +
        '<div class="row"><span>Occupancy</span><strong>' +
        escapeHtml(m.group.label) +
        "</strong></div>" +
        '<div class="row"><span>Sprinklered</span><strong>' +
        (state.sprinklered === "yes" ? "Yes (NFPA 13)" : "No") +
        "</strong></div>" +
        '<div class="row"><span>Total occupant load</span><strong>' +
        m.load +
        "</strong></div>" +
        '<div class="row"><span>Total egress capacity</span><strong>' +
        m.cap +
        "</strong></div>" +
        '<div class="row"><span>Margin</span><strong>' +
        (m.margin >= 0 ? "+" : "") +
        m.margin +
        "</strong></div>" +
        '<div class="row"><span>Result</span><strong class="' +
        statusClass +
        '">' +
        statusText +
        "</strong></div>" +
        (m.exits.applies && m.load > 0
          ? '<div class="row"><span>Exits required / provided</span><strong id="sumExits" class="' +
            (m.exits.countOk ? "pass" : "fail") + '">' + m.exits.required + " / " + m.exits.provided + "</strong></div>" +
            (m.exits.nfpa ? "" : '<div class="row"><span>Loss of one exit (1005.5)</span><strong id="sumLoss" class="' +
            (m.exits.loss.pass ? "pass" : "fail") + '">' + (m.exits.loss.pass == null ? "—" : m.exits.loss.pass ? "PASS" : "FAIL") + "</strong></div>")
          : "");
    }

    var xc = $("exitCheck");
    if (xc) {
      xc.innerHTML = exitCheckHtml(m);
      var xbad = m.exits.applies && m.load > 0 && (m.exits.countOk === false || m.exits.loss.pass === false);
      var xok = m.exits.applies && m.load > 0 && m.exits.countOk && (m.exits.nfpa || m.exits.loss.pass === true);
      xc.className = "callout " + (xbad ? "bad" : xok ? "ok" : "info");
    }

    renderSpaces();
    renderEgress(m.factors);

    if ($("printBody")) $("printBody").innerHTML = packageHtml(m, false);
    if ($("reportLogoPrint") && window.FireToolshedLogo) {
      $("reportLogoPrint").innerHTML = window.FireToolshedLogo.reportHeaderHtml({
        maxHeight: 52,
      });
    }

    saveState();
  }

  function readSpaceRow(tr) {
    var id = tr.getAttribute("data-space");
    var sp = state.spaces.find(function (s) {
      return s.id === id;
    });
    if (!sp) return;
    var name = tr.querySelector('[data-f="name"]');
    var useId = tr.querySelector('[data-f="useId"]');
    var area = tr.querySelector('[data-f="areaSf"]');
    var fixed = tr.querySelector('[data-f="fixedOl"]');
    if (name) sp.name = name.value;
    if (useId) sp.useId = useId.value;
    if (area) sp.areaSf = area.value === "" ? "" : num(area.value, 0);
    if (fixed) sp.fixedOl = fixed.value === "" ? "" : fixed.value;
    var units = tr.querySelector('[data-f="units"]');
    if (units) sp.units = units.value === "" ? "" : units.value;
  }

  function readEgressRow(tr) {
    var id = tr.getAttribute("data-egress");
    var eg = state.egress.find(function (s) {
      return s.id === id;
    });
    if (!eg) return;
    var name = tr.querySelector('[data-f="name"]');
    var typeId = tr.querySelector('[data-f="typeId"]');
    var w = tr.querySelector('[data-f="clearWidthIn"]');
    var q = tr.querySelector('[data-f="qty"]');
    if (name) eg.name = name.value;
    if (typeId) eg.typeId = typeId.value;
    if (w) eg.clearWidthIn = num(w.value, 0);
    if (q) eg.qty = Math.max(1, round0(num(q.value, 1)));
  }

  function readFormMeta() {
    state.projectName = ($("projectName") && $("projectName").value.trim()) || "";
    state.buildingArea = ($("buildingArea") && $("buildingArea").value.trim()) || "";
    state.sprinklered = ($("sprinklered") && $("sprinklered").value) || "yes";
    state.voiceAlarm = ($("voiceAlarm") && $("voiceAlarm").value) || "no";
    var prevGroup = state.occupancyGroup;
    state.occupancyGroup =
      ($("occupancyGroup") && $("occupancyGroup").value) || state.occupancyGroup;
    if (state.groupMigratedFrom && state.occupancyGroup !== prevGroup) delete state.groupMigratedFrom;
    state.inc10172 = !!($("inc10172") && $("inc10172").checked);
    state.travelActual = ($("travelActual") && $("travelActual").value) || "";
    state.commonPathActual =
      ($("commonPathActual") && $("commonPathActual").value) || "";
    state.deadEndActual = ($("deadEndActual") && $("deadEndActual").value) || "";
    state.i2Condition = ($("i2Condition") && $("i2Condition").value) || "";
    state.i2NonPatient = !!($("i2NonPatient") && $("i2NonPatient").checked);
    state.i3Condition = ($("i3Condition") && $("i3Condition").value) || "";
    if ($("nfpaEdition") && $("nfpaEdition").value) state.nfpaEdition = $("nfpaEdition").value;
    if ($("floridaOn")) state.florida = !!$("floridaOn").checked;
    if ($("ufcOn")) state.ufc = !!$("ufcOn").checked;
    if ($("nfpaCapCat") && $("nfpaCapCat").value) state.nfpaCapCat = $("nfpaCapCat").value;
    if ($("singleTenant30")) state.singleTenant30 = !!$("singleTenant30").checked;
    if ($("commonSmall50")) state.commonSmall50 = !!$("commonSmall50").checked;
    if ($("dischStairs")) state.dischStairs = $("dischStairs").value;
    if ($("dischInside")) state.dischInside = $("dischInside").value;
    if ($("dischVestibule")) state.dischVestibule = !!$("dischVestibule").checked;
    if ($("dischSprk")) state.dischSprk = !!$("dischSprk").checked;
    if ($("nfpaBuilding") && $("nfpaBuilding").value) state.nfpaBuilding = $("nfpaBuilding").value;
  }

  function writeFormMeta() {
    if ($("projectName")) $("projectName").value = state.projectName;
    if ($("buildingArea")) $("buildingArea").value = state.buildingArea;
    if ($("sprinklered")) $("sprinklered").value = state.sprinklered;
    if ($("voiceAlarm")) $("voiceAlarm").value = state.voiceAlarm === "yes" ? "yes" : "no";
    if ($("inc10172")) $("inc10172").checked = !!state.inc10172;
    if ($("occupancyGroup")) $("occupancyGroup").value = state.occupancyGroup;
    if ($("travelActual")) $("travelActual").value = state.travelActual;
    if ($("commonPathActual")) $("commonPathActual").value = state.commonPathActual;
    if ($("deadEndActual")) $("deadEndActual").value = state.deadEndActual;
    if ($("nfpaEdition")) $("nfpaEdition").value = nfpaEdition();
    if ($("floridaOn")) $("floridaOn").checked = state.florida !== false;
    if ($("ufcOn")) $("ufcOn").checked = !!state.ufc;
    if ($("nfpaCapCat")) $("nfpaCapCat").value = state.nfpaCapCat || "auto";
    if ($("singleTenant30")) $("singleTenant30").checked = !!state.singleTenant30;
    if ($("commonSmall50")) $("commonSmall50").checked = !!state.commonSmall50;
    if ($("dischStairs")) $("dischStairs").value = state.dischStairs || "";
    if ($("dischInside")) $("dischInside").value = state.dischInside || "";
    if ($("dischVestibule")) $("dischVestibule").checked = !!state.dischVestibule;
    if ($("dischSprk")) $("dischSprk").checked = !!state.dischSprk;
    if ($("nfpaBuilding")) $("nfpaBuilding").value = state.nfpaBuilding === "existing" ? "existing" : "new";
    if ($("i2Condition")) $("i2Condition").value = state.i2Condition || "";
    if ($("i2NonPatient")) $("i2NonPatient").checked = !!state.i2NonPatient;
    if ($("i3Condition")) $("i3Condition").value = state.i3Condition || "";
  }

  function packageHtml(m, includeLogo) {
    var logo =
      includeLogo && window.FireToolshedLogo
        ? window.FireToolshedLogo.reportHeaderHtml({ maxHeight: 52 })
        : "";
    var p = m.path;
    var spaceRows = m.spaces
      .map(function (sp) {
        return (
          "<tr><td>" +
          escapeHtml(sp.name || "—") +
          "</td><td>" +
          escapeHtml(sp.use.label) +
          "</td><td style='text-align:right'>" +
          (sp.areaSf !== "" ? sp.areaSf : "—") +
          "</td><td style='text-align:right'>" +
          (sp.use && sp.use.perUnit ? (num(sp.units, 0) > 0 ? sp.units + " " + sp.use.unitLabel : "—") : sp.fixedOl !== "" ? sp.fixedOl : "—") +
          "</td><td style='text-align:right'>" +
          sp.ol +
          "</td></tr>"
        );
      })
      .join("");
    var egRows = m.egress
      .map(function (eg) {
        return (
          "<tr><td>" +
          escapeHtml(eg.name || "—") +
          "</td><td>" +
          escapeHtml(eg.typeLabel) +
          "</td><td style='text-align:right'>" +
          eg.clearWidthIn +
          "</td><td style='text-align:right'>" +
          eg.qty +
          "</td><td style='text-align:right'>" +
          eg.factor.toFixed(2) +
          "</td><td style='text-align:right'>" +
          eg.capacity +
          "</td></tr>"
        );
      })
      .join("");
    var status =
      m.capStatus === "pass"
        ? "PASS — capacity ≥ load"
        : m.capStatus === "fail"
          ? "FAIL — short by " + Math.abs(m.margin) + " persons"
          : "Incomplete";
    return (
      logo +
      "<h1>Occupant Load &amp; Egress Capacity</h1>" +
      "<p><strong>Code path:</strong> " +
      escapeHtml(p ? p.title : "—") +
      " · Load: " +
      escapeHtml(p ? p.loadTable : "—") +
      " · Capacity: " +
      escapeHtml(p ? p.capacityRef : "—") +
      "<br><strong>Project:</strong> " +
      escapeHtml(state.projectName || "—") +
      " · <strong>Area:</strong> " +
      escapeHtml(state.buildingArea || "—") +
      "<br><strong>Occupancy:</strong> " +
      escapeHtml(m.group.label) +
      " · <strong>Sprinklered:</strong> " +
      (state.sprinklered === "yes" ? "Yes" : "No") +
      "</p>" +
      "<p><strong>Total occupant load:</strong> " +
      m.load +
      " · <strong>Egress capacity:</strong> " +
      m.cap +
      " · <strong>Margin:</strong> " +
      (m.margin >= 0 ? "+" : "") +
      m.margin +
      "<br><strong>Result:</strong> " +
      status +
      "</p>" +
      "<p style='font-size:0.9rem'>" +
      escapeHtml(m.factors.label) +
      "</p>" +
      "<h2>Spaces</h2>" +
      "<table style='width:100%;border-collapse:collapse;font-size:0.9rem'><thead><tr>" +
      "<th style='text-align:left;border-bottom:1px solid #e2e8f0'>Space</th>" +
      "<th style='text-align:left;border-bottom:1px solid #e2e8f0'>Use</th>" +
      "<th style='text-align:right;border-bottom:1px solid #e2e8f0'>Area</th>" +
      "<th style='text-align:right;border-bottom:1px solid #e2e8f0'>Fixed</th>" +
      "<th style='text-align:right;border-bottom:1px solid #e2e8f0'>OL</th></tr></thead><tbody>" +
      spaceRows +
      "</tbody></table>" +
      "<h2>Egress components</h2>" +
      "<table style='width:100%;border-collapse:collapse;font-size:0.9rem'><thead><tr>" +
      "<th style='text-align:left;border-bottom:1px solid #e2e8f0'>ID</th>" +
      "<th style='text-align:left;border-bottom:1px solid #e2e8f0'>Type</th>" +
      "<th style='text-align:right;border-bottom:1px solid #e2e8f0'>Width</th>" +
      "<th style='text-align:right;border-bottom:1px solid #e2e8f0'>Qty</th>" +
      "<th style='text-align:right;border-bottom:1px solid #e2e8f0'>Factor</th>" +
      "<th style='text-align:right;border-bottom:1px solid #e2e8f0'>Cap.</th></tr></thead><tbody>" +
      egRows +
      "</tbody></table>" +
      (m.exits && m.exits.applies ? "<h2>Number of exits &amp; distribution</h2><p>" + exitCheckHtml(m) + "</p>" : "") +
      (m.discharge && m.discharge.ok !== null ? "<h2>Exit discharge (NFPA 101 7.7.2)</h2><p>" + dischargeHtml(m.discharge) + "</p>" : "") +
      "<h2>" + (p && p.id === "nfpa101" ? "Travel limits (NFPA 101-" + nfpaEdition() + ", " + (existingBuilding() ? "existing" : "new") + " building)" : "Travel limits (IBC 2024 screening)") + "</h2>" +
      "<p>Allowable — Travel " +
      (m.allow.travel == null ? "not permitted without sprinklers" : m.allow.travel + " ft") +
      (m.incApplied ? " (IBC 1017.2.2)" : "") +
      " · Common path " +
      (m.allow.common == null ? "not permitted without sprinklers" : lim(m.allow.common)) +
      " · Dead-end " +
      (m.allow.deadEnd == null ? "not permitted without sprinklers" : lim(m.allow.deadEnd)) +
      (m.allow.travelSource ? "<br>Basis: " + escapeHtml(m.allow.travelSource) : "") +
      (m.allow.commonSource ? "<br>Common path basis: " + escapeHtml(m.allow.commonSource) : "") + (m.allow.deadEndSource ? "<br>Dead-end basis: " + escapeHtml(m.allow.deadEndSource) : "") +
      "<br>Entered — Travel " +
      (Number.isFinite(m.travel) ? m.travel + " ft" : "—") +
      " · Common " +
      (Number.isFinite(m.common) ? m.common + " ft" : "—") +
      " · Dead-end " +
      (Number.isFinite(m.dead) ? m.dead + " ft" : "—") +
      "</p>" +
      floridaHtml(floridaModel(m), true) +
      "<p style='color:#64748b;font-size:0.85rem'>Fire Toolshed · Occupant Load &amp; Egress Capacity v" +
      APP_VERSION +
      " · Preliminary only · " +
      escapeHtml(new Date().toLocaleString()) +
      "</p>"
    );
  }

  function printCss() {
    return (
      "@page{size:letter;margin:0.55in 0.6in}" +
      "body{font-family:system-ui,sans-serif;color:#0f172a;line-height:1.45;margin:0}" +
      "h1{font-size:1.3rem;margin:0 0 0.4rem}h2{font-size:1.05rem;margin:0.9rem 0 0.35rem}" +
      "table{width:100%;border-collapse:collapse}th,td{padding:0.3rem;border-bottom:1px solid #e2e8f0}"
    );
  }

  function printToPdf() {
    if (!state.codePath) {
      toast("Select IBC or NFPA 101 path first");
      return;
    }
    readFormMeta();
    render();
    var m = calcModel();
    var boot =
      "window.onload=function(){var done=false;function closeMe(){if(done)return;done=true;try{window.close();}catch(e){}}" +
      "window.addEventListener('afterprint',closeMe);" +
      "setTimeout(function(){try{window.focus();window.print();}catch(e){}setTimeout(closeMe,50);},250);};";
    var html =
      "<!DOCTYPE html><html><head><meta charset='utf-8'><title>Egress Capacity</title><style>" +
      printCss() +
      "</style></head><body>" +
      packageHtml(m, true) +
      "<script>" +
      boot +
      "<\/script></body></html>";
    var w = window.open("", "_blank");
    if (!w) {
      toast("Popup blocked — using page print");
      window.print();
      return;
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
    try {
      w.addEventListener("beforeunload", function () {
        try {
          window.focus();
        } catch (e) { /* ignore */ }
      });
    } catch (e) { /* ignore */ }
    toast("Print dialog: Save as PDF — Cancel returns here");
  }

  function saveReport() {
    if (!state.codePath) {
      toast("Select IBC or NFPA 101 path first");
      return;
    }
    readFormMeta();
    render();
    var m = calcModel();
    var name =
      (state.projectName || "occupant-egress").replace(/[^\w\-]+/g, "_").slice(0, 40) ||
      "occupant-egress";
    var html =
      "<!DOCTYPE html><html><head><meta charset='utf-8'><title>Egress Capacity</title><style>" +
      printCss() +
      "</style></head><body>" +
      packageHtml(m, true) +
      "</body></html>";
    var blob = new Blob([html], { type: "text/html;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name + "_egress-capacity.html";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 400);
    toast("Saved HTML report");
  }

  function bind() {
    $("pickIbc") &&
      $("pickIbc").addEventListener("click", function () {
        selectPath("ibc");
      });
    $("pickNfpa") &&
      $("pickNfpa").addEventListener("click", function () {
        selectPath("nfpa101");
      });
    $("btnChangePath") && $("btnChangePath").addEventListener("click", changePath);

    ["projectName", "buildingArea", "sprinklered", "voiceAlarm", "occupancyGroup", "inc10172", "i2Condition", "i2NonPatient", "i3Condition", "travelActual", "commonPathActual", "deadEndActual", "nfpaEdition", "floridaOn", "ufcOn", "nfpaCapCat", "singleTenant30", "nfpaBuilding", "commonSmall50", "dischStairs", "dischInside", "dischVestibule", "dischSprk"].forEach(
      function (id) {
        var el = $(id);
        if (!el) return;
        el.addEventListener("input", function () {
          readFormMeta();
          render();
        });
        el.addEventListener("change", function () {
          readFormMeta();
          render();
        });
      }
    );

    $("btnAddSpace") &&
      $("btnAddSpace").addEventListener("click", function () {
        state.spaces.push(defaultSpace());
        render();
      });
    $("btnAddEgress") &&
      $("btnAddEgress").addEventListener("click", function () {
        state.egress.push(defaultEgress());
        render();
      });

    document.addEventListener("input", function (e) {
      var t = e.target;
      if (!t) return;
      var sp = t.closest && t.closest("tr[data-space]");
      var eg = t.closest && t.closest("tr[data-egress]");
      if (sp) {
        readSpaceRow(sp);
        render();
      } else if (eg) {
        readEgressRow(eg);
        render();
      }
    });
    document.addEventListener("change", function (e) {
      var t = e.target;
      if (!t) return;
      var sp = t.closest && t.closest("tr[data-space]");
      var eg = t.closest && t.closest("tr[data-egress]");
      if (sp) {
        readSpaceRow(sp);
        render();
      } else if (eg) {
        readEgressRow(eg);
        render();
      }
    });
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (!t) return;
      var ds = t.getAttribute && t.getAttribute("data-del-space");
      var de = t.getAttribute && t.getAttribute("data-del-egress");
      if (ds) {
        if (state.spaces.length <= 1) {
          toast("Keep at least one space");
          return;
        }
        state.spaces = state.spaces.filter(function (s) {
          return s.id !== ds;
        });
        render();
      }
      if (de) {
        if (state.egress.length <= 1) {
          toast("Keep at least one egress component");
          return;
        }
        state.egress = state.egress.filter(function (s) {
          return s.id !== de;
        });
        render();
      }
    });

    window.addEventListener("atrium-egress-ready", publishAtriumHandoff);
    $("btnPrintPdf") && $("btnPrintPdf").addEventListener("click", printToPdf);
    $("btnSave") && $("btnSave").addEventListener("click", saveReport);
    $("btnReset") &&
      $("btnReset").addEventListener("click", function () {
        if (!confirm("Reset form and return to code path selection?")) return;
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch (_) { /* ignore */ }
        state = defaultState();
        writeFormMeta();
        showPathPick(true);
        saveState();
      });
  }

  function init() {
    loadState();
    bind();
    if ($("appVersion")) $("appVersion").textContent = "Version " + APP_VERSION;
    if (window.FireToolshedLogo) {
      window.FireToolshedLogo.bindControls({
        selectId: "reportLogoSource",
        fileId: "reportLogoFile",
        previewId: "reportLogoPreview",
        fileWrapId: "reportLogoFileWrap",
        onChange: function () {
          if (state.codePath) render();
        },
      });
    }
    if (state.codePath && CODE_PATHS[state.codePath]) {
      ensureWorkbenchDefaults();
      populateOccGroups();
      writeFormMeta();
      showPathPick(false);
      render();
    } else {
      state.codePath = null;
      showPathPick(true);
      saveState();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
