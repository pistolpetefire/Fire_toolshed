(function () {
  "use strict";
  var KEY = "firePumpSizer.extras.v1";
  var FIELDS = [
    ["leakageGpm", "Normal system leakage (gpm)", ""], ["kFactor", "Smallest sprinkler K-factor", ""], ["minSprinklerPsi", "Minimum sprinkler pressure (psi)", ""], ["staticSuctionPsi", "Static suction pressure (psi)", ""],
    ["nozzleIn", "Test nozzle diameter (in)", ""], ["nozzlePsi", "Pitot pressure at the nozzle (psi)", ""], ["meterMaxGpm", "Flow meter maximum (gpm), if a meter is used", ""],
    ["siteElevFt", "Site elevation above sea level (ft)", ""], ["waterTempF", "Design water temperature (F)", "60"], ["staticHeadFt", "Water low level above pump centerline (ft, negative for lift)", ""],
    ["suctionLossPsi", "Suction piping friction loss at 150% (psi)", ""], ["npshrFt", "NPSH required at 150% (ft, from the pump curve)", ""], ["marginFt", "NPSH margin (ft)", "5"]
  ];
  var st = {};
  try { st = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { st = {}; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function badge(s) { var c = s === "PASS" ? "#1a7f37" : s === "FAIL" ? "#b42318" : "#b45309"; return '<strong style="color:' + c + '">' + s + "</strong>"; }
  function block(title, r) {
    var h = "<h3 style='margin:.8rem 0 .2rem'>" + title + " " + badge(r.status) + "</h3>";
    if (r.need) h += "<p class='tiny'>Needs: " + r.need.map(esc).join("; ") + ".</p>";
    return h;
  }
  function run() {
    var X = window.PumpExtras; if (!X) return;
    var q = Number(($("ratedGPM") || {}).value), churn = Number(($("churnPSIIn") || {}).value) || Number(($("ratedPSI") || {}).value) * 1.4;
    var s = {}; FIELDS.forEach(function (f) { s[f[0]] = st[f[0]] !== undefined ? st[f[0]] : f[2]; });
    var j = X.jockey({ leakageGpm: s.leakageGpm, kFactor: s.kFactor, minSprinklerPsi: s.minSprinklerPsi, firePumpChurnPsi: churn, staticSuctionPsi: s.staticSuctionPsi });
    var t = X.testing({ ratedGpm: q, nozzleIn: s.nozzleIn, nozzlePsi: s.nozzlePsi, meterMaxGpm: s.meterMaxGpm });
    var n = X.npsh({ siteElevFt: s.siteElevFt, waterTempF: s.waterTempF, staticHeadFt: s.staticHeadFt, suctionLossPsi: s.suctionLossPsi, npshrFt: s.npshrFt, marginFt: s.marginFt });
    var h = block("Jockey pump", j);
    if (j.oneSprinklerGpm != null) h += "<p>One sprinkler flows " + j.oneSprinklerGpm + " gpm. " + esc(j.recommendation) + "</p>";
    if (j.settings) h += "<p class='tiny'>" + esc(j.settings.note) + "</p>";
    (j.notes || []).forEach(function (x) { h += "<p class='tiny'>" + esc(x) + "</p>"; });
    h += block("Test header or flow meter (150% of rated = " + (t.q150 || "?") + " gpm)", t);
    (t.notes || []).forEach(function (x) { h += "<p class='tiny'>" + esc(x) + "</p>"; });
    h += block("NPSH", n);
    if (n.npshaFt != null) h += "<p>Available " + n.npshaFt + " ft = atmospheric " + n.atmosphericFt + " + static " + n.staticFt + " - vapor " + n.vaporFt + " - friction " + n.frictionFt + ".</p>";
    (n.notes || []).forEach(function (x) { h += "<p class='tiny'>" + esc(x) + "</p>"; });
    $("pumpExtrasOut").innerHTML = h;
  }
  function init() {
    var host = $("pumpExtrasFields"); if (!host) return;
    host.innerHTML = FIELDS.map(function (f) { return '<label class="tiny" style="display:flex;flex-direction:column;gap:2px">' + esc(f[1]) + '<input type="number" step="any" class="engineering-input" data-x="' + f[0] + '" value="' + esc(st[f[0]] !== undefined ? st[f[0]] : f[2]) + '"></label>'; }).join("");
    host.querySelectorAll("input").forEach(function (i) { i.addEventListener("input", function () { st[i.dataset.x] = i.value; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} run(); }); });
    ["ratedGPM", "ratedPSI", "churnPSIIn"].forEach(function (id) { var e = $(id); if (e) e.addEventListener("input", run); });
    run();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
