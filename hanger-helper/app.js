/* Approximate steel pipe weights (lb/ft, water-filled) and rod sizes — verify against NFPA 13-2022 */
var PIPE = {
  "1":   { w: 2.1, rod: "3/8", maxSpace: 12 },
  "1.25":{ w: 3.0, rod: "3/8", maxSpace: 12 },
  "1.5": { w: 3.6, rod: "3/8", maxSpace: 15 },
  "2":   { w: 5.1, rod: "3/8", maxSpace: 15 },
  "2.5": { w: 7.9, rod: "3/8", maxSpace: 15 },
  "3":   { w: 10.8, rod: "3/8", maxSpace: 15 },
  "4":   { w: 16.3, rod: "3/8", maxSpace: 15 },
  "5":   { w: 23.0, rod: "1/2", maxSpace: 15 },
  "6":   { w: 31.7, rod: "1/2", maxSpace: 15 },
  "8":   { w: 50.0, rod: "1/2", maxSpace: 15 }
};

function calc() {
  var size = document.getElementById("psize").value;
  var len = +document.getElementById("runLen").value;
  var space = +document.getElementById("maxSpace").value;
  var takeoff = +document.getElementById("takeoff").value;
  if (len <= 0 || space <= 0) { alert("Length and spacing must be greater than 0."); return; }
  var info = PIPE[size] || { w: 0, rod: "—" };
  var hangers = Math.ceil(len / space) + 1;
  var span = Math.min(space, len);
  var load = 5 * info.w * span + 250;
  var spacingOk = space <= (info.maxSpace || 15);
  if (!spacingOk) { alert("Spacing exceeds typical maximum for this pipe size. Reduce spacing."); return; }
  var cut = Math.max(0, len - takeoff);
  var html = "<p class='note'><strong>Code basis:</strong> NFPA 13-2022 17.1.2(1) (5W+250), Table 17.4.2.1(a) (spacing). Verify against licensed copy.</p>" +
    "<strong>Hangers required:</strong> " + hangers + "<br>" +
    "<strong>Suggested rod size:</strong> " + info.rod + "\\\" (verify against NFPA 13)<br>" +
    "<strong>5W + 250 on span:</strong> " + load.toFixed(0) + " lb<br>" +
    "<strong>Spacing check:</strong> " + (spacingOk ? "<span class='good'>Within typical limit</span>" : "<span class='bad'>Exceeds typical max for size</span>") + "<br>" +
    "<strong>Approx. cut length:</strong> " + cut.toFixed(1) + " ft <em>(take-off assumed, confirm)</em>";
  document.getElementById("results").style.display = "block";
  document.getElementById("results").innerHTML = html;
  window.lastResult = { size: size, len: len, hangers: hangers, rod: info.rod, load: load, cut: cut };
}

function printReport() {
  if (!window.lastResult) { alert("Calculate first"); return; }
  var r = window.lastResult;
  var body = "<p>Code basis: NFPA 13-2022 Ch. 17</p><table><tr><th>Item</th><th>Value</th></tr>" +
    "<tr><td>Pipe size</td><td>" + r.size + "\\\"</td></tr>" +
    "<tr><td>Run length</td><td>" + r.len + " ft</td></tr>" +
    "<tr><td>Hangers</td><td>" + r.hangers + "</td></tr>" +
    "<tr><td>Rod size</td><td>" + r.rod + "\\\" (verify)</td></tr>" +
    "<tr><td>5W+250 load</td><td>" + r.load.toFixed(0) + " lb</td></tr>" +
    "<tr><td>Cut length</td><td>" + r.cut.toFixed(1) + " ft (assumed, confirm)</td></tr></table>";
  ToolshedShared.openPrint("Hanger & Stocklist Helper", body);
}

function showTab(tab) {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  document.querySelector(`.tab[onclick="showTab('${tab}')"]`).classList.add("active");
  document.getElementById("calc-tab").style.display = tab === "calc" ? "block" : "none";
  document.getElementById("products-tab").style.display = tab === "products" ? "block" : "none";
  if (tab === "products") filterProducts();
}

// Product reference data (subset of expanded material table — reference only)
var PRODUCTS = [
  // Viking Sprinklers
  { cat: "Sprinkler", mfr: "Viking", model: "VK100", type: "Standard Response Upright", k: "5.6 (81)", thread: "1/2\" NPT", notes: "Micromatic; glass bulb" },
  { cat: "Sprinkler", mfr: "Viking", model: "VK102", type: "Standard Response Pendent", k: "5.6 (81)", thread: "1/2\" NPT", notes: "Micromatic; glass bulb" },
  { cat: "Sprinkler", mfr: "Viking", model: "VK200", type: "Standard Response Upright", k: "8.0 (115)", thread: "3/4\" NPT", notes: "Micromatic" },
  { cat: "Sprinkler", mfr: "Viking", model: "VK500", type: "ESFR Pendent", k: "14.0 (202)", thread: "3/4\" NPT", notes: "Fusible link; storage / high challenge" },
  { cat: "Sprinkler", mfr: "Viking", model: "VK503", type: "ESFR Pendent", k: "16.8 (242)", thread: "3/4\" NPT", notes: "Fusible link" },
  // Tyco
  { cat: "Sprinkler", mfr: "Tyco / JCI", model: "TY3151 / TY-B", type: "Standard Response Upright", k: "5.6 (81)", thread: "1/2\" NPT", notes: "Glass bulb; TFP151" },
  { cat: "Sprinkler", mfr: "Tyco / JCI", model: "TY8223 / ESFR-22", type: "ESFR Pendent", k: "22.4", thread: "1\" NPT", notes: "Solder; high-piled storage; TFP321" },
  { cat: "Sprinkler", mfr: "Tyco / JCI", model: "TY7126 / ESFR-17", type: "ESFR Upright", k: "16.8", thread: "3/4\" NPT", notes: "Solder" },
  { cat: "Sprinkler", mfr: "Tyco / JCI", model: "TY9226 / ESFR-25", type: "ESFR Pendent", k: "25.2", thread: "1\" NPT", notes: "Solder" },
  // Reliable
  { cat: "Sprinkler", mfr: "Reliable", model: "RA1325 / F1-56", type: "Standard Response Upright", k: "5.6 (80)", thread: "1/2\" NPT", notes: "Model F1 series" },
  { cat: "Sprinkler", mfr: "Reliable", model: "RA1425 / F1FR56", type: "Quick Response Upright", k: "5.6 (80)", thread: "1/2\" NPT", notes: "QR series" },
  // Victaulic
  { cat: "Sprinkler", mfr: "Victaulic / Globe", model: "V2704", type: "QR Upright", k: "5.6 (81)", thread: "1/2\" NPT", notes: "FireLock series" },
  { cat: "Valve / Coupling", mfr: "Victaulic", model: "FireLock Style 009 / 009V", type: "Rigid Coupling", k: "—", thread: "Grooved", notes: "Installation-Ready; UL/FM" },
  { cat: "Valve / Coupling", mfr: "Victaulic", model: "Series 705 / 707C", type: "Butterfly Valve", k: "—", thread: "Grooved", notes: "Supervised open or closed" },
  { cat: "Hanger / Fitting", mfr: "Victaulic", model: "VicFlex AH2 series", type: "Flexible Stainless Drop", k: "—", thread: "—", notes: "Braid hose + bracket for ceiling grid" },
  { cat: "Hanger / Fitting", mfr: "Various", model: "Standard Pipe Hanger", type: "Hanger", k: "—", thread: "—", notes: "Max spacing per NFPA 13 Table 17.4.2.1(a)" },
  // Pumps
  { cat: "Pump", mfr: "Pentair Aurora", model: "Series 481 / 485 / 491", type: "Horizontal Split Case", k: "—", thread: "—", notes: "250–5000 GPM; electric or diesel; UL/FM/NFPA 20" },
  { cat: "Pump", mfr: "Pentair Fairbanks Nijhuis", model: "1800F / 2800F / 5800F", type: "Split Case", k: "—", thread: "—", notes: "250–5000 GPM; electric or diesel" },
  { cat: "Pump", mfr: "Peerless Pump", model: "Various", type: "Horizontal & Vertical", k: "—", thread: "—", notes: "UL/FM/NFPA 20" },
  // Fire Alarm (sample)
  { cat: "Fire Alarm", mfr: "Notifier / Honeywell", model: "FSP-951", type: "Addressable Photoelectric", k: "—", thread: "—", notes: "FlashScan; intelligent photo" },
  { cat: "Fire Alarm", mfr: "Notifier / Honeywell", model: "NFS2-3030", type: "Addressable FACP", k: "—", thread: "—", notes: "Large intelligent panel" },
  { cat: "Fire Alarm", mfr: "System Sensor", model: "FAAST FLEX", type: "Aspirating Smoke", k: "—", thread: "—", notes: "Air sampling early warning" }
];

function filterProducts() {
  var q = (document.getElementById("prodSearch").value || "").toLowerCase();
  var cat = document.getElementById("prodCategory").value;
  var filtered = PRODUCTS.filter(p => {
    var matchCat = !cat || p.cat === cat;
    var matchQ = !q || (p.mfr + p.model + p.type + p.notes + p.k).toLowerCase().includes(q);
    return matchCat && matchQ;
  });
  var html = "<table class='prod-table'><thead><tr><th>Category</th><th>Manufacturer</th><th>Model / SIN</th><th>Type</th><th>K-Factor</th><th>Thread / Size</th><th>Notes</th></tr></thead><tbody>";
  filtered.forEach(p => {
    html += `<tr><td>${p.cat}</td><td>${p.mfr}</td><td>${p.model}</td><td>${p.type}</td><td>${p.k}</td><td>${p.thread}</td><td>${p.notes}</td></tr>`;
  });
  html += "</tbody></table>";
  if (filtered.length === 0) html = "<p>No matches.</p>";
  document.getElementById("productTable").innerHTML = html;
}
