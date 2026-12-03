/* Printouts and saved reports go to clients: no links or addresses back to this site.
 * Screen use is unchanged; links are removed only while printing and restored afterwards. */
(function () {
  "use strict";
  if (window.__printClean) return;
  window.__printClean = true;

  var style = document.createElement("style");
  // An empty bottom-left margin box replaces the browser's own page-address footer where supported (Chrome, Edge).
  style.textContent = '@page { @bottom-left { content: ""; } }' +
    "@media print { .noprint, aside.noprint { display: none !important; } }";
  var head = document.head || document.documentElement;
  head.insertBefore(style, head.firstChild); // first, so a page's own @page rules still win

  var removed = [];
  function isOwnSite(a) {
    var raw = a.getAttribute("href");
    if (!raw || raw.charAt(0) === "#" || /^(blob|data|mailto|tel):/i.test(raw)) return false;
    if (/github\.io\/Fire_toolshed/i.test(a.href)) return true;
    return !/^(https?:)?\/\//i.test(raw) && !/^javascript:/i.test(raw);
  }
  window.addEventListener("beforeprint", function () {
    Array.prototype.forEach.call(document.querySelectorAll("a[href], area[href]"), function (a) {
      if (!isOwnSite(a)) return;
      removed.push([a, a.getAttribute("href")]);
      a.removeAttribute("href");
    });
  });
  window.addEventListener("afterprint", function () {
    removed.forEach(function (r) { r[0].setAttribute("href", r[1]); });
    removed = [];
  });
})();
