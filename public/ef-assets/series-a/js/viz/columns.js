/* EnergyForward viz: "columns"
 * Grouped vertical columns with value labels, a legend and a y axis.
 *
 * props = {
 *   title:   "Optional",
 *   y_label: "MW",
 *   series:  [ { name, tone } ],
 *   groups:  [ { label, values: [ { series, value, display } ] } ],
 *   y_max:   number                                 optional; top of the axis. Default: a round number above the data
 *   note:    "Optional"
 * }
 * `value` sets column height only. `display` is printed exactly as given above the column.
 * Axis ticks are round scale marks, not data.
 */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  /* tone colors read the site tokens; the literal fallbacks keep the chart visible even if no stylesheet has loaded */
  var TONES = {
    amber: "var(--ef-amber, #E7AA45)", blue: "var(--ef-blue, #5FB4E8)", muted: "var(--ef-dim, #8FA3BF)",
    green: "var(--ef-green, #5DB98A)", violet: "var(--ef-violet, #9A86E0)"
  };
  var INK = { text: "var(--ef-text, #F2F2F2)", muted: "var(--ef-muted, #B8C4D6)", dim: "var(--ef-dim, #8FA3BF)", line: "var(--ef-line, rgba(143, 163, 191, .22))", base: "var(--ef-line-strong, rgba(143, 163, 191, .42))" };
  function paint(node, prop, value) { node.style.setProperty(prop, value); return node; }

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
  function sv(tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function has(v) { return v != null && String(v).trim() !== ""; }
  function plain(v) { return anon(v).replace(/\*\*/g, ""); }
  function num(v) { var x = typeof v === "number" ? v : parseFloat(v); return isFinite(x) ? x : null; }
  function reduced() { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }

  function niceStep(raw) {
    if (!(raw > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var f = raw / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  }
  function fmtTick(v, step) {
    var st = String(+step.toPrecision(6)), dot = st.indexOf(".");
    var dec = dot < 0 ? 0 : Math.min(6, st.length - dot - 1);
    var parts = v.toFixed(dec).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }
  function wrap(text, maxChars) {
    var words = plain(text).split(/\s+/), lines = [], cur = "";
    words.forEach(function (w) {
      if (!cur) cur = w;
      else if ((cur + " " + w).length <= maxChars) cur += " " + w;
      else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    return lines.slice(0, 3);
  }

  window.EFViz = window.EFViz || {};
  window.EFViz["columns"] = function (el, props, api) {
    props = props || {};
    api = api || {};
    ANON = typeof api.anon === "function" ? api.anon : null;
    var groups = (Array.isArray(props.groups) ? props.groups : []).filter(Boolean);
    var series = (Array.isArray(props.series) ? props.series : []).filter(Boolean).map(function (s) {
      return typeof s === "string" ? { name: s } : s;
    });
    // any series named only inside a group is still drawn
    groups.forEach(function (g) {
      (g.values || []).forEach(function (v) {
        if (v && has(v.series) && !series.some(function (s) { return s.name === v.series; })) series.push({ name: v.series });
      });
    });
    if (!series.length) series.push({ name: "" });
    var toneCycle = ["amber", "blue", "muted", "green", "violet"];
    series.forEach(function (s, i) { s._tone = TONES[s.tone] ? s.tone : toneCycle[i % toneCycle.length]; });

    function valueOf(g, s, si) {
      var vals = g.values || [];
      for (var i = 0; i < vals.length; i++) if (vals[i] && vals[i].series === s.name) return vals[i];
      // tolerate values given without a series name: match by position
      return vals[si] && !has(vals[si].series) ? vals[si] : null;
    }

    var dataMax = 0, longest = 1;
    groups.forEach(function (g) {
      series.forEach(function (s, si) {
        var v = valueOf(g, s, si);
        if (!v) return;
        var x = num(v.value);
        if (x != null) dataMax = Math.max(dataMax, x);
        if (has(v.display)) longest = Math.max(longest, String(v.display).length);
      });
    });
    var step = niceStep((num(props.y_max) || dataMax || 1) / 4);
    var yMax = num(props.y_max) > 0 ? num(props.y_max) : Math.max(step, Math.ceil((dataMax * 1.04) / step) * step);
    var ticks = [];
    for (var t = 0; t <= yMax + step * 1e-6; t += step) ticks.push(t);

    el.textContent = "";
    var root = h("figure", "efv efv-cols");
    if (has(props.title)) root.appendChild(h("figcaption", "efv-title", props.title));
    var scroller = h("div", "efv-cols-scroll");
    var svg = sv("svg", { "class": "efv-cols-svg", "aria-hidden": "true", focusable: "false" });
    scroller.appendChild(svg);
    root.appendChild(scroller);

    /* legend: each entry is a toggle that brings one series forward */
    var focusSeries = -1, hoverSeries = -1;
    var legendBtns = [];
    var named = series.filter(function (s) { return has(s.name); });
    if (named.length) {
      var legend = h("ul", "efv-cols-legend");
      legend.setAttribute("aria-label", "Series. Select one to highlight it.");
      series.forEach(function (s, si) {
        if (!has(s.name)) return;
        var li = h("li");
        var b = h("button", "efv-cols-key efv-tone-" + s._tone);
        b.type = "button";
        b.setAttribute("aria-pressed", "false");
        var sw = h("span", "efv-cols-swatch");
        sw.style.background = TONES[s._tone];
        b.appendChild(sw);
        b.appendChild(h("span", null, s.name));
        b.addEventListener("click", function () { focusSeries = focusSeries === si ? -1 : si; applyFocus(); });
        b.addEventListener("mouseenter", function () { hoverSeries = si; applyFocus(); });
        b.addEventListener("mouseleave", function () { hoverSeries = -1; applyFocus(); });
        legendBtns[si] = b;
        li.appendChild(b);
        legend.appendChild(li);
      });
      root.appendChild(legend);
    }
    function applyFocus() {
      var on = hoverSeries >= 0 ? hoverSeries : focusSeries;
      if (on >= 0) root.setAttribute("data-series", String(on)); else root.removeAttribute("data-series");
      legendBtns.forEach(function (b, si) { if (b) b.setAttribute("aria-pressed", String(si === focusSeries)); });
      Array.prototype.forEach.call(svg.querySelectorAll("[data-s]"), function (node) {
        node.classList.toggle("is-dim", on >= 0 && node.getAttribute("data-s") !== String(on));
      });
    }

    /* the same data as a table, for screen readers */
    var table = h("table");
    var cap = h("caption", null, has(props.title) ? props.title : "Chart data");
    table.appendChild(cap);
    var thead = h("thead"), trh = h("tr");
    trh.appendChild(h("th", null, has(props.y_label) ? props.y_label : "Group"));
    series.forEach(function (s) { var th = h("th", null, s.name || "Value"); th.scope = "col"; trh.appendChild(th); });
    thead.appendChild(trh); table.appendChild(thead);
    var tbody = h("tbody");
    groups.forEach(function (g) {
      var tr = h("tr"), th = h("th", null, g.label); th.scope = "row"; tr.appendChild(th);
      series.forEach(function (s, si) { var v = valueOf(g, s, si); tr.appendChild(h("td", null, v && has(v.display) ? v.display : (v && v.value != null ? String(v.value) : "Not shown"))); });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    var srBox = h("div", "efv-sr");
    srBox.appendChild(table);
    root.appendChild(srBox);

    if (has(props.note)) root.appendChild(h("p", "efv-note", props.note));
    el.appendChild(root);

    var lastW = -1;
    function draw(force) {
      var avail = Math.floor(root.clientWidth);
      if (!avail) return;
      if (!force && avail === lastW) return;
      lastW = avail;
      var compact = avail < 520;
      var fsVal = compact ? 11.5 : 13, fsAxis = compact ? 11 : 12.5, fsGroup = compact ? 12 : 13.5;
      var nS = series.length, nG = Math.max(1, groups.length);
      var tickChars = 1;
      ticks.forEach(function (tv) { tickChars = Math.max(tickChars, fmtTick(tv, step).length); });
      var left = Math.round(tickChars * fsAxis * 0.56 + 14 + (has(props.y_label) ? 20 : 0));
      var right = 10, top = 26;
      var minBar = Math.max(compact ? 20 : 26, longest * fsVal * 0.56 + 4);
      var minBand = nS * minBar + (compact ? 14 : 24);
      var W = Math.max(avail, Math.ceil(left + right + nG * minBand));
      var plotW = W - left - right;
      var band = plotW / nG;
      var groupLines = groups.map(function (g) { return wrap(g.label, Math.max(6, Math.floor((band - 8) / (fsGroup * 0.54)))); });
      var maxLines = 1;
      groupLines.forEach(function (l) { maxLines = Math.max(maxLines, l.length); });
      var bottom = 14 + maxLines * (fsGroup + 3);
      var plotH = Math.round(Math.max(190, Math.min(340, avail * 0.44)));
      var H = top + plotH + bottom;
      var barW = Math.min(compact ? 54 : 84, (band - (compact ? 14 : 24)) / nS);
      var y = function (v) { return top + plotH - (Math.max(0, v) / yMax) * plotH; };

      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      svg.setAttribute("width", W);
      svg.setAttribute("height", H);
      scroller.classList.toggle("is-scroll", W > avail);
      if (W > avail) {
        scroller.tabIndex = 0;
        scroller.setAttribute("role", "group");
        scroller.setAttribute("aria-label", (has(props.title) ? plain(props.title) + ". " : "") + "Chart, scrolls sideways");
      } else {
        scroller.removeAttribute("tabindex"); scroller.removeAttribute("role"); scroller.removeAttribute("aria-label");
      }

      ticks.forEach(function (tv, i) {
        var yy = y(tv);
        svg.appendChild(paint(sv("line", { "class": i === 0 ? "efv-cols-base" : "efv-cols-grid", x1: left, x2: W - right, y1: yy, y2: yy }), "stroke", i === 0 ? INK.base : INK.line));
        svg.appendChild(paint(sv("text", { "class": "efv-cols-tick", x: left - 8, y: yy, "text-anchor": "end", "dominant-baseline": "middle", "font-size": fsAxis }, fmtTick(tv, step)), "fill", INK.dim));
      });
      if (has(props.y_label)) {
        var ly = top + plotH / 2;
        svg.appendChild(paint(sv("text", { "class": "efv-cols-ylabel", x: 12, y: ly, "text-anchor": "middle", "dominant-baseline": "middle",
          "font-size": fsAxis, transform: "rotate(-90 12 " + ly + ")" }, plain(props.y_label)), "fill", INK.dim));
      }

      groups.forEach(function (g, gi) {
        var gx = left + gi * band;
        var x0 = gx + (band - barW * nS) / 2;
        series.forEach(function (s, si) {
          var v = valueOf(g, s, si);
          if (!v) return;
          var val = num(v.value);
          if (val == null) return;
          var yy = y(val), hgt = Math.max(0, top + plotH - yy);
          var bx = x0 + si * barW;
          var grp = sv("g", { "class": "efv-cols-bar efv-tone-" + s._tone, "data-s": si });
          grp.appendChild(paint(sv("rect", { "class": "efv-cols-rect", x: (bx + 1).toFixed(1), y: yy.toFixed(1), width: Math.max(1, barW - 2).toFixed(1), height: Math.max(hgt, val > 0 ? 1 : 0).toFixed(1), rx: 2 }), "fill", TONES[s._tone]));
          if (has(v.display)) {
            grp.appendChild(paint(sv("text", { "class": "efv-cols-val", x: (bx + barW / 2).toFixed(1), y: (yy - 7).toFixed(1), "text-anchor": "middle", "font-size": fsVal }, plain(v.display)), "fill", INK.text));
          }
          svg.appendChild(grp);
        });
        var tx = paint(sv("text", { "class": "efv-cols-group", x: (gx + band / 2).toFixed(1), y: top + plotH + 8 + fsGroup, "text-anchor": "middle", "font-size": fsGroup }), "fill", INK.muted);
        groupLines[gi].forEach(function (line, li) {
          tx.appendChild(sv("tspan", { x: (gx + band / 2).toFixed(1), dy: li === 0 ? 0 : fsGroup + 3 }, line));
        });
        svg.appendChild(tx);
      });
      applyFocus();
    }
    draw(true);
    var ro = null;
    if ("ResizeObserver" in window) { ro = new ResizeObserver(function () { draw(false); }); ro.observe(root); }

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
      refresh: function () { draw(true); },
      destroy: function () { if (ro) ro.disconnect(); if (io) io.disconnect(); el.textContent = ""; }
    };
  };
})();
