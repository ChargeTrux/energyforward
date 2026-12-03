/* EnergyForward investor site engine.
   Content lives in ./data (config.json, sections/<id>.json, pipeline.json, assets.json, legal.json).
   Update the JSON to change copy or pipeline status; no layout change is needed. */
(function () {
  "use strict";

  var TIER_RANK = { "public": 0, "investor": 1, "diligence": 2 };
  var TIER_LABEL = { "public": "Overview", "investor": "Investor", "diligence": "Diligence" };
  var state = {
    config: { tier: "investor", showNames: true, sectionOrder: [] },
    sections: {}, order: [], pipeline: null, assets: {}, legal: null,
    dives: {},            // "section/dive" -> dive (with _section)
    open: null,           // current drawer route
    lastFocus: null, scrollY: 0,
    report: { missingDives: [], missingAssets: [], missingViz: [] }
  };
  window.EF_STATE = state;
  window.EFViz = window.EFViz || {};
  document.documentElement.classList.add("js");

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var nameMap = null;
  var DET = /^(a|an|the|another|our|its|their|this|that|each|every|any|no|one|two|three|four|five|first|second|both|these|those|other|same|such|private|new)$/i;
  var PROPER = /^(California|Bay|San|Northern|Southern|Los|Las)\b/;
  function buildNameMap() {
    var pairs = [];
    ((state.names && state.names.entries) || []).forEach(function (e) {
      (e.names || []).forEach(function (n) { pairs.push({ n: n, label: e.label, article: e.article == null ? "a" : e.article }); });
    });
    ((state.pipeline && state.pipeline.accounts) || []).forEach(function (a) {
      if (!a.generic_label) return;
      var lab = PROPER.test(a.generic_label) ? a.generic_label : a.generic_label.charAt(0).toLowerCase() + a.generic_label.slice(1);
      [a.name].concat(a.aliases || []).forEach(function (n) { if (n) pairs.push({ n: n, label: lab, article: "a" }); });
    });
    pairs.sort(function (a, b) { return b.n.length - a.n.length; });
    return pairs.map(function (p) {
      var pat = p.n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/&/g, "(?:&|and)");
      p.re = new RegExp("(^|[^A-Za-z0-9])((?:a|an|the)\\s+)?" + pat + "(?![A-Za-z0-9])", "gi");
      return p;
    });
  }
  function anonymize(s) {
    if (state.config.showNames) return s;
    if (!nameMap) nameMap = buildNameMap();
    s = String(s);
    // placeholders first, so a generic label is never re-matched by a shorter name
    var held = [];
    // phrases that contain a listed name but are not that account (a prior employer, for example) pass through unchanged
    ((state.names && state.names.keep) || []).forEach(function (k) {
      s = s.split(k).join("\u0001" + (held.push(k) - 1) + "\u0002");
    });
    nameMap.forEach(function (p) {
      s = s.replace(p.re, function (m, pre, art, off, whole) {
        var before = whole.slice(0, off) + pre, out = p.label, prevWord = (before.match(/([A-Za-z']+)\s*$/) || [])[1] || "";
        if (art) {
          var a = art.trim();
          if (/^the$/i.test(a)) out = "the " + out;
          else out = (/^[aeiou]/i.test(out) ? "an " : "a ") + out;
          if (/^[A-Z]/.test(a)) out = out.charAt(0).toUpperCase() + out.slice(1);
        } else if (p.article && !DET.test(prevWord) && !/'s$/.test(prevWord) && !/[%0-9]\s*$/.test(before) && !/[^s]s$/.test(out)) {
          out = (p.article === "the" ? "the " : (/^[aeiou]/i.test(out) ? "an " : "a ")) + out;
        }
        if (/(^|[.!?]\s+|\n\s*)$/.test(before)) out = out.charAt(0).toUpperCase() + out.slice(1);
        held.push(out);
        return pre + "\u0001" + (held.length - 1) + "\u0002";
      });
    });
    if (!held.length) return s;
    s = s.replace(/\u0001(\d+)\u0002/g, function (m, i) { return held[+i]; });
    return s.replace(/\b([A-Za-z][A-Za-z-]{3,})\s+(?:a|an|the)\s+\1\b/gi, "$1").replace(/\b([A-Za-z][A-Za-z-]{3,}\s+[A-Za-z][A-Za-z-]{3,})(\s+)\1\b/gi, "$1").replace(/\b([A-Za-z][A-Za-z-]{3,})(\s+)\1\b/gi, "$1");   // "purchasing purchasing" after a swap
  }
  function t(s) { return esc(anonymize(String(s == null ? "" : s))).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>"); }
  function tierAllows(tier) { return (TIER_RANK[tier || "investor"] || 0) <= (TIER_RANK[state.config.tier] == null ? 1 : TIER_RANK[state.config.tier]); }
  function track(evt, id) { if (state.config.analytics && typeof window.EFAnalytics === "function") { try { window.EFAnalytics(evt, id); } catch (e) {} } }
  function resolveDive(ref, sectionId) {
    if (!ref) return null;
    var key = ref.indexOf("/") > -1 ? ref : sectionId + "/" + ref;
    var d = state.dives[key];
    if (!d) { if (state.report.missingDives.indexOf(key) < 0) state.report.missingDives.push(key); return null; }
    if (!tierAllows(d.tier)) return null;
    return key;
  }
  function hotspot() { return '<span class="hot" aria-hidden="true"><span class="plus"></span></span>'; }
  function chip(text, mod) { return '<span class="chip chip--' + mod + '">' + esc(text) + "</span>"; }

  var api = {
    openDive: function (ref) { var k = resolveDive(ref, ""); if (k) go(k); },
    tierAllows: tierAllows,
    name: function (acct) { return state.config.showNames ? acct.name : (acct.generic_label || acct.name); },
    anon: function (text) { return anonymize(String(text == null ? "" : text)); },
    get data() { return { sections: state.sections, pipeline: state.pipeline, config: state.config, assets: state.assets }; }
  };

  /* ---------- blocks ---------- */
  function figure(b) {
    var a = state.assets[b.asset];
    if (!a) { if (b.asset && state.report.missingAssets.indexOf(b.asset) < 0) state.report.missingAssets.push(b.asset); return ""; }
    var concept = b.concept != null ? b.concept : a.kind === "concept";
    var cap = b.caption ? "<figcaption>" + t(b.caption) + "</figcaption>" : "";
    return '<figure class="figure' + (a.kind === "diagram" ? " figure--diagram" : "") + '">' +
      '<img src="./' + esc(a.file) + '" alt="' + esc(b.alt || a.alt || "") + '" loading="lazy" decoding="async"' +
      (a.width ? ' width="' + a.width + '" height="' + a.height + '"' : "") + ">" +
      (concept ? chip("Concept rendering", "concept") : "") + cap + "</figure>";
  }
  function mountViz(host, name, props) {
    var fn = window.EFViz[name];
    if (typeof fn !== "function") { if (state.report.missingViz.indexOf(name) < 0) state.report.missingViz.push(name); host.remove(); return; }
    try { fn(host, props || {}, api); } catch (e) { console.error("viz " + name, e); host.remove(); }
  }
  function renderBlocks(blocks, sectionId, host) {
    (blocks || []).forEach(function (b) {
      var n = null, html = "";
      switch (b.type) {
        case "p": n = el("p", "blk blk-p", t(b.text)); break;
        case "list":
          n = el(b.ordered ? "ol" : "ul", "blk blk-list", (b.items || []).map(function (i) { return "<li>" + t(i) + "</li>"; }).join("")); break;
        case "stats":
          n = el("div", "blk blk-stats", (b.items || []).map(function (i) {
            return '<div class="stat"><div class="stat__value">' + t(i.value) + '</div><div class="stat__label">' + t(i.label) + "</div>" +
              (i.note ? '<div class="stat__note">' + t(i.note) + "</div>" : "") + "</div>";
          }).join("")); break;
        case "table":
          html = (b.caption ? '<div class="blk-table__cap">' + t(b.caption) + "</div>" : "") + '<div class="blk-table__scroll" tabindex="0" role="region" aria-label="' + esc(b.caption || "Table") + '"><table><thead><tr>' +
            (b.columns || []).map(function (c) { return '<th scope="col">' + t(c) + "</th>"; }).join("") + "</tr></thead><tbody>" +
            (b.rows || []).map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + t(c) + "</td>"; }).join("") + "</tr>"; }).join("") +
            (b.total_row ? '<tr class="is-total">' + b.total_row.map(function (c) { return "<td>" + t(c) + "</td>"; }).join("") + "</tr>" : "") +
            "</tbody></table></div>" + (b.note ? '<div class="blk-table__note">' + t(b.note) + "</div>" : "");
          n = el("div", "blk blk-table", html); break;
        case "cards":
          n = el("div", "blk blk-cards");
          (b.items || []).forEach(function (i) {
            var key = resolveDive(i.dive, sectionId);
            var c = el(key ? "button" : "div", "card",
              (i.kicker ? '<span class="card__kicker">' + t(i.kicker) + "</span>" : "") +
              '<span class="card__title">' + t(i.title) + "</span>" +
              (i.body ? '<span class="card__body">' + t(i.body) + "</span>" : "") +
              (i.tag ? '<span class="card__tag">' + t(i.tag) + "</span>" : "") + (key ? hotspot() : ""));
            if (key) { c.type = "button"; c.dataset.dive = key; }
            n.appendChild(c);
          }); break;
        case "steps":
          n = el("ol", "blk blk-steps", (b.items || []).map(function (i) {
            return '<li class="step">' + (i.label ? '<div class="step__label">' + t(i.label) + "</div>" : "") +
              '<div class="step__title">' + t(i.title) + "</div>" + (i.body ? '<div class="step__body">' + t(i.body) + "</div>" : "") + "</li>";
          }).join("")); break;
        case "people":
          n = el("div", "blk blk-people", (b.items || []).map(function (i) {
            return '<div class="person"><div class="person__name">' + t(i.name) + "</div>" + (i.role ? '<div class="person__role">' + t(i.role) + "</div>" : "") +
              (i.bio ? '<div class="person__bio">' + t(i.bio) + "</div>" : "") + "</div>";
          }).join("")); break;
        case "image": html = figure(b); if (html) { n = el("div", "blk", html); } break;
        case "viz": n = el("div", "blk blk-viz efv"); host.appendChild(n); mountViz(n, b.name, b.props); n = null; break;
        case "callout":
          n = el("div", "blk blk-callout blk-callout--" + esc(b.tone || "info"), (b.title ? '<div class="blk-callout__title">' + t(b.title) + "</div>" : "") + t(b.text)); break;
        case "pending": n = el("div", "blk blk-pending", "<b>Pending</b>" + t(b.text)); break;
        case "tour": {
          var tr = pickTour(b.tours);
          if (tr) {
            var tp = state.assets[tr.poster];
            n = el("div", "blk blk-tour", (tp ? '<span class="blk-tour__thumb"><img src="./' + esc(tp.file) + '" alt="" loading="lazy"></span>' : "") +
              '<div class="blk-tour__txt"><p class="anim__kicker">3D tour &middot; illustrative</p><h3>' + t(b.title || tr.title) + "</h3><p>" + t(b.text || tr.summary) + "</p></div>" +
              '<button type="button" class="btn btn--solid blk-tour__go" data-tour="' + esc(tr.id) + '"><span class="play" aria-hidden="true"></span>Watch in 3D</button>');
          } else if (state.config.reviewControls) {
            var pl = [].concat(b.tours || []).map(function (id) { return state.tours[id]; }).filter(Boolean)[0];
            n = el("div", "blk blk-tour blk-tour--planned", '<div class="blk-tour__txt"><p class="anim__kicker">3D tour &middot; in production</p><h3>' + t(b.title || "") +
              "</h3><p>Review note: this link appears for investors once the " + t(pl ? pl.title : "planned") + " tour is added.</p></div>");
          }
          break;
        }
        case "dive_links":
          n = el("div", "blk blk-links");
          (b.items || []).forEach(function (i) { var key = resolveDive(i.dive, sectionId); if (key) n.appendChild(diveLink(key, i.label)); });
          if (!n.children.length) n = null; break;
      }
      if (n) host.appendChild(n);
    });
  }
  function diveLink(key, label, child) {
    var d = state.dives[key];
    var b = el("button", "divelink" + (child ? " divelink--child" : ""),
      '<span><span class="divelink__t">' + t(label || d.title) + "</span>" +
      (label && label !== d.title ? "" : (d.claim ? '<span class="divelink__s">' + t(d.claim) + "</span>" : "")) + "</span>" + hotspot());
    b.type = "button"; b.dataset.dive = key; return b;
  }

  /* ---------- chapters ---------- */
  function accent(headline, acc) {
    var h = esc(anonymize(headline || ""));
    if (!acc) return h;
    var a = esc(anonymize(acc)), i = h.indexOf(a);
    return i < 0 ? h : h.slice(0, i) + "<em>" + a + "</em>" + h.slice(i + a.length);
  }
  function renderChapter(s, idx) {
    var sec = el("section", "chapter" + (idx === 0 ? " chapter--hero" : ""));
    sec.id = s.id; sec.dataset.section = s.id; sec.setAttribute("aria-labelledby", "h-" + s.id);
    var v = s.visual || {}, asset = v.asset && state.assets[v.asset];
    var bg = s.background && state.assets[s.background];
    var asBackground = false;
    if (bg) {
      sec.classList.add("chapter--bg");
      sec.appendChild(el("div", "chapter__bg", '<img src="./' + esc(bg.file) + '" alt=""' + (idx === 0 ? ' fetchpriority="high"' : ' loading="lazy"') + ">"));
      if (bg.kind !== "photo") sec.appendChild(el("span", "chapter__bgtag", "Background: concept rendering"));
    }
    var wrap = el("div", "wrap"); sec.appendChild(wrap);
    var hasSideVisual = !asBackground && asset;
    var head = el("div", "chapter__head" + (hasSideVisual ? "" : " chapter__head--wide")); wrap.appendChild(head);
    var visibleDives = (s.dives || []).filter(function (d) { return tierAllows(d.tier); });
    var intro = el("div", "chapter__intro rv",
      '<p class="eyebrow">' + t(s.eyebrow || s.tab) + "</p>" +
      '<h2 id="h-' + s.id + '">' + accent(s.headline, s.headline_accent) + "</h2>" +
      (s.takeaway ? '<p class="takeaway">' + t(s.takeaway) + "</p>" : "") +
      (visibleDives.length ? '<div class="chapter__cta"><button type="button" class="btn btn--ghost" data-index="' + s.id + '"><span class="plus" aria-hidden="true"></span>Explore ' +
        visibleDives.length + " deep dive" + (visibleDives.length > 1 ? "s" : "") + "</button>" + tourButton(s.tour) +
        (idx === 0 ? '<span class="hint">Every <b>+</b> opens the detail behind a claim.</span>' : "") + "</div>" : "") +
      "");
    head.appendChild(intro);
    if (hasSideVisual) { var fig = el("div", "chapter__visual rv", figure(v)); fig.style.setProperty("--d", "120ms"); head.appendChild(fig); }
    if (v.viz) { var vz = el("div", "vizwrap efv rv"); wrap.appendChild(vz); mountViz(vz, v.viz, v.props); }

    if ((s.metrics || []).length) {
      var m = el("div", "metrics rv" + (s.metrics.some(function (x) { return String(x.value).length > 9; }) ? " metrics--compact" : "")); wrap.appendChild(m);
      s.metrics.forEach(function (x) {
        var key = resolveDive(x.dive, s.id);
        var n = el(key ? "button" : "div", "metric",
          '<span class="metric__value">' + t(x.value) + '</span><span class="metric__label">' + t(x.label) + "</span>" +
          (x.note ? '<span class="metric__note">' + t(x.note) + "</span>" : "") + (key ? hotspot() : ""));
        if (key) { n.type = "button"; n.dataset.dive = key; }
        m.appendChild(n);
      });
    }
    if ((s.points || []).length) {
      var p = el("div", "points"); wrap.appendChild(p);
      s.points.forEach(function (x, i) {
        var key = resolveDive(x.dive, s.id);
        var n = el(key ? "button" : "div", "point rv",
          (x.kicker ? '<span class="point__kicker">' + t(x.kicker) + "</span>" : "") +
          '<span class="point__title">' + t(x.title) + "</span>" +
          (x.body ? '<span class="point__body">' + t(x.body) + "</span>" : "") +
          (x.tag ? '<span class="point__tag">' + t(x.tag) + "</span>" : "") + (key ? hotspot() : ""));
        n.style.setProperty("--d", Math.min(i, 6) * 60 + "ms");
        if (key) { n.type = "button"; n.dataset.dive = key; }
        p.appendChild(n);
      });
    }
    if ((s.body || []).length) { var b = el("div", "chapter__body rv"); wrap.appendChild(b); renderBlocks(s.body, s.id, b); }
    if (s.footnote || (bg && bg.kind === "concept")) wrap.appendChild(el("p", "footnote", t(s.footnote || "") + (bg && bg.kind === "concept" ? (s.footnote ? " " : "") + "Background image: concept rendering." : "")));
    var nextId = state.order[idx + 1], extras = state.areas.filter(function (a) { return a !== "story"; });
    if (nextId) wrap.appendChild(el("div", "chapter__next rv", '<a class="nextlink" href="#' + nextId + '" data-scroll="' + nextId + '"><span>Next chapter</span><b>' + t(state.sections[nextId].tab) + '</b><i class="arrow" aria-hidden="true"></i></a>'));
    else if (extras.length) wrap.appendChild(el("div", "chapter__next rv", '<span class="chapter__nextlabel">Also in this site</span>' + extras.map(function (a) { return '<a class="nextlink" href="#' + a + '"><b>' + AREA_LABEL[a] + '</b><i class="arrow" aria-hidden="true"></i></a>'; }).join("")));
    return sec;
  }

  /* ---------- drawer ---------- */
  var drawer = $("#drawer"), scrim = $("#scrim"), body = $("#drawer-body"), crumbs = $("#crumbs");
  function crumb(label, route, current) {
    if (current) return '<span aria-current="page">' + t(label) + "</span>";
    return '<button type="button" data-go="' + esc(route) + '">' + t(label) + "</button><i>/</i>";
  }
  function diveText(key) {
    var d = state.dives[key]; if (!d) return "";
    if (d._text == null) {
      var out = [];
      (function walk(o) { if (typeof o === "string") out.push(o); else if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === "object") Object.keys(o).forEach(function (k) { if (k.charAt(0) !== "_" && k !== "source_pages") walk(o[k]); }); })(d);
      d._text = anonymize(out.join(" ")).toLowerCase();
    }
    return d._text;
  }
  function renderIndex(sectionId) {
    var none = null;
    var list = sectionId ? [state.sections[sectionId]] : state.order.map(function (id) { return state.sections[id]; });
    crumbs.innerHTML = sectionId ? crumb("All deep dives", "index") + crumb(list[0].tab, "", true) : crumb("All deep dives", "", true);
    body.innerHTML = "";
    var h = el("div", "",
      '<h2 class="dive__title" id="drawer-title">' + (sectionId ? t(list[0].tab) + ": deep dives" : "All deep dives") + "</h2>" +
      '<p class="idx__intro">' + (sectionId ? t(list[0].takeaway || "") : "Every deep dive on this site, by chapter. Each one states the claim, the evidence behind it and its status.") + "</p>");
    body.appendChild(h);
    var holder = el("div", "dive__sec");
    if (!sectionId) {
      var fq = el("label", "idx__search", '<span class="efv-sr">Filter deep dives</span><input type="search" placeholder="Filter deep dives by word" autocomplete="off">');
      body.appendChild(fq);
      var none = el("p", "idx__none", "No deep dive matches that word."); none.hidden = true; none.setAttribute("role", "status");
      fq.querySelector("input").addEventListener("input", function () {
        var q = this.value.trim().toLowerCase(), total = 0;
        holder.querySelectorAll(".idx__chapter").forEach(function (c) {
          var any = 0;
          // a deep dive matches on its title or on anything it says
          c.querySelectorAll(".divelink").forEach(function (b) { var ok = !q || b.textContent.toLowerCase().indexOf(q) > -1 || diveText(b.dataset.dive).indexOf(q) > -1; b.hidden = !ok; if (ok) any++; });
          c.hidden = !any; total += any;
        });
        none.hidden = total > 0;
      });
    }
    body.appendChild(holder);
    if (none) body.appendChild(none);
    list.forEach(function (s) {
      var dives = (s.dives || []).filter(function (d) { return tierAllows(d.tier); });
      if (!dives.length) return;
      var c = el("div", "idx__chapter");
      if (!sectionId) c.appendChild(el("div", "idx__h", "<h3>" + t(s.tab) + '</h3><button type="button" data-scroll="' + s.id + '">Go to chapter</button>'));
      var l = el("div", "idx__list"); c.appendChild(l);
      dives.filter(function (d) { return !d.parent; }).forEach(function (d) {
        l.appendChild(diveLink(s.id + "/" + d.id));
        dives.filter(function (k) { return k.parent === d.id; }).forEach(function (k) { l.appendChild(diveLink(s.id + "/" + k.id, null, true)); });
      });
      holder.appendChild(c);
    });
  }
  function renderDive(key) {
    var d = state.dives[key], s = state.sections[d._section];
    var parent = d.parent ? state.dives[d._section + "/" + d.parent] : null;
    crumbs.innerHTML = crumb(s.tab, "index:" + s.id) + (parent ? crumb(parent.title, d._section + "/" + parent.id) : "") + crumb(d.title, "", true);
    body.innerHTML = "";
    var chips = (state.config.reviewControls ? chip(TIER_LABEL[d.tier] || "Investor", "tier-" + (d.tier || "investor")) : "") +
      (d.badges || []).map(function (b) { return chip(b, b.toLowerCase().replace(/\s+/g, "-").replace("concept-rendering", "concept")); }).join("");
    body.appendChild(el("div", "", '<div class="dive__chips">' + chips + '</div><h2 class="dive__title" id="drawer-title">' + t(d.title) + "</h2>"));
    var st = d.status || {};
    var foot = [["Stage", st.stage], ["As of", state.config.asOf], ["Period covered", st.as_of || ""], ["Owner", st.owner]].filter(function (c) { return c[1]; })
      .map(function (c) { return "<b>" + c[0] + ":</b> " + t(c[1]); }).join(" \u00b7 ");
    if (d.claim) body.appendChild(el("div", "dive__sec", '<div class="dive__label">The claim</div><p class="dive__claim">' + t(d.claim) + (foot ? '<sup class="dive__star" aria-hidden="true">*</sup>' : "") + "</p>"));
    var ev = el("div", "dive__sec", '<div class="dive__label">The evidence</div>'); body.appendChild(ev);
    renderBlocks(d.evidence, d._section, ev);
    if (foot) body.appendChild(el("p", "dive__foot", '<span class="dive__star" aria-hidden="true">*</span>' + foot + (st.note ? ". " + t(st.note) : "")));
    var rel = (d.related || []).map(function (r) { return resolveDive(r, d._section); }).filter(function (k, i, a) { return k && k !== key && a.indexOf(k) === i; });
    if (rel.length) {
      var r = el("div", "dive__sec", '<div class="dive__label">Related</div>'); var rl = el("div", "blk-links"); r.appendChild(rl);
      rel.forEach(function (k) { var rt = state.sections[state.dives[k]._section].tab, rd = state.dives[k].title; rl.appendChild(diveLink(k, rd.indexOf(rt + ":") === 0 ? rd : rt + ": " + rd)); });
      body.appendChild(r);
    }
    var sibs = (s.dives || []).filter(function (x) { return tierAllows(x.tier); }), six = sibs.indexOf(d), pv = sibs[six - 1], nx = sibs[six + 1];
    if (pv || nx) body.appendChild(el("div", "dive__nav",
      (pv ? '<button type="button" class="dive__navbtn" data-dive="' + s.id + "/" + pv.id + '"><span>Previous in ' + t(s.tab) + "</span>" + t(pv.title) + "</button>" : "<span></span>") +
      (nx ? '<button type="button" class="dive__navbtn dive__navbtn--next" data-dive="' + s.id + "/" + nx.id + '"><span>Next in ' + t(s.tab) + "</span>" + t(nx.title) + "</button>" : "<span></span>")));
    var pages = (d.source_pages || []).join(", ");
    /* Source page references are a review aid: shown only while review controls are on. */
    body.appendChild(el("div", "dive__src", "<span>" + (pages && state.config.reviewControls ? "Review reference: Master deck, page" + ((d.source_pages || []).length > 1 ? "s " : " ") + esc(pages) : "") + "</span><span>Confidential</span>"));
  }
  function openDrawer(route) {
    if (!state.open) {
      state.lastFocus = document.activeElement; state.scrollY = window.scrollY;
      drawer.hidden = false; scrim.hidden = false;
      document.documentElement.classList.add("is-locked");
      requestAnimationFrame(function () { drawer.classList.add("is-open"); scrim.classList.add("is-open"); });
    }
    state.open = route;
    if (route === "index") renderIndex(null);
    else if (route.indexOf("index:") === 0) renderIndex(route.slice(6));
    else { renderDive(route); track("dive_open", route); }
    body.scrollTop = 0;
    drawer.focus({ preventScroll: true });
  }
  function closeDrawer(silent) {
    if (!state.open) return;
    state.open = null;
    drawer.classList.remove("is-open"); scrim.classList.remove("is-open");
    document.documentElement.classList.remove("is-locked");
    if (state.returnTo && document.getElementById(state.returnTo)) document.getElementById(state.returnTo).scrollIntoView({ behavior: "auto", block: "start" });
    else window.scrollTo({ top: state.scrollY, left: 0, behavior: "auto" });
    state.returnTo = null;
    setTimeout(function () { if (!state.open) { drawer.hidden = true; scrim.hidden = true; } }, 430);
    if (state.lastFocus && (!document.contains(state.lastFocus) || state.lastFocus.offsetParent === null)) state.lastFocus = $("#btn-menu").offsetParent !== null ? $("#btn-menu") : $("#btn-index");
    if (state.lastFocus && state.lastFocus.focus) { try { state.lastFocus.focus({ preventScroll: true }); } catch (e) {} }
    if (silent) { state.pushed = false; return; }
    if (state.pushed) {
      // the dive was opened by a click: step back so the browser Back button and the close button agree
      state.pushed = false; skipRoute = true; setTimeout(function () { skipRoute = false; }, 400);
      try { history.back(); } catch (e) { skipRoute = false; setHash(currentSection || ""); }
    } else setHash(currentSection || "");
  }

  /* ---------- routing: #section, #section/dive, #index ---------- */
  var settingHash = false, skipRoute = false;
  function setHash(h) {
    settingHash = true;
    try { history.replaceState(null, "", h ? "#" + h : location.pathname + location.search); }
    catch (e) { try { location.hash = h; } catch (e2) {} }
    setTimeout(function () { settingHash = false; }, 0);
  }
  /* links to panels that have been retired resolve to the panel that now carries the subject */
  var RETIRED = { "ask/added-megawatt": "ask/use-of-funds" };
  function go(route) {
    var wasOpen = !!state.open, h = route.indexOf("index:") === 0 ? route.slice(6) + "/index" : route;
    openDrawer(route);
    if (!wasOpen) {
      try { history.pushState(null, "", "#" + h); state.pushed = true; } catch (e) { setHash(h); }
    } else setHash(h);
  }
  function scrollToSection(id) {
    var n = document.getElementById(id); if (!n) return;
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    n.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }
  function route(fromLoad) {
    var h = decodeURIComponent((location.hash || "").replace(/^#/, ""));
    if (skipRoute) {
      skipRoute = false;
      if (state.tourClosed) { state.tourClosed = false; return; }   // closePlayer has already put focus back
      if (!state.open && state.lastFocus && state.lastFocus.focus && document.contains(state.lastFocus)) { try { state.lastFocus.focus({ preventScroll: true }); } catch (e) {} }
      return;
    }
    var parts = h.split("/");
    if (state.player && parts[0] !== "tour") { var wasPushed = state.playerPushed; closePlayer(true); if (wasPushed) return; }
    if (parts[0] === "tour") { if (openPlayer(parts[1], false)) return; }
    if ((parts[0] === "animations" || parts[0] === "videos" || parts[0] === "dataroom") && state.areas.indexOf(parts[0]) > -1) {
      if (state.open) closeDrawer(true);
      showArea(parts[0]);
      if (parts[0] === "animations") renderAnimations(parts[1]); else if (parts[0] === "videos") renderVideos(); else renderDataroom();
      return;
    }
    var cameBack = showArea("story");
    if (!h) { if (!fromLoad) closeDrawer(true); return; }
    if (h === "index") return openDrawer("index");
    if (!state.sections[parts[0]]) return;
    if (parts.length === 1) {
      if (state.open) { closeDrawer(true); return; }   // Back from a dive: stay where the reader was
      if (cameBack) { var sn = document.getElementById(parts[0]); if (sn) sn.scrollIntoView({ behavior: "auto", block: "start" }); onScroll(); return; }
      scrollToSection(parts[0]); return;
    }
    if (fromLoad) { var n = document.getElementById(parts[0]); if (n) n.scrollIntoView({ behavior: "auto", block: "start" }); state.returnTo = parts[0]; }
    if (parts[1] === "index") return openDrawer("index:" + parts[0]);
    var key = resolveDive(RETIRED[h] || h, parts[0]);
    if (key) openDrawer(key);
  }


  /* ---------- areas: the story, 3D animations, the data room ---------- */
  var AREA_LABEL = { story: "Series A story", animations: "3D animations", videos: "Videos", dataroom: "Data room" };
  var AREA_SHORT = { story: "Story", animations: "3D", videos: "Videos", dataroom: "Data room" };

  /* ---------- protected materials: supplied by the signed-in portal around this page ---------- */
  function portal() { try { return (window.parent !== window && window.parent.EF_PORTAL) || null; } catch (e) { return null; } }
  var catalog = window.EFPortalCatalog;
  function tidy(name) { return String(name || "").replace(/_/g, " ").replace(/\s+/g, " ").trim(); }
  function brief(text) { var x = String(text || "").split(/\n/)[0].trim(); return x.length > 190 ? x.slice(0, 187).replace(/\s+\S*$/, "") + "..." : x; }
  function docKind(f) {
    var m = f.mimeType || "", n = f.name || "";
    if (m === "application/vnd.google-apps.folder") return "Folder";
    if (/pdf/i.test(m) || /\.pdf$/i.test(n)) return "PDF";
    if (/^video\//.test(m)) return "Video";
    if (/^image\//.test(m)) return "Image";
    if (/html/i.test(m) || /\.html?$/i.test(n)) return "Page";
    if (/sheet|excel|csv/i.test(m) || /\.(xlsx?|xlsm|csv)$/i.test(n)) return "Sheet";
    if (/presentation|powerpoint/i.test(m)) return "Slides";
    return "Document";
  }
  function applyPortal(M) {
    M = M || {};
    var A = state.animations || (state.animations = {});
    state.tours = {};
    A.items = catalog.selectTours(M.tours).map(function (p) {
      var x = { id: p.id, pageId: p.pageId, file: "portal", title: p.title, kind: p.id, kicker: p.kicker,
        poster: p.poster, summary: p.description, badges: ["Concept rendering", "Illustrative"] };
      state.tours[x.id] = x; return x;
    });
    state.videoList = (M.videos || []).map(function (v) { return { id: v.id, title: tidy(v.name), summary: brief(v.description) }; });
    var R = state.dataroom || (state.dataroom = {});
    R.sections = catalog.roomSections(M.rooms).map(function (r, i) {
      return { n: String(i + 1).padStart(2, "0"), title: tidy(r.name), summary: brief(r.description), open: catalog.folderPath(r.profileId, r.folderId),
        docs: r.files.map(function (f, j) {
          var folder = f.mimeType === "application/vnd.google-apps.folder";
          return { n: (i + 1) + "." + (j + 1), title: tidy(f.name), kind: docKind(f),
            open: folder ? catalog.folderPath(r.profileId, f.id) : "/investor/documents?profile=" + encodeURIComponent(r.profileId) + "&file=" + encodeURIComponent(f.id) + "&name=" + encodeURIComponent(f.name) + "&mime=" + encodeURIComponent(f.mimeType || "") };
        }) };
    });
    var P = portal();
    state.areas = catalog.visibleAreas(P && P.access);
  }
  /* a tour plays inside a locked frame from content the portal fetched for this signed-in person; it has no address to open or save */
  var tourRun = 0;
  function playTour(x, host) {
    var run = ++tourRun, P = portal();
    host.innerHTML = '<p class="anim__wait">Loading the 3D tour.</p>';
    if (!P) { host.innerHTML = '<p class="anim__wait">Sign in to the investor portal to watch this tour.</p>'; return; }
    P.tourHtml(x.pageId, x.title).then(function (html) {
      if (run !== tourRun) return;
      var f = document.createElement("iframe");
      f.title = x.title + ", 3D tour"; f.setAttribute("sandbox", "allow-scripts"); f.setAttribute("allow", "fullscreen; autoplay"); f.setAttribute("allowfullscreen", "");
      f.srcdoc = html; host.innerHTML = ""; host.appendChild(f);
    }, function (e) {
      if (run !== tourRun) return;
      host.innerHTML = '<p class="anim__wait">' + esc((e && e.message) || "Could not open this tour.") + "</p>";
    });
  }
  state.area = "story"; state.anim = null;
  function buildAreas() {
    var nav = $("#areas"), extra = state.areas.filter(function (a) { return a !== "story"; });
    nav.hidden = !extra.length; nav.innerHTML = "";
    extra.forEach(function (a) {
      var b = el("a", "area-tab", '<span class="area-tab__long">' + AREA_LABEL[a] + '</span><span class="area-tab__short">' + AREA_SHORT[a] + "</span>");
      b.href = "#" + a; b.dataset.area = a; nav.appendChild(b);
    });
  }
  function pickTour(ids) {
    ids = [].concat(ids || []);
    for (var i = 0; i < ids.length; i++) { var x = state.tours && state.tours[ids[i]]; if (x && x.file) return x; }
    return null;
  }
  function tourButton(ids) {
    var x = pickTour(ids);
    return x ? '<button type="button" class="btn btn--ghost" data-tour="' + esc(x.id) + '"><span class="play" aria-hidden="true"></span>Watch it in 3D</button>' : "";
  }
  var player = $("#player");
  /* while a tour is open, everything behind it is inert, so the keyboard and screen readers stay in the player */
  function behindPlayer(on) {
    ["top", "main", "foot", "drawer", "scrim"].forEach(function (id) { var n = document.getElementById(id); if (!n) return; if (on) n.setAttribute("inert", ""); else n.removeAttribute("inert"); });
  }
  function openPlayer(id, push) {
    var x = state.tours && state.tours[id]; if (!x || !x.file) return false;
    stopTour();
    state.playerFocus = state.tourFrom || document.activeElement; state.tourFrom = null;
    $("#player-title").textContent = x.title;
    playTour(x, $("#player-frame"));
    player.hidden = false; document.documentElement.classList.add("is-player"); behindPlayer(true);
    state.player = id; state.playerPushed = false;
    if (push) { try { history.pushState(null, "", "#tour/" + id); state.playerPushed = true; } catch (e) {} }
    try { $("#player-close").focus({ preventScroll: true }); } catch (e) {}
    track("tour", id);
    return true;
  }
  function closePlayer(viaHistory) {
    if (!state.player) return;
    var pushed = state.playerPushed;
    tourRun++; $("#player-frame").innerHTML = ""; player.hidden = true; document.documentElement.classList.remove("is-player"); behindPlayer(false);
    state.player = null; state.playerPushed = false;
    if (!viaHistory) {
      if (pushed) { skipRoute = true; state.tourClosed = true; try { history.back(); } catch (e) { skipRoute = false; state.tourClosed = false; } }
      else setHash(state.area === "animations" ? "animations" : (currentSection || state.order[0]));
    }
    var fcs = state.playerFocus;
    if (!(fcs && fcs.focus && document.contains(fcs) && fcs !== document.body)) fcs = state.open ? drawer : null;
    if (fcs) { try { fcs.focus({ preventScroll: true }); } catch (e) {} }
  }
  function stopTour() { var f = $("#anim-frame"); if (f) { tourRun++; f.innerHTML = ""; } }
  function showArea(a) {
    if (state.areas.indexOf(a) < 0) a = "story";
    var changed = a !== state.area; state.area = a;
    document.body.dataset.area = a;
    $("#chapters").hidden = a !== "story";
    $("#view-animations").hidden = a !== "animations";
    $("#view-videos").hidden = a !== "videos";
    $("#view-dataroom").hidden = a !== "dataroom";
    $("#tabs").classList.remove("is-open");
    document.querySelectorAll(".area-tab").forEach(function (n) { if (n.dataset.area === a) n.setAttribute("aria-current", "true"); else n.removeAttribute("aria-current"); });
    if (a !== "animations") stopTour();
    if (a !== "story") { $("#progress").style.width = "0%"; currentSection = ""; document.querySelectorAll(".tab").forEach(function (n) { n.removeAttribute("aria-current"); }); }
    if (changed && a !== "story") window.scrollTo(0, 0);
    document.title = "EnergyForward. " + (a === "story" ? "Series A" : AREA_LABEL[a]);
    return changed;
  }
  function areaHead(d) {
    return '<header class="area__head"><p class="eyebrow">' + t(d.eyebrow) + "</p><h1>" + accent(d.headline, d.headline_accent) + "</h1>" +
      (d.intro ? '<p class="takeaway">' + t(d.intro) + "</p>" : "") + "</header>";
  }

  function renderAnimations(id) {
    var A = state.animations, host = $("#view-animations");
    var items = A.items || [], playable = items.filter(function (x) { return x.file; }), cur = playable.filter(function (x) { return x.id === id; })[0] || playable[0];
    if (!cur) {
      host.innerHTML = '<div class="wrap">' + areaHead(A) + '<a class="btn btn--solid" href="#animations" data-open="/investor/project">Open Project 3D Demo</a></div>';
      return;
    }
    var same = state.anim === cur.id && host.firstChild;
    state.anim = cur.id;
    if (same) return;
    host.innerHTML = "";
    var wrap = el("div", "wrap", areaHead(A)); host.appendChild(wrap);
    var list = el("div", "anim__list"); list.setAttribute("role", "group"); list.setAttribute("aria-label", "Choose a tour");
    items.forEach(function (x, i) {
      var a = state.assets[x.poster];
      var b = el(x.file ? "button" : "div", "anim__pick" + (x.file ? "" : " anim__pick--planned"),
        (a ? '<span class="anim__thumb"><img src="./' + esc(a.file) + '" alt="" loading="lazy"></span>' : "") +
        '<span class="anim__meta"><span class="anim__kicker">' + String(i + 1).padStart(2, "0") + " / " + t(x.kicker) + '</span><span class="anim__title">' + t(x.title) +
        '</span><span class="anim__sum">' + t(x.summary) + "</span>" + (x.file ? "" : '<span class="chip chip--pending">In production</span>') + "</span>");
      if (x.file) { b.type = "button"; b.dataset.anim = x.id; b.setAttribute("aria-pressed", String(x.id === cur.id)); }
      list.appendChild(b);
    });
    wrap.appendChild(list);
    var poster = state.assets[cur.poster];
    var stage = el("div", "anim__stage");
    stage.innerHTML =
      '<div class="anim__frame" id="anim-frame"></div>' +
      '<div class="anim__cover" id="anim-cover">' + (poster ? '<img src="./' + esc(poster.file) + '" alt="">' : "") +
        '<div class="anim__coverin"><p class="anim__kicker">' + t(cur.kicker) + "</p><h2>" + t(cur.title) + "</h2><p>" + t(cur.summary) + "</p>" +
        '<button type="button" class="btn btn--solid anim__start" id="anim-start"><span class="play" aria-hidden="true"></span>Start the 3D tour</button>' +
        '<p class="anim__hint">Loads in a few seconds. Drag to look around; the guided tour has narration.</p></div></div>';
    wrap.appendChild(stage);
    var bar = el("div", "anim__bar",
      '<div class="anim__chips">' + (cur.badges || []).map(function (b) { return chip(b, b.toLowerCase().replace(/\s+/g, "-").replace("concept-rendering", "concept")); }).join("") + "</div>" +
      '<ul class="anim__points">' + (cur.points || []).map(function (p) { return "<li>" + t(p) + "</li>"; }).join("") + "</ul>" +
      '<div class="anim__actions"><button type="button" class="btn btn--ghost" id="anim-full">Full screen</button></div>');
    wrap.appendChild(bar);
    if (A.note) wrap.appendChild(el("p", "area__note", t(A.note)));
    $("#anim-start").addEventListener("click", function () {
      playTour(cur, $("#anim-frame")); $("#anim-cover").hidden = true; track("tour", cur.id);
    });
    $("#anim-full").addEventListener("click", function () {
      var n = stage; var fn = n.requestFullscreen || n.webkitRequestFullscreen; if (fn) { try { fn.call(n); } catch (e) {} }
    });
  }

  function renderVideos() {
    var V = state.videos || {}, host = $("#view-videos");
    if (host.firstChild) return;
    var wrap = el("div", "wrap", areaHead(V)); host.appendChild(wrap);
    var list = el("div", "anim__list");
    (state.videoList || []).forEach(function (v, i) {
      var b = el("button", "anim__pick",
        '<span class="anim__meta"><span class="anim__kicker">' + String(i + 1).padStart(2, "0") + ' / Video</span><span class="anim__title">' + t(v.title) +
        "</span>" + (v.summary ? '<span class="anim__sum">' + t(v.summary) + "</span>" : "") + '<span class="chip">Watch in the portal</span></span>');
      b.type = "button"; b.dataset.open = "/investor/videos?video=" + encodeURIComponent(v.id);
      list.appendChild(b);
    });
    wrap.appendChild(list);
    if (!(state.videoList || []).length) wrap.appendChild(el("a", "btn btn--solid", "Open Videos"));
    var emptyLink = wrap.querySelector("a.btn");
    if (emptyLink) { emptyLink.href = "#videos"; emptyLink.dataset.open = "/investor/videos"; }
    if (V.note) wrap.appendChild(el("p", "area__note", t(V.note)));
  }

  function renderDataroom() {
    var R = state.dataroom, host = $("#view-dataroom");
    if (host.firstChild) return;
    var wrap = el("div", "wrap", areaHead(R)); host.appendChild(wrap);
    if (!(R.sections || []).length) {
      var emptyLink = el("a", "btn btn--solid", "Open Documents (Data Room)");
      emptyLink.href = "#dataroom"; emptyLink.dataset.open = "/investor/documents"; wrap.appendChild(emptyLink);
      return;
    }
    if (R.locked) {
      var href = "mailto:" + encodeURIComponent(R.contact || "") + "?subject=" + encodeURIComponent(R.subject || "Data room access request");
      wrap.appendChild(el("div", "room__locked",
        '<span class="lock" aria-hidden="true"></span><div class="room__lockedtxt"><h2>' + t(R.title) + "</h2><p>" + t(R.text) + "</p></div>" +
        '<a class="btn btn--solid room__request" href="' + esc(href) + '">' + t(R.button || "Request access") + "</a>"));
      if (R.contact) wrap.appendChild(el("p", "area__note", "Or write to <a href=\"mailto:" + esc(R.contact) + "\">" + esc(R.contact) + "</a>."));
      return;
    }
    var total = 0; (R.sections || []).forEach(function (s) { total += (s.docs || []).length; });
    var tools = el("div", "room__tools",
      '<label class="room__search"><span class="efv-sr">Filter documents</span><input type="search" id="room-q" placeholder="Filter ' + total + ' documents by name" autocomplete="off"></label>' +
      '<p class="room__count" id="room-count" aria-live="polite"></p>');
    wrap.appendChild(tools);
    var grid = el("div", "room__grid"); wrap.appendChild(grid);
    (R.sections || []).forEach(function (s) {
      var c = el("section", "room");
      c.innerHTML = '<header class="room__head"><span class="room__n">' + esc(s.n || "") + '</span><div><h2>' + t(s.title) + "</h2>" +
        (s.summary ? "<p>" + t(s.summary) + "</p>" : "") + "</div>" +
        (s.open ? '<a class="btn btn--ghost room__folder" href="#dataroom" data-open="' + esc(s.open) + '">Open folder</a>' : "") + "</header>";
      var ul = el("ul", "room__docs");
      (s.docs || []).forEach(function (d) {
        var li = el("li", "");
        li.innerHTML = '<a class="doc" href="#dataroom" data-open="' + esc(d.open) + '"><span class="doc__n">' + esc(d.n || "") +
          '</span><span class="doc__t">' + t(d.title) + '</span><span class="doc__meta">' + esc([d.kind, d.edition].filter(Boolean).join(" · ")) +
          '</span><span class="doc__go" aria-hidden="true"></span></a>';
        li.dataset.q = (d.n + " " + d.title + " " + s.title).toLowerCase();
        ul.appendChild(li);
      });
      c.appendChild(ul); grid.appendChild(c);
    });
    wrap.appendChild(el("p", "area__note", t(R.note || "") + (R.contact ? ' Questions and access requests: <a href="mailto:' + esc(R.contact) + '">' + esc(R.contact) + "</a>." : "")));
    $("#room-q").addEventListener("input", function () {
      var q = this.value.trim().toLowerCase(), shown = 0;
      host.querySelectorAll(".room").forEach(function (sec) {
        var any = 0;
        sec.querySelectorAll("li").forEach(function (li) { var ok = !q || li.dataset.q.indexOf(q) > -1; li.hidden = !ok; if (ok) any++; });
        sec.hidden = !any; shown += any;
      });
      $("#room-count").textContent = q ? shown + " of " + total + " documents" : "";
    });
  }

  /* ---------- nav, scroll spy, progress, reveal ---------- */
  var currentSection = "";
  function buildTabs() {
    var tabs = $("#tabs"); tabs.innerHTML = "";
    state.order.forEach(function (id) {
      var a = el("a", "tab", esc(state.sections[id].tab)); a.href = "#" + id; a.dataset.tab = id; tabs.appendChild(a);
    });
  }
  function setCurrent(id) {
    if (id === currentSection) return; currentSection = id;
    document.querySelectorAll(".tab").forEach(function (a) {
      var on = a.dataset.tab === id; if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      if (on) { var tb = a.parentNode; tb.scrollLeft = a.offsetLeft - tb.clientWidth / 2 + a.clientWidth / 2; }
    });
    if (!state.open && state.routed) setHash(id);
  }
  function onScroll() {
    if (state.area !== "story") return;
    var doc = document.documentElement, max = doc.scrollHeight - window.innerHeight;
    $("#progress").style.width = (max > 0 ? Math.min(100, window.scrollY / max * 100) : 0) + "%";
    var probe = window.innerHeight * 0.35, best = state.order[0];
    state.order.forEach(function (id) { var n = document.getElementById(id); if (n && n.getBoundingClientRect().top <= probe) best = id; });
    if (best) setCurrent(best);
  }
  function reveal() {
    var items = document.querySelectorAll(".rv");
    if (!("IntersectionObserver" in window)) { items.forEach(function (n) { n.classList.add("is-in"); }); return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    items.forEach(function (n) { io.observe(n); });
  }

  /* ---------- footer: legal + review controls ---------- */
  function renderLegal() {
    var L = state.legal, host = $("#legal"); host.innerHTML = "";
    if (!L) return;
    if (L.confidentiality) $("#foot-conf").textContent = anonymize(L.confidentiality) + (state.config.asOf ? " As of " + state.config.asOf + "." : "");
    function det(title, inner) { var d = el("details", "", "<summary>" + esc(title) + '</summary><div class="legal__body">' + inner + "</div>"); host.appendChild(d); }
    if ((L.sources || []).length) det("Sources and basis", L.sources.map(function (s) { return "<p>" + (s.title ? "<strong>" + t(s.title) + ".</strong> " : "") + t(s.text) + "</p>"; }).join(""));
    if ((L.definitions || []).length) det("Definitions", "<dl>" + L.definitions.map(function (d) { return "<dt>" + t(d.term) + "</dt><dd>" + t(d.definition) + "</dd>"; }).join("") + "</dl>");
    if ((L.forward_looking || []).length) det("Forward-looking statements and important information", L.forward_looking.map(function (p) { return "<p>" + t(p) + "</p>"; }).join(""));
  }
  function renderReview() {
    var host = $("#review"); if (!state.config.reviewControls) { host.hidden = true; return; }
    host.hidden = false;
    function seg(name, opts, cur) {
      return '<span class="seg" role="group" aria-label="' + name + '">' + opts.map(function (o) {
        return '<button type="button" data-set="' + name + '" data-val="' + o[0] + '" aria-pressed="' + (String(cur) === String(o[0])) + '">' + o[1] + "</button>";
      }).join("") + "</span>";
    }
    host.innerHTML = '<div class="review__t">Review controls (owner copy only; investor copies are built without them)</div>' +
      '<div class="review__row"><span>Audience tier</span>' + seg("tier", [["public", "Overview"], ["investor", "Investor"], ["diligence", "Diligence"]], state.config.tier) + "</div>" +
      '<div class="review__row"><span>Customer and prospect names</span>' + seg("showNames", [["true", "Shown"], ["false", "Anonymized"]], state.config.showNames) + "</div>" +
      '<p class="review__note">Each deep dive carries a tier. A lower audience tier hides every dive above it and removes its hotspots. Anonymized mode swaps account names for generic labels.</p>' +
      '<p class="review__note">' + (state.config.asOf ? "Site date: as of " + esc(state.config.asOf) + "." : "Site date: not set. One date for the whole site is entered when it is finalized; until then panels show only the period their source covers.") + "</p>";
  }

  /* ---------- build ---------- */
  function indexDives() {
    state.dives = {};
    state.order.forEach(function (id) {
      (state.sections[id].dives || []).forEach(function (d) { d._section = id; state.dives[id + "/" + d.id] = d; });
    });
  }
  function build() {
    nameMap = null; state.report.missingDives = []; state.report.missingAssets = []; state.report.missingViz = [];
    var host = $("#chapters"); host.innerHTML = "";
    state.order.forEach(function (id, i) { host.appendChild(renderChapter(state.sections[id], i)); });
    buildTabs(); buildAreas(); renderLegal(); renderReview(); reveal(); currentSection = ""; onScroll();
  }
  function gate() {
    if (!state.config.passwordGate) return Promise.resolve();
    // Placeholder only. A real gate needs server-side access control before any investor use.
    var g = $("#gate"); g.hidden = false;
    g.innerHTML = '<form class="gate__box"><p class="wordmark wordmark--lg">Energy<b>Forward</b>.</p><p>Confidential. Enter your access code.</p><input type="password" aria-label="Access code" autocomplete="off"><button class="btn btn--solid" style="justify-content:center">Continue</button></form>';
    return new Promise(function (res) { g.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); if (g.querySelector("input").value === state.config.passwordGate) { g.hidden = true; res(); } }); });
  }

  var connectedPortal = null;
  function connectPortal() {
    var P = portal();
    if (!P || P === connectedPortal) return;
    connectedPortal = P;
    applyPortal(null);
    if (state.routed) { buildAreas(); route(true); }
    // Listen for the parent bridge as well as checking it at startup: access may finish after the iframe.
    void Promise.resolve().then(function () { return P.materials(); }).then(function (M) {
      if (portal() !== P) return;
      applyPortal(M);
      ["#view-animations", "#view-videos", "#view-dataroom"].forEach(function (id) { $(id).innerHTML = ""; });
      state.anim = null;
      if (state.routed) { buildAreas(); route(true); }
    }, function () {});
  }
  if (window.parent !== window) {
    window.parent.addEventListener("ef-portal-ready", connectPortal);
    window.addEventListener("pagehide", function () { window.parent.removeEventListener("ef-portal-ready", connectPortal); });
  }
  function load() {
    var D = window.EF_DATA;
    if (!D) return Promise.reject(new Error("js/data.js is missing"));
    state.config = D.config || {};
    (state.config.sectionOrder || []).forEach(function (id) { var s = (D.sections || {})[id]; if (s && s.id) { state.sections[s.id] = s; state.order.push(s.id); } });
    ((D.assets && D.assets.assets) || []).forEach(function (a) { state.assets[a.id] = a; });
    state.pipeline = D.pipeline || null; state.legal = D.legal || null; state.names = D.names || null;
    state.animations = D.animations || null; state.dataroom = D.dataroom || null;
    state.videos = D.videos || null;
    applyPortal(null);
    indexDives();
    /* tours, videos and documents come only from the signed-in portal; opened on its own, this page has none */
    connectPortal();
    return Promise.resolve();
  }

  /* ---------- events ---------- */
  document.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  document.addEventListener("click", function (e) {
    var op = e.target.closest("[data-open]");
    if (op) { e.preventDefault(); var PP = portal(); if (PP) PP.open(op.dataset.open); return; }
    var tb = e.target.closest("[data-tour]");
    if (tb) { e.preventDefault(); state.tourFrom = tb; openPlayer(tb.dataset.tour, true); return; }
    var pick = e.target.closest("[data-anim]");
    if (pick) { e.preventDefault(); stopTour(); state.anim = null; location.hash = "animations/" + pick.dataset.anim; return; }
    var n = e.target.closest("[data-dive],[data-index],[data-go],[data-scroll],[data-set],.tab");
    if (!n) return;
    if (n.dataset.dive) { e.preventDefault(); go(n.dataset.dive); }
    else if (n.dataset.index) { go("index:" + n.dataset.index); }
    else if (n.dataset.go) { go(n.dataset.go); }
    else if (n.dataset.scroll) { closeDrawer(true); setHash(n.dataset.scroll); scrollToSection(n.dataset.scroll); }
    else if (n.dataset.set && state.config.reviewControls) {
      state.config[n.dataset.set] = n.dataset.set === "showNames" ? n.dataset.val === "true" : n.dataset.val;
      var y = window.scrollY; build(); window.scrollTo(0, y);
    }
    else if (n.classList.contains("tab")) {
      e.preventDefault(); $("#tabs").classList.remove("is-open"); $("#btn-menu").setAttribute("aria-expanded", "false");
      if (state.area !== "story") { location.hash = n.dataset.tab; return; }
      setHash(n.dataset.tab); scrollToSection(n.dataset.tab);
    }
  });
  // "Double-click" a chapter heading area to open that chapter's deep-dive list.
  document.addEventListener("dblclick", function (e) {
    var intro = e.target.closest(".chapter__intro"); if (!intro || e.target.closest("button,a")) return;
    var sec = intro.closest(".chapter"); if (sec && (state.sections[sec.id].dives || []).length) go("index:" + sec.id);
  });
  $("#btn-index").addEventListener("click", function () { go("index"); });
  $("#btn-menu").addEventListener("click", function () {
    var open = $("#tabs").classList.toggle("is-open"); this.setAttribute("aria-expanded", String(open));
  });
  $("#drawer-close").addEventListener("click", function () { closeDrawer(); });
  $("#player-close").addEventListener("click", function () { closePlayer(); });
  scrim.addEventListener("click", function () { closeDrawer(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && state.player) { closePlayer(); return; }
    if (e.key === "Escape") { if (state.open) closeDrawer(); else { $("#tabs").classList.remove("is-open"); $("#btn-menu").setAttribute("aria-expanded", "false"); } }
    if (e.key === "Tab" && state.player) return;   // the page behind the tour is inert; Tab stays in the player
    if (e.key === "Tab" && state.open) {
      var f = drawer.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"]), summary, input, select');
      f = Array.prototype.filter.call(f, function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === drawer)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener("hashchange", function () { if (!settingHash) route(false); });
  try { if ("scrollRestoration" in history) history.scrollRestoration = "manual"; } catch (e) {}
  window.addEventListener("popstate", function () { if (!location.hash && state.open) closeDrawer(true); });
  var ticking = false;
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; onScroll(); }); } }, { passive: true });
  window.addEventListener("resize", onScroll);

  load().then(gate).then(function () { build(); route(true); state.routed = true; document.documentElement.classList.add("is-ready"); })
    .catch(function (e) { console.error(e); $("#chapters").innerHTML = '<p class="loading">The content could not be loaded.</p>'; });
})();
