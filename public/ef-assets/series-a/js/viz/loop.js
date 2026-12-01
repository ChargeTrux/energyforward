/* EnergyForward viz: "loop"
 * An elliptical loop of nodes with an animated flow of energy around the path.
 * Below 720px of available width it reflows into a vertical connected sequence.
 *
 * props = {
 *   center: { title, sub },                       optional
 *   nodes:  [ { step, label, title, body, dive } ] 3 to 8 nodes, 5 or 6 look best
 *   note:   "Optional basis note"
 * }
 * Everything shown comes from props. Nothing is hardcoded.
 */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var STACK_BELOW = 720;   // container width, px
  var BODY_FROM = 940;     // container width at which node cards also carry their body text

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
  function sv(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    return e;
  }
  function has(v) { return v != null && String(v).trim() !== ""; }

  /* a dive that is missing or above the current tier is shown as plain content, not as a dead button */
  function canOpen(api, ref) {
    if (ref == null || String(ref).trim() === "") return false;
    try {
      var secs = api && api.data && api.data.sections;
      if (!secs) return true;
      var parts = String(ref).split("/");
      if (parts.length < 2) return true;
      var sec = secs[parts[0]];
      if (!sec || !Array.isArray(sec.dives)) return true;
      var d = sec.dives.filter(function (x) { return x && x.id === parts[1]; })[0];
      if (!d) return false;
      return typeof api.tierAllows === "function" ? !!api.tierAllows(d.tier) : true;
    } catch (e) { return true; }
  }

  window.EFViz = window.EFViz || {};
  window.EFViz["loop"] = function (el, props, api) {
    props = props || {};
    api = api || {};
    ANON = typeof api.anon === "function" ? api.anon : null;
    var nodes = (Array.isArray(props.nodes) ? props.nodes : []).filter(Boolean);
    var center = props.center || {};
    var n = nodes.length;

    el.textContent = "";
    var root = h("div", "efv efv-loop");
    root.setAttribute("data-layout", "stack");
    var stage = h("div", "efv-loop-stage");
    var svg = sv("svg", { "class": "efv-loop-svg", "aria-hidden": "true", focusable: "false" });
    stage.appendChild(svg);

    /* center */
    var centerEl = h("div", "efv-loop-center");
    var main = h("div", "efv-loop-center-main");
    if (has(center.title)) main.appendChild(h("p", "efv-loop-center-title", center.title));
    if (has(center.sub)) main.appendChild(h("p", "efv-loop-center-sub", center.sub));
    var detail = h("div", "efv-loop-center-detail");
    detail.setAttribute("aria-hidden", "true");
    centerEl.appendChild(main);
    centerEl.appendChild(detail);
    stage.appendChild(centerEl);

    /* nodes */
    var list = h("ol", "efv-loop-nodes");
    list.setAttribute("aria-label", has(center.title) ? anon(center.title).replace(/\*\*/g, "") : "Loop steps");
    var items = [];
    var cards = [];
    nodes.forEach(function (node, i) {
      var li = h("li", "efv-loop-item");
      var opens = canOpen(api, node.dive);
      var card = h(opens ? "button" : "div", "efv-loop-node");
      if (opens) card.type = "button"; else card.tabIndex = 0;
      var head = h("span", "efv-loop-node-head");
      if (has(node.step)) head.appendChild(h("span", "efv-loop-node-step", node.step));
      if (has(node.label)) head.appendChild(h("span", "efv-loop-node-label", node.label));
      if (head.childNodes.length) card.appendChild(head);
      if (has(node.title)) card.appendChild(h("span", "efv-loop-node-title", node.title));
      if (has(node.body)) card.appendChild(h("span", "efv-loop-node-body", node.body));
      if (opens) {
        var go = h("span", "efv-loop-node-go");
        go.setAttribute("aria-hidden", "true");
        card.appendChild(go);
        card.appendChild(h("span", "efv-sr", " Open deep dive"));
        card.addEventListener("click", function () {
          if (typeof api.openDive === "function") api.openDive(node.dive);
        });
      }
      card.addEventListener("mouseenter", function () { setActive(i); });
      card.addEventListener("mouseleave", function () { setActive(document.activeElement === card ? i : -1); });
      card.addEventListener("focus", function () { setActive(i); });
      card.addEventListener("blur", function () { setActive(-1); });
      li.appendChild(card);
      list.appendChild(li);
      items.push(li);
      cards.push(card);
    });
    stage.appendChild(list);
    root.appendChild(stage);
    if (has(props.note)) root.appendChild(h("p", "efv-note", props.note));
    el.appendChild(root);

    function setActive(i) {
      items.forEach(function (li, k) { li.classList.toggle("is-active", k === i); });
      Array.prototype.forEach.call(svg.querySelectorAll(".efv-loop-dot"), function (dot) {
        dot.classList.toggle("is-active", dot.getAttribute("data-i") === String(i));
      });
      if (i < 0) { root.removeAttribute("data-active"); return; }
      var node = nodes[i];
      detail.textContent = "";
      var head = h("p", "efv-loop-detail-head");
      if (has(node.step)) head.appendChild(h("span", "efv-loop-detail-step", node.step));
      if (has(node.label)) head.appendChild(h("span", null, node.label));
      if (head.childNodes.length) detail.appendChild(head);
      if (has(node.title)) detail.appendChild(h("p", "efv-loop-detail-title", node.title));
      if (has(node.body)) detail.appendChild(h("p", "efv-loop-detail-body", node.body));
      root.setAttribute("data-active", String(i));
    }

    /* ---------- geometry ---------- */
    function arrow(x, y, deg) {
      return sv("path", { "class": "efv-loop-arrow", d: "M-7,-6 L7,0 L-7,6 Z",
        transform: "translate(" + x.toFixed(1) + "," + y.toFixed(1) + ") rotate(" + deg.toFixed(1) + ")" });
    }
    function clearSvg() { while (svg.firstChild) svg.removeChild(svg.firstChild); }

    function layoutRing(W) {
      var cw = Math.round(Math.max(150, Math.min(236, W * 0.212)));
      root.style.setProperty("--efv-loop-cw", cw + "px");
      root.setAttribute("data-body", W >= BODY_FROM ? "show" : "hide");
      var ch = 0;
      cards.forEach(function (c) { ch = Math.max(ch, c.offsetHeight); });
      var centerW = Math.max(180, Math.min(440, W - 2 * cw - 64));
      centerEl.style.maxWidth = centerW + "px";
      var H = Math.round(Math.max(2 * ch + 196, Math.min(W * 0.54, 640)));
      stage.style.height = H + "px";

      // angles run clockwise from 12 o'clock; an even count starts at 9 o'clock so two nodes sit on each long side
      var start = n % 2 === 0 ? -Math.PI / 2 : 0;
      var sMin = 0, sMax = 0, cMin = 0, cMax = 0, angles = [];
      for (var i = 0; i < n; i++) {
        var a = start + (i * 2 * Math.PI) / n;
        angles.push(a);
        sMin = Math.min(sMin, Math.sin(a)); sMax = Math.max(sMax, Math.sin(a));
        cMin = Math.min(cMin, Math.cos(a)); cMax = Math.max(cMax, Math.cos(a));
      }
      // fit the outermost cards to the stage edges; an odd count is not symmetric top to bottom, so the center shifts
      var rx = Math.min((W - cw - 4) / ((sMax - sMin) || 1), W / 2 - 14);
      var ry = (H - ch - 4) / ((cMax - cMin) || 1);
      var cx = cw / 2 + 2 - rx * sMin;
      var cy = ch / 2 + 2 + ry * cMax;
      if (cy + ry > H - 6) { H = Math.ceil(cy + ry + 6); stage.style.height = H + "px"; }
      if (cy - ry < 6) { var over = 6 - (cy - ry); cy += over; H = Math.ceil(H + over); stage.style.height = H + "px"; }
      centerEl.style.left = cx.toFixed(1) + "px";
      centerEl.style.top = cy.toFixed(1) + "px";
      items.forEach(function (li, k) {
        li.style.left = (cx + rx * Math.sin(angles[k])).toFixed(1) + "px";
        li.style.top = (cy - ry * Math.cos(angles[k])).toFixed(1) + "px";
      });

      clearSvg();
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      var d = "M" + (cx - rx).toFixed(1) + "," + cy + " A" + rx.toFixed(1) + "," + ry.toFixed(1) + " 0 1 1 " +
        (cx + rx).toFixed(1) + "," + cy + " A" + rx.toFixed(1) + "," + ry.toFixed(1) + " 0 1 1 " + (cx - rx).toFixed(1) + "," + cy + " Z";
      svg.appendChild(sv("path", { "class": "efv-loop-track", d: d }));
      svg.appendChild(sv("path", { "class": "efv-loop-flow", d: d, pathLength: "100" }));
      for (var j = 0; j < n; j++) {
        var m = angles[j] + Math.PI / n;
        var deg = (Math.atan2(ry * Math.sin(m), rx * Math.cos(m)) * 180) / Math.PI;
        svg.appendChild(arrow(cx + rx * Math.sin(m), cy - ry * Math.cos(m), deg));
      }
    }

    function layoutStack(W) {
      root.setAttribute("data-body", "show");
      root.style.removeProperty("--efv-loop-cw");
      stage.style.height = "";
      centerEl.style.maxWidth = "";
      centerEl.style.left = "";
      centerEl.style.top = "";
      items.forEach(function (li) { li.style.left = ""; li.style.top = ""; });
      clearSvg();
      if (!n) return;
      var H = stage.offsetHeight;
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      var ys = items.map(function (li) { return li.offsetTop + li.offsetHeight / 2; });
      var xr = 30, xl = 10, r = (xr - xl) / 2;
      var y1 = ys[0], yn = ys[n - 1];
      if (n === 1) { yn = y1 + 1; }
      // down the right rail through every node, around, and back up the left rail
      var d = "M" + xr + "," + y1.toFixed(1) + " L" + xr + "," + yn.toFixed(1) +
        " A" + r + "," + r + " 0 0 1 " + xl + "," + yn.toFixed(1) +
        " L" + xl + "," + y1.toFixed(1) +
        " A" + r + "," + r + " 0 0 1 " + xr + "," + y1.toFixed(1) + " Z";
      svg.appendChild(sv("path", { "class": "efv-loop-track", d: d }));
      svg.appendChild(sv("path", { "class": "efv-loop-flow", d: d, pathLength: "100" }));
      for (var i = 0; i < n - 1; i++) svg.appendChild(arrow(xr, (ys[i] + ys[i + 1]) / 2, 90));
      if (n > 1) svg.appendChild(arrow(xl, (y1 + yn) / 2, -90));
      ys.forEach(function (y, k) {
        svg.appendChild(sv("circle", { "class": "efv-loop-dot", cx: xr, cy: y.toFixed(1), r: 6, "data-i": k }));
      });
    }

    var lastW = -1, lastH = -1;
    function layout(force) {
      var W = Math.floor(root.clientWidth);
      if (!W) return;                       // hidden; the observer fires again when shown
      var mode = W < STACK_BELOW || n < 3 ? "stack" : "ring";
      var Hn = mode === "stack" ? list.offsetHeight : 0;
      if (!force && W === lastW && Hn === lastH && root.getAttribute("data-layout") === mode) return;
      root.setAttribute("data-layout", mode);
      if (mode === "ring") layoutRing(W); else layoutStack(W);
      lastW = W;
      lastH = mode === "stack" ? list.offsetHeight : 0;
    }

    layout(true);
    var ro = null;
    if ("ResizeObserver" in window) { ro = new ResizeObserver(function () { layout(false); }); ro.observe(root); }
    else window.addEventListener("resize", onResize);
    function onResize() { layout(false); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layout(true); });

    return {
      refresh: function () { layout(true); },
      destroy: function () { if (ro) ro.disconnect(); window.removeEventListener("resize", onResize); el.textContent = ""; }
    };
  };
})();
