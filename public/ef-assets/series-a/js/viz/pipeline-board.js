/* EnergyForward viz: "pipeline-board"
 * Reads api.data.pipeline (SCHEMA.md section 4). A board with one column per stage and a card per account, a toggle
 * to a sortable table, and a segment filter. Shows the "as of" stamp and the basis notes.
 *
 * props = {
 *   view:          "board" | "table"     starting view. Default "board".
 *   order:         "advanced-first" | "earliest-first"   board column order. Default "advanced-first", so the most
 *                                        advanced stage (the last one in pipeline.stages) is the first column.
 *   segment:       "Segment name"        optional starting filter
 *   show_summary:  true                  show pipeline.summary stats. Default true.
 *   show_sources:  true                  show the source page line under the basis notes. Default true.
 *   accounts_tier: "diligence"           optional. When set and api.tierAllows(tier) is false, only the stamp,
 *                                        summary and basis are shown, not the per-account cards.
 *   data:          { ... }               optional pipeline object used when api.data.pipeline is missing
 * }
 * Display names always come from api.name(account). No totals are computed; only counts of the cards on screen.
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
  function has(v) { return v != null && String(v).trim() !== "" && String(v).trim().toLowerCase() !== "null"; }
  function plain(v) { return anon(v).replace(/\*\*/g, ""); }

  /* numeric reading of a printed value, used for sorting only */
  function sortNum(v, money) {
    if (!has(v)) return null;
    var s = String(v).replace(/,/g, "");
    var m = s.match(/-?\d*\.?\d+/);
    if (!m) return null;
    var x = parseFloat(m[0]);
    if (money) {
      var rest = s.slice(m.index + m[0].length);
      var u = rest.match(/^\s*(k|m|b|thousand|million|billion)(?![a-z])/i);
      if (u) {
        var c = u[1].toLowerCase().charAt(0);
        x *= c === "k" || c === "t" ? 1e3 : c === "m" ? 1e6 : 1e9;
      }
    }
    return isFinite(x) ? x : null;
  }
  var uid = 0;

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
  window.EFViz["pipeline-board"] = function (el, props, api) {
    props = props || {};
    api = api || {};
    ANON = typeof api.anon === "function" ? api.anon : null;
    var id = "efv-pipe-" + (++uid);

    function getData() { return (api.data && api.data.pipeline) || props.data || null; }
    function nameOf(a) {
      var nm = null;
      if (typeof api.name === "function") { try { nm = api.name(a); } catch (e) { nm = null; } }
      return has(nm) ? String(nm) : (has(a.name) ? String(a.name) : (has(a.generic_label) ? String(a.generic_label) : "Account"));
    }

    var state = {
      view: props.view === "table" ? "table" : "board",
      segment: has(props.segment) ? String(props.segment) : "",
      sortKey: "stage",
      sortDir: "asc"          // stages are declared most advanced first
    };

    el.textContent = "";
    var root = h("section", "efv efv-pipe");
    root.setAttribute("aria-label", "Customer pipeline");
    el.appendChild(root);
    var bodyEl = null, liveEl = null, viewBtns = {}, segBtns = [];

    function build() {
      var data = getData();
      root.textContent = "";
      viewBtns = {}; segBtns = [];
      if (!data) { root.appendChild(h("p", "efv-pipe-empty", "Pipeline data is not available.")); return; }

      var stages = (Array.isArray(data.stages) ? data.stages : []).filter(Boolean).map(function (s) {
        return typeof s === "string" ? { id: s, label: s } : s;
      });
      var accounts = (Array.isArray(data.accounts) ? data.accounts : []).filter(Boolean);
      // only declared stages are shown; an account with an undeclared stage is reported, never given an invented column
      if (stages.length) {
        accounts = accounts.filter(function (a) {
          var okStage = has(a.stage) && stages.some(function (s) { return s.id === String(a.stage); });
          if (!okStage && window.console) console.warn("pipeline-board: account without a declared stage was not shown", a.id || a.name);
          return okStage;
        });
      }
      var stageIndex = {};
      stages.forEach(function (s, i) { stageIndex[s.id] = i; });
      var segments = [];
      accounts.forEach(function (a) { if (has(a.segment) && segments.indexOf(String(a.segment)) < 0) segments.push(String(a.segment)); });
      if (state.segment && segments.indexOf(state.segment) < 0) state.segment = "";
      var showAccounts = !(has(props.accounts_tier) && typeof api.tierAllows === "function" && !api.tierAllows(props.accounts_tier));

      /* ----- header: stamp, summary, controls ----- */
      var head = h("header", "efv-pipe-head");
      var siteAsOf = api.data && api.data.config && api.data.config.asOf;
      if (has(siteAsOf)) {
        var stamp = h("p", "efv-pipe-stamp");
        stamp.appendChild(h("span", "efv-pipe-stamp-k", "As of"));
        stamp.appendChild(h("span", "efv-pipe-stamp-v", String(siteAsOf)));
        head.appendChild(stamp);
      }
      if (has(data.as_of)) {
        var basisStamp = h("p", "efv-pipe-stamp");
        basisStamp.appendChild(h("span", "efv-pipe-stamp-k", "Source period"));
        basisStamp.appendChild(h("span", "efv-pipe-stamp-v", String(data.as_of).replace(/^\s*as of[:\s]+/i, "")));
        head.appendChild(basisStamp);
      }
      var summary = (Array.isArray(data.summary) ? data.summary : []).filter(Boolean);
      if (summary.length && props.show_summary !== false) {
        var sl = h("ul", "efv-pipe-summary");
        summary.forEach(function (s) {
          var li = h("li", "efv-pipe-stat");
          li.appendChild(h("span", "efv-pipe-stat-v", s.value));
          li.appendChild(h("span", "efv-pipe-stat-l", s.label));
          if (has(s.note)) li.appendChild(h("span", "efv-pipe-stat-n", s.note));
          sl.appendChild(li);
        });
        head.appendChild(sl);
      }
      root.appendChild(head);

      if (showAccounts && accounts.length) {
        var controls = h("div", "efv-pipe-controls");
        var vg = h("div", "efv-pipe-toggle");
        vg.setAttribute("role", "group");
        vg.setAttribute("aria-label", "View");
        [["board", "Board"], ["table", "Table"]].forEach(function (v) {
          var b = h("button", "efv-pipe-tbtn", v[1]);
          b.type = "button";
          b.setAttribute("aria-controls", id + "-body");
          b.addEventListener("click", function () { if (state.view !== v[0]) { state.view = v[0]; renderBody(true); } });
          viewBtns[v[0]] = b;
          vg.appendChild(b);
        });
        controls.appendChild(vg);
        if (segments.length > 1) {
          var sg = h("div", "efv-pipe-segs");
          sg.setAttribute("role", "group");
          sg.setAttribute("aria-label", "Filter by segment");
          [""].concat(segments).forEach(function (seg) {
            var b = h("button", "efv-pipe-chip", seg || "All segments");
            b.type = "button";
            b._seg = seg;
            b.setAttribute("aria-controls", id + "-body");
            b.addEventListener("click", function () { state.segment = seg; renderBody(true); });
            segBtns.push(b);
            sg.appendChild(b);
          });
          controls.appendChild(sg);
        }
        root.appendChild(controls);
      }

      bodyEl = h("div", "efv-pipe-body");
      bodyEl.id = id + "-body";
      root.appendChild(bodyEl);
      liveEl = h("p", "efv-sr");
      liveEl.setAttribute("aria-live", "polite");
      root.appendChild(liveEl);

      /* ----- basis ----- */
      var basis = Array.isArray(data.basis) ? data.basis.filter(has) : (has(data.basis) ? [data.basis] : []);
      var review = !!(api.data && api.data.config && api.data.config.reviewControls);
      var pages = review && Array.isArray(data.source_pages) ? data.source_pages.filter(function (p) { return p != null; }) : [];   // review aid only
      if (basis.length || (pages.length && props.show_sources !== false)) {
        var foot = h("footer", "efv-pipe-basis");
        foot.appendChild(h("p", "efv-pipe-basis-k", "Basis"));
        if (basis.length) {
          var bl = h("ul", "efv-pipe-basis-list");
          basis.forEach(function (b) { bl.appendChild(h("li", null, b)); });
          foot.appendChild(bl);
        }
        if (pages.length && props.show_sources !== false) {
          foot.appendChild(h("p", "efv-pipe-src", "Review reference: Master deck " + (pages.length > 1 ? "pages " : "page ") + pages.join(", ")));
        }
        root.appendChild(foot);
      }

      /* ----- body renderers ----- */
      function visible() {
        return accounts.filter(function (a) { return !state.segment || String(a.segment) === state.segment; });
      }
      function stageOf(a) { return has(a.stage) ? String(a.stage) : "unstaged"; }
      var declared = stages.filter(function (s) { return !s._extra; }).length;
      function tone(i) {
        if (stages[i] && stages[i]._extra) return "muted";
        // stages are declared most advanced first
        if (i === 0) return "green";
        if (i === 1) return "amber";
        if (i === declared - 1 && declared >= 4) return "muted";
        return "blue";
      }
      function open(a) { if (has(a.dive) && typeof api.openDive === "function") api.openDive(a.dive); }

      function fact(parent, k, v) {
        var row = h("span", "efv-pipe-fact");
        row.appendChild(h("span", "efv-pipe-fact-k", k));
        row.appendChild(h("span", "efv-pipe-fact-v", v));
        parent.appendChild(row);
      }

      function card(a) {
        var opens = canOpen(api, a.dive);
        var c = h(opens ? "button" : "div", "efv-pipe-card");
        if (opens) { c.type = "button"; c.addEventListener("click", function () { open(a); }); }
        c.appendChild(h("span", "efv-pipe-card-name", nameOf(a)));
        if (has(a.segment)) c.appendChild(h("span", "efv-pipe-card-seg", a.segment));
        if (has(a.status_text)) c.appendChild(h("span", "efv-pipe-card-status", a.status_text));
        if (has(a.scope)) c.appendChild(h("span", "efv-pipe-card-scope", a.scope));
        if (has(a.mw) || has(a.annual_revenue) || has(a.next_milestone)) {
          var facts = h("span", "efv-pipe-facts");
          if (has(a.mw)) fact(facts, "MW of solar needed", a.mw);
          if (has(a.annual_revenue)) fact(facts, "Projected annual revenue", a.annual_revenue);
          if (has(a.next_milestone)) fact(facts, "Next milestone", a.next_milestone);
          c.appendChild(facts);
        }
        if (opens) {
          var go = h("span", "efv-pipe-card-go"); go.setAttribute("aria-hidden", "true"); c.appendChild(go);
          c.appendChild(h("span", "efv-sr", " Open deep dive"));
        }
        return c;
      }

      function renderBoard(list) {
        var board = h("div", "efv-pipe-board");
        board.style.setProperty("--efv-pipe-n", String(stages.length));
        var order = [], extras = [];
        stages.forEach(function (s, i) { (s._extra ? extras : order).push(i); });
        if (props.order === "earliest-first") order.reverse();   // the file declares stages most advanced first
        order = order.concat(extras);       // stages the file does not declare always come last
        board.tabIndex = 0;
        board.setAttribute("role", "group");
        board.setAttribute("aria-label", "Pipeline board, one column per stage. Scrolls sideways.");
        var empty = [];
        order.forEach(function (i) {
          var s = stages[i];
          var mine = list.filter(function (a) { return stageOf(a) === s.id; });
          var label = has(s.label) ? s.label : s.id;
                    var col = h("section", "efv-pipe-col efv-tone-" + tone(i));
          var hd = h("header", "efv-pipe-col-head");
          var title = h("h3", "efv-pipe-col-title");
          title.appendChild(h("span", null, label));
          var count = h("span", "efv-pipe-count", String(mine.length));
          count.setAttribute("aria-label", mine.length + (mine.length === 1 ? " account shown" : " accounts shown"));
          title.appendChild(count);
          hd.appendChild(title);
          if (has(s.definition)) hd.appendChild(h("p", "efv-pipe-col-def", s.definition));
          col.appendChild(hd);
          var ul = h("ul", "efv-pipe-cards");
          mine.forEach(function (a) { var li = h("li"); li.appendChild(card(a)); ul.appendChild(li); });
          if (mine.length) col.appendChild(ul);
          else col.appendChild(h("p", "efv-pipe-none", "No accounts in this view."));   // every declared stage keeps its column
          board.appendChild(col);
        });
        var frag = document.createDocumentFragment();
        if (board.childNodes.length) frag.appendChild(board);
        if (empty.length) {
          var none = h("p", "efv-pipe-none");
          none.appendChild(h("span", "efv-pipe-none-k", "No accounts in this view: "));
          none.appendChild(h("span", null, empty.join(", ")));
          frag.appendChild(none);
        }
        return frag;
      }

      var COLS = [
        { key: "account", label: "Account", get: function (a) { return nameOf(a).toLowerCase(); }, text: true },
        { key: "segment", label: "Segment", get: function (a) { return has(a.segment) ? String(a.segment).toLowerCase() : null; }, text: true, field: "segment" },
        { key: "stage", label: "Stage", get: function (a) { return stageIndex[stageOf(a)]; } },
        { key: "status", label: "Status", get: function (a) { return has(a.status_text) ? plain(a.status_text).toLowerCase() : null; }, text: true },
        { key: "mw", label: "MW of solar needed", get: function (a) { return sortNum(a.mw, false); }, field: "mw", numeric: true },
        { key: "revenue", label: "Projected annual revenue", get: function (a) { return sortNum(a.annual_revenue, true); }, field: "annual_revenue", numeric: true },
        { key: "milestone", label: "Next milestone", get: function (a) { return has(a.next_milestone) ? plain(a.next_milestone).toLowerCase() : null; }, text: true, field: "next_milestone" }
      ];

      function renderTable(list) {
        // a column with no data in any account is left out
        var cols = COLS.filter(function (c) { return !c.field || accounts.some(function (a) { return has(a[c.field]); }); });
        var sortCol = cols.filter(function (c) { return c.key === state.sortKey; })[0] || cols[0];
        var dir = state.sortDir === "asc" ? 1 : -1;
        var rows = list.map(function (a, i) { return { a: a, i: i, v: sortCol.get(a) }; });
        rows.sort(function (p, q) {
          var pn = p.v == null, qn = q.v == null;
          if (pn || qn) return pn && qn ? p.i - q.i : (pn ? 1 : -1);   // empty values always last
          var c = sortCol.text ? String(p.v).localeCompare(String(q.v)) : p.v - q.v;
          return c ? c * dir : p.i - q.i;
        });

        var wrap = h("div", "efv-pipe-tablewrap");
        wrap.tabIndex = 0;
        wrap.setAttribute("role", "region");
        wrap.setAttribute("aria-label", "Pipeline table, scrolls sideways on small screens");
        var table = h("table", "efv-pipe-table");
        var thead = h("thead"), tr = h("tr");
        cols.forEach(function (c) {
          var th = h("th");
          th.scope = "col";
          var on = c.key === sortCol.key;
          th.setAttribute("aria-sort", on ? (state.sortDir === "asc" ? "ascending" : "descending") : "none");
          var b = h("button", "efv-pipe-sort" + (on ? " is-on" : ""));
          b.type = "button";
          b.setAttribute("data-key", c.key);
          b.appendChild(h("span", null, c.label));
          var ic = h("span", "efv-pipe-sort-ic" + (on ? " is-" + state.sortDir : ""));
          ic.setAttribute("aria-hidden", "true");
          b.appendChild(ic);
          b.appendChild(h("span", "efv-sr", on ? ", sorted " + (state.sortDir === "asc" ? "ascending" : "descending") : ", sort"));
          b.addEventListener("click", function () {
            if (state.sortKey === c.key) state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
            else { state.sortKey = c.key; state.sortDir = c.text ? "asc" : "desc"; }
            renderBody(false, c.key);
          });
          th.appendChild(b);
          tr.appendChild(th);
        });
        thead.appendChild(tr); table.appendChild(thead);
        var tbody = h("tbody");
        rows.forEach(function (r) {
          var a = r.a, row = h("tr");
          cols.forEach(function (c) {
            var td;
            if (c.key === "account") {
              td = h("th", "efv-pipe-td-name"); td.scope = "row";
              if (canOpen(api, a.dive)) {
                var b = h("button", "efv-pipe-link", nameOf(a));
                b.type = "button";
                b.appendChild(h("span", "efv-sr", " Open deep dive"));
                b.addEventListener("click", function () { open(a); });
                td.appendChild(b);
              } else td.appendChild(h("span", null, nameOf(a)));
            } else if (c.key === "stage") {
              td = h("td");
              var si = stageIndex[stageOf(a)], st = stages[si];
              td.appendChild(h("span", "efv-pipe-stage efv-tone-" + tone(si), has(st.label) ? st.label : st.id));
            } else if (c.key === "status") {
              td = h("td", "efv-pipe-td-status");
              if (has(a.status_text)) td.appendChild(h("span", "efv-pipe-td-main", a.status_text));
              if (has(a.scope)) td.appendChild(h("span", "efv-pipe-td-sub", a.scope));
              if (!has(a.status_text) && !has(a.scope)) td.appendChild(h("span", "efv-pipe-na", "Not stated"));
            } else {
              var raw = a[c.field];
              td = h("td", "efv-pipe-td-" + c.key);
              if (has(raw)) rich(td, raw);
              else td.appendChild(h("span", "efv-pipe-na", "Not stated"));
            }
            row.appendChild(td);
          });
          tbody.appendChild(row);
        });
        table.appendChild(tbody);
        wrap.appendChild(table);

        var frag = document.createDocumentFragment();
        frag.appendChild(wrap);
        var defs = stages.filter(function (s) { return has(s.definition); });
        if (defs.length) {
          var dl = h("dl", "efv-pipe-defs");
          defs.forEach(function (s) {
            var d = h("div", "efv-pipe-def");
            d.appendChild(h("dt", "efv-pipe-stage efv-tone-" + tone(stageIndex[s.id]), has(s.label) ? s.label : s.id));
            d.appendChild(h("dd", null, s.definition));
            dl.appendChild(d);
          });
          frag.appendChild(dl);
        }
        return frag;
      }

      function renderBody(announce, refocusKey) {
        bodyEl.textContent = "";
        if (!showAccounts) {
          bodyEl.appendChild(h("p", "efv-pipe-empty", "Account-level detail is not shown at this access level."));
          return;
        }
        if (!accounts.length) { bodyEl.appendChild(h("p", "efv-pipe-empty", "No accounts are listed.")); return; }
        Object.keys(viewBtns).forEach(function (k) { viewBtns[k].setAttribute("aria-pressed", String(k === state.view)); });
        segBtns.forEach(function (b) { b.setAttribute("aria-pressed", String(b._seg === state.segment)); });
        root.setAttribute("data-view", state.view);
        var list = visible();
        bodyEl.appendChild(state.view === "table" ? renderTable(list) : renderBoard(list));
        if (announce && liveEl) {
          liveEl.textContent = (state.view === "table" ? "Table view. " : "Board view. ") + list.length + " of " + accounts.length +
            " accounts shown" + (state.segment ? " in " + anon(state.segment) : "") + ".";
        }
        scrollables();
        if (refocusKey) {
          var b = bodyEl.querySelector('.efv-pipe-sort[data-key="' + refocusKey + '"]');
          if (b) b.focus();
        }
      }
      renderBody(false);
    }

    build();

    function size() {
      var W = root.clientWidth;
      if (!W) return;
      root.setAttribute("data-w", W < 700 ? "narrow" : "wide");
      scrollables();
    }
    /* a column that scrolls must be reachable from the keyboard even when its cards are not buttons */
    function scrollables() {
      Array.prototype.forEach.call(root.querySelectorAll(".efv-pipe-cards"), function (ul) {
        if (ul.scrollHeight > ul.clientHeight + 1) {
          ul.tabIndex = 0;
          ul.setAttribute("aria-label", "Accounts in this stage, scrolls");
        } else { ul.removeAttribute("tabindex"); ul.removeAttribute("aria-label"); }
      });
    }
    size();
    var ro = null;
    if ("ResizeObserver" in window) { ro = new ResizeObserver(size); ro.observe(root); }

    return {
      refresh: function () { ANON = typeof api.anon === "function" ? api.anon : null; build(); size(); },          // call after the names switch or tier changes
      destroy: function () { if (ro) ro.disconnect(); el.textContent = ""; }
    };
  };
})();
