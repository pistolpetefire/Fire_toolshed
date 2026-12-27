function calc() {
  var cls = document.getElementById("cls").value;
  var n = +document.getElementById("nSP").value;
  var sprink = document.getElementById("sprink").value === "yes";
  var h = +document.getElementById("height").value;
  var d = +document.getElementById("diam").value;
  var L = +document.getElementById("length").value;
  var C = +document.getElementById("cFactor").value;
  if (!Number.isInteger(n) || n < 1) { alert("Number of standpipes must be a whole number ≥ 1."); return; }
  if (h < 0 || L < 0 || d <= 0) { alert("Height, length, and diameter must be positive."); return; }
  var ed = document.getElementById("edition").value;
  var dm = StandpipeRules.demand({ edition: ed, cls: cls, n: n, sprinklered: sprink,
    over80k: document.getElementById("over80k").checked, horizontal3: document.getElementById("horiz3").checked });
  var flow = dm.flow, residual = dm.residual, flowNote = dm.flowNote, residualNote = dm.residualNote;
  var garage = document.getElementById("flGarage").checked;
  var garageNote = garage ? (ed === "2024" ? StandpipeRules.GARAGE_NOTE : "Florida, FFPC 8th Edition: no Florida parking structure standpipe rule; the Class I requirement in NFPA 101 42.8.3.5.2 starts with the 9th Edition.") : "";
  if (garage && ed === "2024" && cls === "II") garageNote += " A Class II system does not meet it.";
  var elev = h * 0.433;
  // Hazen-Williams friction loss (psi/ft)
  var pPerFt = 4.52 * Math.pow(flow, 1.85) / (Math.pow(C, 1.85) * Math.pow(d, 4.87));
  var fric = pPerFt * L;
  var base = residual + elev + fric;
  var html = "<p class='note'><strong>Calculated to " + StandpipeRules.SEC[dm.edition].label + ".</strong></p>" +
    (garageNote ? "<p class='note'>" + garageNote + "</p>" : "") +
    "<strong>Pressure required at top outlet:</strong> <span class='good'>" + residual + " psi</span><br>" +
    "<small>" + residualNote + "</small><br><br>" +
    "<strong>Required flow:</strong> " + flow + " gpm<br>" +
    "<small>" + flowNote + "</small><br><br>" +
    "<strong>Elevation pressure:</strong> " + elev.toFixed(1) + " psi<br>" +
    "<small>0.433 psi/ft × height</small><br><br>" +
    "<strong>Friction loss:</strong> " + fric.toFixed(1) + " psi (" + pPerFt.toFixed(3) + " psi/ft)<br>" +
    "<small>Hazen-Williams: p = 4.52 × Q<sup>1.85</sup> / (C<sup>1.85</sup> × d<sup>4.87</sup>) × L </small><br><br>" +
    "<strong>Pressure required at base:</strong> <span class='good'>" + base.toFixed(1) + " psi</span><br>" +
    "<small>Residual + elevation + friction, so the top outlet gets the residual pressure</small><br>" +
    "<em>Provide at least " + base.toFixed(1) + " psi at the base so the top outlet has " + residual + " psi residual.</em>";
  document.getElementById("results").style.display = "block";
  document.getElementById("results").innerHTML = html;
  window.lastResult = { flow: flow, residual: residual, base: base, elev: elev, fric: fric, pPerFt: pPerFt, d: d, L: L, C: C, flowNote: flowNote, residualNote: residualNote, cls: cls, n: n, sprink: sprink, h: h, edition: dm.edition, garageNote: garageNote };
}
function printReport() {
  if (!window.lastResult) { alert("Calculate first"); return; }
  var r = window.lastResult;
  var lab = StandpipeRules.SEC[r.edition].label;
  var body = "<h2>Standpipe Calculation, " + lab + "</h2>" +
    "<p>Residual pressure and flow from " + lab + "; friction by the Hazen-Williams formula.</p>" +
    (r.garageNote ? "<p>" + r.garageNote + "</p>" : "") +
    "<table>" +
    "<tr><th>Item</th><th>Value</th><th>Reference</th></tr>" +
    "<tr><td>Class</td><td>" + r.cls + "</td><td>—</td></tr>" +
    "<tr><td>Number of standpipes</td><td>" + r.n + "</td><td>—</td></tr>" +
    "<tr><td>Building sprinklered</td><td>" + (r.sprink ? "Yes" : "No") + "</td><td>Sets the flow cap</td></tr>" +
    "<tr><td>Height to top outlet</td><td>" + r.h + " ft</td><td>—</td></tr>" +
    "<tr><td>Pressure required at top outlet</td><td>" + r.residual + " psi</td><td>" + r.residualNote + "</td></tr>" +
    "<tr><td>Required flow</td><td>" + r.flow + " gpm</td><td>" + r.flowNote + "</td></tr>" +
    "<tr><td>Elevation pressure</td><td>" + r.elev.toFixed(1) + " psi</td><td>0.433 psi/ft × height</td></tr>" +
    "<tr><td>Friction loss</td><td>" + r.fric.toFixed(1) + " psi (" + r.pPerFt.toFixed(3) + " psi/ft)</td><td>Hazen-Williams</td></tr>" +
    "<tr><td>Pipe</td><td>" + r.d + " in Ø, " + r.L + " ft, C=" + r.C + "</td><td>C-factor per system type (wet/dry)</td></tr>" +
    "<tr><td><strong>Pressure required at base</strong></td><td><strong>" + r.base.toFixed(1) + " psi</strong></td><td>Residual + elevation + friction</td></tr>" +
    "</table>" +
    "<p>Provide at least the calculated base pressure so the most remote outlet meets the NFPA 14 residual requirement.</p>" +
    "<p><small>References: " + lab + " (residual pressure " + StandpipeRules.SEC[r.edition].residual + ", flow " + StandpipeRules.SEC[r.edition].first.replace(/\.\d+$/, "") + "). Friction by the Hazen-Williams formula.</small></p>";
  ToolshedShared.openPrint("Standpipe Calculator, " + lab, body);
}