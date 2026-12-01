/* EnergyForward viz: "bars"
 * Horizontal bars with label, sub label, share and display value, plus an optional total row.
 *
 * props = {
 *   title:   "Optional",
 *   headers: { label, share, value }               optional column captions
 *   items:   [ { label, value, display, share, sub, tone } ]
 *   total:   { label, display, sub, share, value }  optional; share and value are optional
 *   scale:   "sum" | "max"                          optional; default "sum" when a total row is given, else "max"
 *   note:    "Optional"
 * }
 * `value` is used only for bar length. `display`, `share` and `sub` are printed exactly as given.
 */
(function () {
  "use strict";
  var NARROW_BELOW = 620;
  /* tone colors read the site tokens; the literal fallbacks keep bars visible even if no stylesheet has loaded */
  var TONES = {
    amber: "var(--ef-amber, #E7AA45)", blue: "var(--ef-blue, #5FB4E8)", muted: "var(--ef-dim, #8FA3BF)",
    green: "var(--ef-green, #5DB98A)", violet: "var(--ef-violet, #9A86E0)"
  };

  var ANON = null;   // api.anon, set on each mount; swaps counterparty names for generic labels when names are off
  function anon(text) {
    var s = String(text == null ? "" : text);
    if (ANON) { try { var r = ANON(s); if (r != null) s = String(r); } catch (e) {} }
    return s;
  }
  function rich(el, text) {
    anon(text).split(/\*\*(.+?)\*\*/g).forEach(function (part, i) {
      if (!part) return;
      if (i % 2) { var b = document.createElement("strong"); b.textContent = part; el.appendChild(b); }
      else el.appendChild(document.createTextNode(part));
    });
    return el;
  }
  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null && text !== "") rich(e, text);
    return e;
  }
  function has(v) { return v != null && String(v).trim() !== ""; }
  function num(v) { var x = typeof v === "number" ? v : parseFloat(v); return isFinite(x) && x > 0 ? x : 0; }
  function reduced() { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }

  window.EFViz = window.EFViz || {};
  window.EFViz["bars"] = function (el, props, api) {
    props = props || {};
    api = api || {};
    ANON = typeof api.anon === "function" ? api.anon : null;
    var items = (Array.isArray(props.items) ? props.items : []).filter(Boolean);
    var total = props.total || null;
    var headers = props.headers || null;

    var sum = 0, max = 0;
    items.forEach(function (it) { var v = num(it.value); sum += v; max = Math.max(max, v); });
    var scale = props.scale === "sum" || props.scale === "max" ? props.scale : (total ? "sum" : "max");
    var denom = scale === "sum" ? (total && num(total.value) ? num(total.value) : sum) : max;
    var hasShare = items.some(function (it) { return has(it.share); }) || !!(total && has(total.share));
    var longest = 0;
    items.concat(total ? [total] : []).forEach(function (it) { if (has(it.display)) longest = Math.max(longest, String(it.display).length); });
    var longSub = 0;
    items.forEach(function (it) { if (has(it.sub)) longSub = Math.max(longSub, String(it.sub).length); });

    el.textContent = "";
    var root = h("figure", "efv efv-bars");
    if (!hasShare) root.classList.add("efv-bars-noshare");
    if (longest > 9) root.classList.add("efv-bars-longval");
    if (has(props.title)) root.appendChild(h("figcaption", "efv-title", props.title));

    var list = h("ul", "efv-bars-list");
    if (headers && (has(headers.label) || has(headers.share) || has(headers.value))) {
      var head = h("li", "efv-bars-row efv-bars-head");
      head.setAttribute("aria-hidden", "true");
      head.appendChild(h("span", "efv-bars-label", headers.label || ""));
      head.appendChild(h("span", "efv-bars-track-head", headers.share || ""));
      if (hasShare) head.appendChild(h("span", "efv-bars-share"));
      head.appendChild(h("span", "efv-bars-value", headers.value || ""));
      list.appendChild(head);
    }

    function row(it, isTotal) {
      var li = h("li", "efv-bars-row" + (isTotal ? " efv-bars-total" : ""));
      var tone = TONES[it.tone] ? it.tone : "amber";
      li.classList.add("efv-tone-" + tone);
      var label = h("div", "efv-bars-label");
      label.appendChild(h("span", "efv-bars-name", it.label));
      if (has(it.sub)) label.appendChild(h("span", "efv-bars-sub", it.sub));
      li.appendChild(label);
      var track = h("div", "efv-bars-track");
      track.setAttribute("aria-hidden", "true");
      var fill = h("span", "efv-bars-fill");
      var pct = isTotal ? 100 : (denom ? Math.max(0, Math.min(100, (num(it.value) / denom) * 100)) : 0);
      fill.style.setProperty("--efv-w", pct.toFixed(2) + "%");
      fill.style.background = TONES[tone];
      track.style.background = "rgba(143, 163, 191, .17)";
      track.appendChild(fill);
      li.appendChild(track);
      if (hasShare) li.appendChild(h("div", "efv-bars-share", has(it.share) ? it.share : ""));
      li.appendChild(h("div", "efv-bars-value", has(it.display) ? it.display : ""));
      return li;
    }
    items.forEach(function (it) { list.appendChild(row(it, false)); });
    if (total) list.appendChild(row(total, true));
    root.appendChild(list);
    if (has(props.note)) root.appendChild(h("p", "efv-note", props.note));
    el.appendChild(root);

    function size() {
      var W = root.clientWidth;
      if (!W) return;
      // long sub labels need the full width sooner
      root.setAttribute("data-w", W < (longSub > 90 ? 820 : NARROW_BELOW) ? "narrow" : "wide");
    }
    size();
    var ro = null;
    if ("ResizeObserver" in window) { ro = new ResizeObserver(size); ro.observe(root); }

    /* grow the bars the first time the chart is seen */
    var io = null;
    function show() { root.classList.add("efv-in"); if (io) { io.disconnect(); io = null; } }
    if (reduced() || !("IntersectionObserver" in window)) show();
    else {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) show(); });
      }, { threshold: 0.05 });
      io.observe(root);
    }

    return {
      destroy: function () { if (ro) ro.disconnect(); if (io) io.disconnect(); el.textContent = ""; }
    };
  };
})();
