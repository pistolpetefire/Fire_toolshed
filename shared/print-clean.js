/* Printouts and saved reports go to clients: no links and no web addresses, ours or anyone else's.
 * Screen use is unchanged; the page is cleaned only while printing and restored afterwards.
 * Report windows and saved HTML / Word reports are cleaned as they are written. */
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

  var ADDRESS = /(?:https?:\/\/|www\.)[^\s<>"')\]]*[^\s<>"')\].,;:]|[\w.-]*github\.io[^\s<>"')\]]*/gi;

  function stripHtml(html) {
    // Even-numbered pieces are text; odd-numbered pieces are tags, scripts and styles.
    return String(html).split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<[^>]*>)/i).map(function (part, i) {
      if (i % 2 === 0) return part.replace(ADDRESS, "");
      if (!/^<(a|area)\b/i.test(part)) return part;
      return part.replace(/\s(?:xlink:)?href\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
    }).join("");
  }

  var undo = [];
  function clean() {
    if (undo.length) return;
    Array.prototype.forEach.call(document.querySelectorAll("a, area"), function (a) {
      ["href", "xlink:href"].forEach(function (name) {
        var value = a.getAttribute(name);
        if (value === null) return;
        a.removeAttribute(name);
        undo.push(function () { a.setAttribute(name, value); });
      });
    });
    if (!document.body) return;
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      if (/^(SCRIPT|STYLE|TEXTAREA)$/.test(node.parentNode.nodeName)) continue;
      var before = node.nodeValue;
      var after = before.replace(ADDRESS, "");
      if (after === before) continue;
      node.nodeValue = after;
      undo.push((function (n, v) { return function () { n.nodeValue = v; }; })(node, before));
    }
  }
  function restore() {
    undo.forEach(function (f) { f(); });
    undo = [];
  }
  window.addEventListener("beforeprint", clean);
  window.addEventListener("afterprint", restore);

  // Report windows: clean what gets written into them.
  var open = window.open;
  window.open = function () {
    var w = open.apply(window, arguments);
    try {
      var doc = w.document;
      var write = doc.write;
      doc.write = function () { return write.call(doc, stripHtml(Array.prototype.join.call(arguments, ""))); };
    } catch (e) { /* another site's window (code lookup): nothing is written into it */ }
    return w;
  };

  // Saved HTML / Word reports are built as files.
  var NativeBlob = window.Blob;
  window.Blob = class extends NativeBlob {
    constructor(parts, options) {
      if (options && /text\/html|msword/i.test(options.type || "")) {
        parts = [stripHtml(Array.prototype.join.call(parts, ""))];
      }
      super(parts, options);
    }
    static [Symbol.hasInstance](value) { return value instanceof NativeBlob; }
  };
})();
