/* Shared, pure presentation rules; inputs have already been authorized by the portal. */
(function (root) {
  "use strict";
  var kinds = [
    { id: "network", title: "The EnergyForward network", summary: "One day across the whole loop: EnergyHubs, EnergyTrux, EnergyPorts and the fleets they serve.", re: /network/i, kicker: "The whole network", poster: "film-solar-hub-aerial-hd" },
    { id: "semi-fleet", title: "50-semi fleet", summary: "A 50-truck port fleet charged in its own yard from an off-grid EnergyHub.", re: /semi|truck/i, count: /\b50\b/, kicker: "Ports and heavy trucking", poster: "film-fleet-semi-yard-dusk-hd" },
    { id: "bus-fleet", title: "100-bus fleet", summary: "A 100-bus transit yard charged overnight on delivered renewable power.", re: /bus/i, count: /\b100\b/, kicker: "Public fleets", poster: "film-bus-charging-la-dusk" },
    { id: "rideshare-av", title: "Rideshare and AV depot", summary: "A rideshare and autonomous vehicle depot charged in its charging windows.", re: /rideshare|\bav\b/i, kicker: "Rideshare and autonomous", poster: "film-rideshare-yard-night" }
  ];
  function selectTours(pages) {
    return kinds.map(function (kind) {
      var matches = (pages || []).filter(function (p) {
        var name = String(p.name || "").replace(/[_-]/g, " ");
        return kind.re.test(name) && (!kind.count || kind.count.test(name));
      }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)) || String(a.id).localeCompare(String(b.id)); });
      var page = matches[0];
      return page ? Object.assign({}, kind, { pageId: page.id, description: kind.summary }) : null;
    }).filter(Boolean);
  }
  function folderPath(profile, folder) {
    return "/investor/documents?profile=" + encodeURIComponent(profile) + (folder ? "&folder=" + encodeURIComponent(folder) : "");
  }
  function roomSections(rooms) {
    var sections = [];
    (rooms || []).forEach(function (room) {
      var folders = (room.files || []).filter(function (f) { return f.mimeType === "application/vnd.google-apps.folder"; });
      var files = (room.files || []).filter(function (f) { return f.mimeType !== "application/vnd.google-apps.folder"; });
      folders.forEach(function (f) { sections.push({ profileId: room.id, folderId: f.id, name: f.name, description: "", files: f.children || [] }); });
      if (files.length || !folders.length) sections.push({ profileId: room.id, name: room.name, description: room.description, files: files });
    });
    return sections;
  }
  function visibleAreas(access) {
    return ["story"].concat(access && access.project ? ["animations"] : [], access && access.videos ? ["videos"] : [], access && access.documents ? ["dataroom"] : []);
  }
  root.EFPortalCatalog = { selectTours: selectTours, folderPath: folderPath, roomSections: roomSections, visibleAreas: visibleAreas };
})(typeof window === "undefined" ? globalThis : window);