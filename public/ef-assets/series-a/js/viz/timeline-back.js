/* EnergyForward viz: "timeline-back"
 * A path read from the destination back to today.
 * Wide: time runs left to right as in the deck (today on the left, destination on the right) and the arrows point
 * left, from the destination back to today. Narrow: a vertical sequence with the destination on top.
 *
 * props = {
 *   items: [ { label, title, body, dive } ]   in READING order: destination first, today last. `dive` is optional.
 *   order: "destination-first" | "today-first" optional; how `items` is ordered. Default "destination-first".
 *   start_label: "Start here"                  optional flag on the destination; "" hides it
 *   note:  "Optional"
 * }
 */
(function () {
  "use strict";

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
  function same(a, b) { return String(a).trim().toLowerCase() === String(b).trim().toLowerCase(); }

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
  window.EFViz["timeline-back"] = function (el, props, api) {
    props = props || {};
    api = api || {};
    ANON = typeof api.anon === "function" ? api.anon : null;
    var items = (Array.isArray(props.items) ? props.items : []).filter(Boolean).slice();
    if (props.order === "today-first") items.reverse();     // internal order is always destination first
    var n = items.length;
    var startLabel = props.start_label === undefined ? "Start here" : props.start_label;

    el.textContent = "";
    var root = h("div", "efv efv-tl");
    root.setAttribute("data-layout", "col");
    var list = h("ol", "efv-tl-list");
    list.setAttribute("aria-label", "Path, read from the destination back to today");

    items.forEach(function (it, i) {
      var li = h("li", "efv-tl-item" + (i === 0 ? " efv-tl-dest" : "") + (i === n - 1 && n > 1 ? " efv-tl-now" : ""));
      var opens = canOpen(api, it.dive);
      var card = h(opens ? "button" : "div", "efv-tl-card");
      if (opens) {
        card.type = "button";
        card.addEventListener("click", function () { if (typeof api.openDive === "function") api.openDive(it.dive); });
      }
      var top = h("span", "efv-tl-top");
      var numEl = h("span", "efv-tl-num", String(i + 1));
      numEl.setAttribute("aria-hidden", "true");
      top.appendChild(numEl);
      if (i === 0 && has(startLabel)) top.appendChild(h("span", "efv-tl-flag", startLabel));
      card.appendChild(top);
      if (has(it.label)) card.appendChild(h("span", "efv-tl-label", it.label));
      if (has(it.title) && !(has(it.label) && same(it.title, it.label))) card.appendChild(h("span", "efv-tl-title", it.title));
      if (has(it.body)) card.appendChild(h("span", "efv-tl-body", it.body));
      if (opens) card.appendChild(h("span", "efv-sr", " Open deep dive"));
      li.appendChild(card);
      if (i < n - 1) {
        var arrow = h("span", "efv-tl-arrow");
        arrow.setAttribute("aria-hidden", "true");
        arrow.appendChild(h("span", "efv-tl-arrow-line"));
        arrow.appendChild(h("span", "efv-tl-arrow-head"));
        li.appendChild(arrow);
      }
      list.appendChild(li);
    });
    root.appendChild(list);
    if (has(props.note)) root.appendChild(h("p", "efv-note", props.note));
    el.appendChild(root);

    function size() {
      var W = root.clientWidth;
      if (!W) return;
      var need = n * 168 + Math.max(0, n - 1) * 56;
      root.setAttribute("data-layout", W >= Math.max(640, need) ? "row" : "col");
    }
    size();
    var ro = null;
    if ("ResizeObserver" in window) { ro = new ResizeObserver(size); ro.observe(root); }

    return { destroy: function () { if (ro) ro.disconnect(); el.textContent = ""; } };
  };
})();
